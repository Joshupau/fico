// Fico chat: saved conversations and today's allowance. Online only. The chat tables are not in
// the offline database, so these reads always go to Supabase. Messages are written only by the
// fico-chat edge function; the app may delete its own threads.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '@/utils/supabase-client'

export type ChatAction = {
  kind: 'transaction'
  type: 'expense' | 'income' | 'transfer'
  amount: number
  wallet_id: string
  wallet_name: string
  to_wallet_id: string | null
  to_wallet_name: string | null
  category_id: string | null
  category_name: string | null
  description: string
  date: string
}

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  actions: ChatAction[] | null
  created_at: string
  /** Set only on messages shown before the server answered. */
  pending?: boolean
}

export type ChatThread = { id: string; title: string; updated_at: string }

export type ChatUsage = { used: number; limit: number }

export const DAILY_LIMIT = 20

/** Manila calendar day, matching the server's allowance. */
const manilaToday = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)

export const chatKeys = {
  threads: ['chat', 'threads'] as const,
  messages: (id: string) => ['chat', 'messages', id] as const,
  usage: ['chat', 'usage'] as const,
}

export const useChatThreads = () =>
  useQuery({
    queryKey: chatKeys.threads,
    queryFn: async (): Promise<ChatThread[]> => {
      const { data, error } = await supabase
        .from('chat_threads')
        .select('id, title, updated_at')
        .order('updated_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return data ?? []
    },
  })

export const useChatMessages = (threadId: string | null) =>
  useQuery({
    queryKey: chatKeys.messages(threadId ?? 'none'),
    enabled: !!threadId,
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('id, role, content, actions, created_at')
        .eq('thread_id', threadId)
        // Newest 500, so a long chat never loses its latest turns; shown oldest first.
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throw error
      return ((data ?? []) as ChatMessage[]).reverse()
    },
  })

export const useChatUsage = () =>
  useQuery({
    queryKey: chatKeys.usage,
    queryFn: async (): Promise<ChatUsage> => {
      const { data, error } = await supabase
        .from('ai_usage')
        .select('messages')
        .eq('day', manilaToday())
        .maybeSingle()
      if (error) throw error
      return { used: data?.messages ?? 0, limit: DAILY_LIMIT }
    },
  })

export class ChatLimitError extends Error {
  constructor(public usage: ChatUsage) {
    super(`You've used all ${usage.limit} Fico chats for today. They reset at midnight.`)
  }
}

type SendResult = {
  thread_id: string
  title: string | null
  user_message_id: string | null
  message: ChatMessage
  usage: ChatUsage
}

export const useSendChat = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ threadId, message }: { threadId: string | null; message: string }): Promise<SendResult> => {
      const { data, error } = await supabase.functions.invoke('fico-chat', {
        body: { thread_id: threadId, message },
      })
      if (error) {
        let body: { error?: string; used?: number; limit?: number } | null = null
        if (error instanceof FunctionsHttpError) body = await error.context.json().catch(() => null)
        if (body?.error === 'limit') throw new ChatLimitError({ used: body.used ?? DAILY_LIMIT, limit: body.limit ?? DAILY_LIMIT })
        throw new Error(body?.error || "Couldn't reach Fico. Check your connection and try again.")
      }
      return data as SendResult
    },
    onSuccess: (result) => {
      queryClient.setQueryData(chatKeys.usage, result.usage)
      void queryClient.invalidateQueries({ queryKey: chatKeys.threads })
    },
    onError: (error) => {
      if (error instanceof ChatLimitError) queryClient.setQueryData(chatKeys.usage, error.usage)
    },
  })
}

export const useDeleteChat = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('chat_threads').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: (_d, id) => {
      queryClient.removeQueries({ queryKey: chatKeys.messages(id) })
      return queryClient.invalidateQueries({ queryKey: chatKeys.threads })
    },
  })
}

// Which suggested changes the user already saved or dismissed, kept on this device.
const ACTED_KEY = 'fico.chat.acted'
export type ActedState = 'saved' | 'dismissed'
export function readActed(): Record<string, ActedState> {
  try {
    return JSON.parse(localStorage.getItem(ACTED_KEY) || '{}')
  } catch {
    return {}
  }
}
export function writeActed(key: string, state: ActedState) {
  const all = readActed()
  all[key] = state
  const keys = Object.keys(all)
  // Keep the newest 300 so this never grows without bound.
  for (const k of keys.slice(0, Math.max(0, keys.length - 300))) delete all[k]
  localStorage.setItem(ACTED_KEY, JSON.stringify(all))
}

/** Asks the floating Fico panel (on-device logging and receipt scan) to open on its next mount. */
export const OPEN_PANEL_KEY = 'fico.openPanel'
