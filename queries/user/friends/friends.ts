// Friends and referrals (migration 0080). Everything here needs the server: friends live in other
// people's accounts, so these calls skip the on-device database and go straight to Supabase. Friends
// only ever get someone's pet card (pet name, shape, outfit, level, streak), never any money.

import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import { cleanCode } from '@/utils/referral'
import type { Look } from '@/utils/pet'

export const FRIENDS_KEY = ['friends']
export const SOCIAL_ME_KEY = ['friends', 'me']

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
// Written out so production builds drop the sample friends (see lib/demo/demo.ts).
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

export interface SocialMe {
  code: string
  /** People who joined with my link. */
  invited: number
  /** I joined with someone's link. */
  wasInvited: boolean
}

export type FriendKind = 'friend' | 'incoming' | 'outgoing'

export interface Friend {
  id: string
  kind: FriendKind
  username: string
  petName: string
  /** Pet card fields: only for accepted friends. */
  look: Look
  wearing: string[]
  level: number
  streak: number
  best: number
  cardUpdatedAt: string | null
  since: string
  /** The four cards their pet fights with (empty: the starters). */
  hand: string[]
  /** Friend battles between you two: won by you, won by them. */
  myWins: number
  theirWins: number
}

export interface PetCard {
  petName: string
  look: Look
  wearing: string[]
  level: number
  streak: number
  best: number
  hand: string[]
}

export const PET_CARD_FIELDS: (keyof PetCard)[] = ['petName', 'look', 'wearing', 'level', 'streak', 'best', 'hand']

/* eslint-disable @typescript-eslint/no-explicit-any */
const toFriend = (r: any): Friend => ({
  id: String(r.friendship_id),
  kind: r.kind,
  username: String(r.username ?? ''),
  petName: String(r.pet_name ?? ''),
  look: (r.look ?? 'egg') as Look,
  wearing: Array.isArray(r.wearing) ? r.wearing.map(String) : [],
  level: Number(r.level) || 1,
  streak: Number(r.streak) || 0,
  best: Number(r.best_streak) || 0,
  cardUpdatedAt: r.card_updated_at ?? null,
  since: String(r.since ?? ''),
  hand: Array.isArray(r.hand) ? r.hand.map(String) : [],
  myWins: Number(r.my_wins) || 0,
  theirWins: Number(r.their_wins) || 0,
})

// --- sample friends for demo mode ----------------------------------------------------------------

let demoFriends: Friend[] = [
  {
    id: 'd1',
    kind: 'incoming',
    username: 'bea',
    petName: 'Kiko',
    look: 'egg',
    wearing: [],
    level: 1,
    streak: 0,
    best: 0,
    cardUpdatedAt: null,
    since: '2026-12-22',
    hand: [],
    myWins: 0,
    theirWins: 0,
  },
  {
    id: 'd2',
    kind: 'friend',
    username: 'migs',
    petName: 'Mango',
    look: 'peacock',
    wearing: ['tophat', 'bowtie'],
    level: 9,
    streak: 21,
    best: 30,
    cardUpdatedAt: '2026-12-23',
    since: '2026-12-01',
    hand: ['fullfan', 'm-toad', 'flame', 'merienda'],
    myWins: 1,
    theirWins: 3,
  },
  {
    id: 'd3',
    kind: 'friend',
    username: 'ana',
    petName: 'Piso',
    look: 'young',
    wearing: ['flowers', 'scarf', 'color:rose'],
    level: 6,
    streak: 4,
    best: 12,
    cardUpdatedAt: '2026-12-23',
    since: '2026-12-10',
    hand: ['gust', 'piggy', 'list', 'merienda'],
    myWins: 2,
    theirWins: 2,
  },
  {
    id: 'd4',
    kind: 'friend',
    username: 'jr',
    petName: 'Pip',
    look: 'chick',
    wearing: ['cap'],
    level: 3,
    streak: 0,
    best: 5,
    cardUpdatedAt: '2026-12-20',
    since: '2026-12-18',
    hand: [],
    myWins: 0,
    theirWins: 0,
  },
]
const DEMO_ME: SocialMe = { code: 'K7QX4M2P', invited: 1, wasInvited: false }

// --- reads ---------------------------------------------------------------------------------------

/** Null when the friends tables aren't on the server yet (or there's no server). */
async function loadMe(): Promise<SocialMe | null> {
  if (demo()) return DEMO_ME
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('social_me')
  if (error) {
    console.warn('[friends] could not load your code', error.message)
    return null
  }
  const r = Array.isArray(data) ? data[0] : data
  return r ? { code: String(r.friend_code), invited: Number(r.invited) || 0, wasInvited: !!r.was_invited } : null
}

async function loadFriends(): Promise<Friend[] | null> {
  if (demo()) return demoFriends
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('social_friends')
  if (error) {
    console.warn('[friends] could not load', error.message)
    return null
  }
  return (data ?? []).map(toFriend)
}

// --- live updates --------------------------------------------------------------------------------

export type FriendEvent = { kind: 'request' | 'accepted'; friend: Friend }

/**
 * Keeps the friends list live over Supabase Realtime (migration 0093): a request, an accept, a
 * decline, a cancel or a removal on the other phone (or on another of my devices) refreshes the list.
 * RLS sends inserts and updates only to the two people in a friendship; a delete carries only the
 * row id, so it refreshes only when that id is on my list. Calls back for a new request to me and
 * for my request being accepted, so the app can show a pop-up.
 */
export function useFriendsLive(me: string | null, onEvent?: (e: FriendEvent) => void) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!me || demo() || !enabledBackend()) return
    const refetch = async (id: string, kind?: FriendEvent['kind']) => {
      await queryClient.invalidateQueries({ queryKey: FRIENDS_KEY })
      if (!kind || !onEvent) return
      const friend = (queryClient.getQueryData<Friend[] | null>(FRIENDS_KEY) ?? []).find((f) => f.id === id)
      if (friend) onEvent({ kind, friend })
    }
    const channel = supabaseServer
      .channel(`friends-${me}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, (payload: any) => {
        const row = payload.new && Object.keys(payload.new).length ? payload.new : null
        const id = String(row?.id ?? payload.old?.id ?? '')
        if (!id) return
        if (payload.eventType === 'DELETE') {
          const mine = (queryClient.getQueryData<Friend[] | null>(FRIENDS_KEY) ?? []).some((f) => f.id === id)
          if (mine) refetch(id)
          return
        }
        if (payload.eventType === 'INSERT' && row?.addressee_id === me && row?.status === 'pending') return void refetch(id, 'request')
        if (payload.eventType === 'UPDATE' && row?.requester_id === me && row?.status === 'accepted' && payload.old?.status !== 'accepted') return void refetch(id, 'accepted')
        refetch(id)
      })
      .subscribe()
    return () => {
      supabaseServer.removeChannel(channel)
    }
  }, [me, queryClient, onEvent])
}

export const useSocialMe = () => useQuery({ queryKey: SOCIAL_ME_KEY, queryFn: loadMe, retry: 1, staleTime: 60_000 })
export const useFriends = () => useQuery({ queryKey: FRIENDS_KEY, queryFn: loadFriends, retry: 1, staleTime: 30_000 })

/** For the pet's achievements: how many friends, and whether a referral was made either way. Quiet on any failure. */
export async function loadSocialFacts(): Promise<{ friendCount: number; referred: boolean }> {
  const none = { friendCount: 0, referred: false }
  try {
    const [me, friends] = await Promise.all([loadMe(), loadFriends()])
    return { friendCount: (friends ?? []).filter((f) => f.kind === 'friend').length, referred: !!me && (me.invited > 0 || me.wasInvited) }
  } catch {
    return none
  }
}

// --- changes -------------------------------------------------------------------------------------

export type AddResult = 'sent' | 'accepted' | 'already_friends' | 'already_sent' | 'not_found' | 'self'

export async function addFriend(code: string): Promise<AddResult> {
  if (demo()) return cleanCode(code) === DEMO_ME.code ? 'self' : 'not_found'
  const { data, error } = await supabaseServer.rpc('social_add_friend', { code: cleanCode(code) })
  if (error) throw error
  return data as AddResult
}

export type RedeemResult = 'ok' | 'already' | 'too_late' | 'not_found' | 'self'

export async function redeemReferral(code: string): Promise<RedeemResult> {
  const { data, error } = await supabaseServer.rpc('social_redeem_referral', { code: cleanCode(code) })
  if (error) throw error
  return data as RedeemResult
}

export async function saveMyCard(card: PetCard) {
  if (demo() || !enabledBackend()) return
  const { data: auth } = await supabaseServer.auth.getUser()
  if (!auth.user) return
  const row = {
    owner_id: auth.user.id,
    pet_name: card.petName,
    look: card.look,
    wearing: card.wearing.slice(0, 12),
    level: card.level,
    streak: card.streak,
    best_streak: card.best,
    hand: card.hand.slice(0, 4),
  }
  let { error } = await supabaseServer.from('pet_cards').upsert(row, { onConflict: 'owner_id' })
  // Friend battles (0081) not on the server yet: save the rest of the card.
  if (error && /hand/.test(error.message)) {
    const { hand: _hand, ...rest } = row
    ;({ error } = await supabaseServer.from('pet_cards').upsert(rest, { onConflict: 'owner_id' }))
  }
  if (error) throw error
}

/** Record a finished friend battle, for the score between you two. */
export async function recordDuel(friendshipId: string, won: boolean) {
  if (demo()) {
    demoFriends = demoFriends.map((f) => (f.id === friendshipId ? { ...f, myWins: f.myWins + (won ? 1 : 0), theirWins: f.theirWins + (won ? 0 : 1) } : f))
    return
  }
  const { error } = await supabaseServer.rpc('social_record_duel', { friendship: friendshipId, won })
  if (error) throw error
}

const useRefresh = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: FRIENDS_KEY })
}

export const useAddFriend = () => {
  const refresh = useRefresh()
  return useMutation({ mutationFn: addFriend, onSuccess: refresh })
}

export const useRespond = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      if (demo()) {
        demoFriends = accept ? demoFriends.map((f) => (f.id === id ? { ...f, kind: 'friend' as const } : f)) : demoFriends.filter((f) => f.id !== id)
        return
      }
      const { error } = await supabaseServer.rpc('social_respond', { friendship: id, accept })
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

export const useRemoveFriend = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (id: string) => {
      if (demo()) {
        demoFriends = demoFriends.filter((f) => f.id !== id)
        return
      }
      const { error } = await supabaseServer.rpc('social_remove', { friendship: id })
      if (error) throw error
    },
    onSuccess: refresh,
  })
}
