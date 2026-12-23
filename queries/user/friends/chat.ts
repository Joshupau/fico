// Friend chat (migration 0084): one-to-one messages between friends, the same messages during a live
// battle (tagged with the battle), unread counts, and mute or block. Only the two friends can read a
// chat; new messages arrive over Supabase Realtime. Online only (supabaseServer).

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import { FRIENDS_KEY } from '@/queries/user/friends/friends'
import { myId } from '@/queries/user/friends/live'

export const CHAT_SUMMARY_KEY = ['friends', 'chat']
export const chatKey = (friendshipId: string) => ['friends', 'chat', friendshipId]
export const BLOCKED_KEY = ['friends', 'blocked']
export const MESSAGE_MAX = 500

export interface ChatMessage {
  id: string
  friendshipId: string
  fromMe: boolean
  body: string
  matchId: string | null
  at: string
}

export interface ChatSummary {
  friendshipId: string
  otherId: string
  unread: number
  lastBody: string | null
  lastFromMe: boolean
  lastAt: string | null
  muted: boolean
}

/** Short lines for a tap, in battle and in chat. */
export const QUICK_LINES = ['Good luck!', 'Nice one!', 'GG!', 'Rematch?', 'Ouch!', 'Haha']

const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'
const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
const online = () => !demo() && enabledBackend()

/* eslint-disable @typescript-eslint/no-explicit-any */
const toMessage = (r: any, me: string | null): ChatMessage => ({
  id: String(r.id),
  friendshipId: String(r.friendship_id),
  fromMe: r.sender_id === me,
  body: String(r.body ?? ''),
  matchId: r.match_id ?? null,
  at: String(r.created_at),
})

// --- demo ----------------------------------------------------------------------------------------

const demoChats = new Map<string, ChatMessage[]>()
const demoMuted = new Set<string>()
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
function demoThread(friendshipId: string) {
  if (!demoChats.has(friendshipId)) {
    demoChats.set(
      friendshipId,
      friendshipId === 'd2'
        ? [
            { id: 'd1', friendshipId, fromMe: false, body: 'Your peacock looks so good in that scarf', matchId: null, at: ago(90) },
            { id: 'd2', friendshipId, fromMe: true, body: 'Thanks! Logged every day this week for it', matchId: null, at: ago(85) },
            { id: 'd3', friendshipId, fromMe: false, body: 'Rematch later? I got a new card', matchId: null, at: ago(12) },
          ]
        : []
    )
  }
  return demoChats.get(friendshipId)!
}
const demoReply = (body: string) => (/\?$/.test(body) ? 'Sure!' : /gg|good game/i.test(body) ? 'GG! Next time I win' : 'Haha')

// --- reads ---------------------------------------------------------------------------------------

async function loadSummary(): Promise<ChatSummary[]> {
  if (demo()) {
    return ['d2', 'd3', 'd4'].map((id) => {
      const t = demoThread(id)
      const last = t.at(-1)
      return { friendshipId: id, otherId: id, unread: id === 'd2' && !demoRead.has(id) ? 1 : 0, lastBody: last?.body ?? null, lastFromMe: !!last?.fromMe, lastAt: last?.at ?? null, muted: demoMuted.has(id) }
    })
  }
  if (!online()) return []
  const { data, error } = await supabaseServer.rpc('social_chat_summary')
  if (error) {
    // Chat not on the server yet: no badges, nothing breaks.
    if (error.code !== 'PGRST202') console.warn('[chat] could not load', error.message)
    return []
  }
  return (data ?? []).map((r: any) => ({
    friendshipId: String(r.friendship_id),
    otherId: String(r.other_id),
    unread: Number(r.unread) || 0,
    lastBody: r.last_body ?? null,
    lastFromMe: !!r.last_from_me,
    lastAt: r.last_at ?? null,
    muted: !!r.muted,
  }))
}
const demoRead = new Set<string>()

export async function loadChat(friendshipId: string): Promise<ChatMessage[]> {
  if (demo()) return [...demoThread(friendshipId)]
  if (!online()) return []
  const me = await myId()
  const { data, error } = await supabaseServer
    .from('friend_messages')
    .select('*')
    .eq('friendship_id', friendshipId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data ?? []).map((r: any) => toMessage(r, me)).reverse()
}

export const useChatSummary = () => useQuery({ queryKey: CHAT_SUMMARY_KEY, queryFn: loadSummary, retry: 1, staleTime: 30_000 })
export const useChat = (friendshipId: string | null) =>
  useQuery({ queryKey: chatKey(friendshipId ?? ''), queryFn: () => loadChat(friendshipId!), enabled: !!friendshipId, staleTime: 10_000 })

// --- changes -------------------------------------------------------------------------------------

export async function sendMessage(friendshipId: string, body: string, matchId: string | null = null): Promise<ChatMessage> {
  const clean = body.trim().slice(0, MESSAGE_MAX)
  if (demo()) {
    const t = demoThread(friendshipId)
    const msg = { id: `d${Date.now()}`, friendshipId, fromMe: true, body: clean, matchId, at: new Date().toISOString() }
    t.push(msg)
    window.setTimeout(() => {
      t.push({ id: `d${Date.now()}r`, friendshipId, fromMe: false, body: demoReply(clean), matchId, at: new Date().toISOString() })
      demoListeners.forEach((cb) => cb(friendshipId))
    }, 1500)
    return msg
  }
  const { data, error } = await supabaseServer.rpc('social_send_message', { friendship: friendshipId, body: clean, match: matchId })
  if (error) throw error
  return { id: String(data), friendshipId, fromMe: true, body: clean, matchId, at: new Date().toISOString() }
}

export async function markRead(friendshipId: string) {
  if (demo()) return void demoRead.add(friendshipId)
  if (!online()) return
  await supabaseServer.rpc('social_mark_read', { friendship: friendshipId })
}

export const useSendMessage = (friendshipId: string | null, matchId: string | null = null) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => sendMessage(friendshipId!, body, matchId),
    onSuccess: (msg) => {
      queryClient.setQueryData<ChatMessage[]>(chatKey(msg.friendshipId), (now) => (now?.some((m) => m.id === msg.id) ? now : [...(now ?? []), msg]))
      queryClient.invalidateQueries({ queryKey: CHAT_SUMMARY_KEY })
    },
  })
}

export const useMute = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ friendshipId, mute }: { friendshipId: string; mute: boolean }) => {
      if (demo()) return void (mute ? demoMuted.add(friendshipId) : demoMuted.delete(friendshipId))
      const { error } = await supabaseServer.rpc('social_mute', { friendship: friendshipId, mute })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAT_SUMMARY_KEY }),
  })
}

export const useBlock = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (friendshipId: string) => {
      if (demo()) return
      const { error } = await supabaseServer.rpc('social_block', { friendship: friendshipId })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FRIENDS_KEY })
      queryClient.invalidateQueries({ queryKey: CHAT_SUMMARY_KEY })
      queryClient.invalidateQueries({ queryKey: BLOCKED_KEY })
    },
  })
}

export interface Blocked {
  otherId: string
  username: string
}

export const useBlocked = () =>
  useQuery({
    queryKey: BLOCKED_KEY,
    queryFn: async (): Promise<Blocked[]> => {
      if (!online()) return []
      const { data, error } = await supabaseServer.rpc('social_blocked_list')
      if (error) return []
      return (data ?? []).map((r: any) => ({ otherId: String(r.other_id), username: String(r.username ?? '') }))
    },
    staleTime: 60_000,
  })

export const useUnblock = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (otherId: string) => {
      const { error } = await supabaseServer.rpc('social_unblock', { other: otherId })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BLOCKED_KEY }),
  })
}

// --- live ----------------------------------------------------------------------------------------

const demoListeners = new Set<(friendshipId: string) => void>()

/**
 * New messages, as they arrive. Keeps the chat and the unread counts fresh and calls back with each
 * message from a friend (for a pop-up). One per app.
 */
export function useChatLive(onMessage?: (msg: ChatMessage) => void) {
  const queryClient = useQueryClient()
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    myId().then(setMe)
  }, [])
  useEffect(() => {
    if (demo()) {
      const cb = (friendshipId: string) => {
        const msg = demoThread(friendshipId).at(-1)
        absorb(queryClient, friendshipId, msg ?? null)
        if (msg && !msg.fromMe) onMessage?.(msg)
      }
      demoListeners.add(cb)
      return () => void demoListeners.delete(cb)
    }
    if (!me || !online()) return
    const channel = supabaseServer
      .channel(`chat-${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_messages' }, (payload: any) => {
        const msg = toMessage(payload.new, me)
        absorb(queryClient, msg.friendshipId, msg)
        if (!msg.fromMe) onMessage?.(msg)
      })
      .subscribe()
    return () => {
      supabaseServer.removeChannel(channel)
    }
  }, [me, queryClient, onMessage])
}

function absorb(queryClient: QueryClient, friendshipId: string, msg: ChatMessage | null) {
  if (msg) queryClient.setQueryData<ChatMessage[]>(chatKey(friendshipId), (now) => (now ? (now.some((m) => m.id === msg.id) ? now : [...now, msg]) : now))
  else queryClient.invalidateQueries({ queryKey: chatKey(friendshipId) })
  queryClient.invalidateQueries({ queryKey: CHAT_SUMMARY_KEY })
}

// --- presence ------------------------------------------------------------------------------------

/**
 * Tells the server Fico is on screen, so friends' messages and challenges show as in-app pop-ups
 * instead of phone notifications (migration 0087). Every 20 s while visible; "away" when hidden.
 */
export function useAppPresence() {
  useEffect(() => {
    if (!online()) return
    let timer: number | undefined
    const here = () => supabaseServer.rpc('social_here').then(() => {}, () => {})
    const away = () => supabaseServer.rpc('social_away').then(() => {}, () => {})
    const sync = () => {
      clearInterval(timer)
      if (document.visibilityState === 'visible') {
        here()
        timer = window.setInterval(here, 20_000)
      } else away()
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', away)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', away)
    }
  }, [])
}
