// Friends and referrals (migration 0080). Everything here needs the server: friends live in other
// people's accounts, so these calls skip the on-device database and go straight to Supabase. Friends
// only ever get someone's pet card (pet name, shape, outfit, level, streak), never any money.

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
}

export interface PetCard {
  petName: string
  look: Look
  wearing: string[]
  level: number
  streak: number
  best: number
}

export const PET_CARD_FIELDS: (keyof PetCard)[] = ['petName', 'look', 'wearing', 'level', 'streak', 'best']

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
})

// --- sample friends for demo mode ----------------------------------------------------------------

let demoFriends: Friend[] = [
  { id: 'd1', kind: 'incoming', username: 'bea', petName: 'Kiko', look: 'egg', wearing: [], level: 1, streak: 0, best: 0, cardUpdatedAt: null, since: '2026-12-22' },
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
  },
  {
    id: 'd3',
    kind: 'friend',
    username: 'ana',
    petName: 'Piso',
    look: 'young',
    wearing: ['flowers', 'scarf'],
    level: 6,
    streak: 4,
    best: 12,
    cardUpdatedAt: '2026-12-23',
    since: '2026-12-10',
  },
  { id: 'd4', kind: 'friend', username: 'jr', petName: 'Pip', look: 'chick', wearing: ['cap'], level: 3, streak: 0, best: 5, cardUpdatedAt: '2026-12-20', since: '2026-12-18' },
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
  const { error } = await supabaseServer.from('pet_cards').upsert(
    {
      owner_id: auth.user.id,
      pet_name: card.petName,
      look: card.look,
      wearing: card.wearing.slice(0, 12),
      level: card.level,
      streak: card.streak,
      best_streak: card.best,
    },
    { onConflict: 'owner_id' },
  )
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
