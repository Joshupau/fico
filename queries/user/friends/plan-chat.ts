// Group chat inside a plan with friends (fico-api migration 0088). Everyone who joined the plan can
// read and write; messages from someone you blocked (or who blocked you) never reach you. New messages
// arrive over Supabase Realtime while the chat is open. Online only (supabaseServer).

import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import { myId } from '@/queries/user/friends/live'

export const PLAN_UNREAD_KEY = ['shared-plans', 'unread']
export const planChatKey = (planId: string) => ['shared-plans', 'chat', planId]
export const planBlocksKey = (planId: string) => ['shared-plans', 'blocks', planId]
export const PLAN_MESSAGE_MAX = 500

export interface PlanMessage {
  id: string
  senderId: string
  username: string
  body: string
  at: string
}

const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'
const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
const online = () => !demo() && enabledBackend()

/* eslint-disable @typescript-eslint/no-explicit-any */
const toMessage = (r: any): PlanMessage => ({
  id: String(r.id),
  senderId: String(r.sender_id),
  username: String(r.username ?? ''),
  body: String(r.body ?? ''),
  at: String(r.created_at),
})

// --- demo ----------------------------------------------------------------------------------------

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
const demoChats: Record<string, PlanMessage[]> = {
  p1: [
    { id: 'c1', senderId: 'migs', username: 'migs', body: 'Bus tickets booked! 6am Friday', at: ago(60 * 26) },
    { id: 'c2', senderId: 'me', username: 'you', body: 'Nice. I paid the hotel deposit, added it here', at: ago(60 * 25) },
    { id: 'c3', senderId: 'ana', username: 'ana', body: 'Sent you 1k on GCash, rest on payday', at: ago(60 * 3) },
    { id: 'c4', senderId: 'migs', username: 'migs', body: 'Who’s bringing the speaker?', at: ago(20) },
  ],
  p2: [{ id: 'c5', senderId: 'migs', username: 'migs', body: 'Put in 2.5k this payday 🙌', at: ago(60 * 24 * 8) }],
}
const demoRead = new Set<string>()
const demoListeners = new Set<(planId: string) => void>()

// --- reads ---------------------------------------------------------------------------------------

async function loadChat(planId: string): Promise<PlanMessage[]> {
  if (demo()) return [...(demoChats[planId] ?? [])]
  if (!online()) return []
  const { data, error } = await supabaseServer.rpc('shared_plan_messages_list', { p_plan: planId })
  if (error) throw error
  return (data ?? []).map(toMessage)
}

/** Unread messages per plan id. Empty when chat isn't on the server yet. */
async function loadUnread(): Promise<Record<string, number>> {
  if (demo()) return demoRead.has('p1') ? {} : { p1: 2 }
  if (!online()) return {}
  const { data, error } = await supabaseServer.rpc('shared_plan_unread')
  if (error) return {}
  return Object.fromEntries((data ?? []).map((r: any) => [String(r.plan_id), Number(r.unread) || 0]))
}

export interface PlanBlocks {
  blocked: Set<string>
  muted: Set<string>
}

async function loadBlocks(planId: string): Promise<PlanBlocks> {
  const out: PlanBlocks = { blocked: new Set(), muted: new Set() }
  if (!online()) return out
  const { data } = await supabaseServer.rpc('shared_plan_my_blocks', { p_plan: planId })
  for (const r of (data ?? []) as any[]) (r.kind === 'block' ? out.blocked : out.muted).add(String(r.member_id))
  return out
}

export const usePlanChat = (planId: string | null) =>
  useQuery({ queryKey: planChatKey(planId ?? ''), queryFn: () => loadChat(planId!), enabled: !!planId, staleTime: 10_000 })
export const usePlanUnread = () => useQuery({ queryKey: PLAN_UNREAD_KEY, queryFn: loadUnread, staleTime: 20_000, refetchInterval: 60_000 })
export const usePlanBlocks = (planId: string | null) =>
  useQuery({ queryKey: planBlocksKey(planId ?? ''), queryFn: () => loadBlocks(planId!), enabled: !!planId, staleTime: 60_000 })

export async function markPlanRead(planId: string) {
  if (demo()) return void demoRead.add(planId)
  if (!online()) return
  await supabaseServer.rpc('shared_plan_mark_read', { p_plan: planId })
}

// --- changes -------------------------------------------------------------------------------------

export const useSendPlanMessage = (planId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: string): Promise<PlanMessage> => {
      const clean = body.trim().slice(0, PLAN_MESSAGE_MAX)
      if (demo()) {
        const msg = { id: `c${Date.now()}`, senderId: 'me', username: 'you', body: clean, at: new Date().toISOString() }
        ;(demoChats[planId] ??= []).push(msg)
        window.setTimeout(() => {
          demoChats[planId].push({ id: `c${Date.now()}r`, senderId: 'ana', username: 'ana', body: /\?$/.test(clean) ? 'Me!' : 'Sounds good', at: new Date().toISOString() })
          demoListeners.forEach((cb) => cb(planId))
        }, 1500)
        return msg
      }
      const { data, error } = await supabaseServer.rpc('shared_plan_send_message', { p_plan: planId, p_body: clean })
      if (error) throw error
      return { id: String(data), senderId: (await myId()) ?? '', username: '', body: clean, at: new Date().toISOString() }
    },
    onSuccess: (msg) => {
      queryClient.setQueryData<PlanMessage[]>(planChatKey(planId), (now) => (now?.some((m) => m.id === msg.id) ? now : [...(now ?? []), msg]))
    },
  })
}

export const usePlanBlock = (planId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ memberId, action }: { memberId: string; action: 'block' | 'mute' | 'unmute' }) => {
      if (!online()) return
      const { error } =
        action === 'block'
          ? await supabaseServer.rpc('shared_plan_block', { p_plan: planId, p_member: memberId })
          : await supabaseServer.rpc('shared_plan_mute', { p_plan: planId, p_member: memberId, p_mute: action === 'mute' })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: planBlocksKey(planId) })
      queryClient.invalidateQueries({ queryKey: planChatKey(planId) })
      queryClient.invalidateQueries({ queryKey: ['friends'] })
    },
  })
}

// --- live ----------------------------------------------------------------------------------------

/** New messages in this plan as they arrive, while the chat is open. Usernames come from the members list. */
export function usePlanChatLive(planId: string, usernameOf: (id: string) => string) {
  const queryClient = useQueryClient()
  useEffect(() => {
    const add = (msg: PlanMessage) =>
      queryClient.setQueryData<PlanMessage[]>(planChatKey(planId), (now) => (now ? (now.some((m) => m.id === msg.id) ? now : [...now, msg]) : now))
    if (demo()) {
      const cb = (id: string) => id === planId && queryClient.setQueryData(planChatKey(planId), [...(demoChats[planId] ?? [])])
      demoListeners.add(cb)
      return () => void demoListeners.delete(cb)
    }
    if (!online()) return
    const channel = supabaseServer
      .channel(`plan-chat-${planId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'shared_plan_messages', filter: `plan_id=eq.${planId}` }, (payload: any) => {
        add({ ...toMessage(payload.new), username: usernameOf(String(payload.new.sender_id)) })
      })
      .subscribe()
    return () => {
      supabaseServer.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, queryClient])
}
