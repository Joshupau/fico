// Gamified Fico (table `pets`, migration 0079): one row per user with the pet's name, outfit, what it
// has earned and the highest level already celebrated. XP and levels are worked out from tables the
// user already fills in (utils/pet.ts), read here as PetFacts. Plain table reads and writes, so the
// pet works offline like the rest of the app.

import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { supabase, supabaseServer } from '@/utils/supabase-client'
import { goalProgress } from '@/components/page/goals/goal-progress'
import type { Goal } from '@/types/goal'
import { loadSocialFacts } from '@/queries/user/friends/friends'
import { NO_FACTS, logDays, type PetFacts, type PetRow, type TodayFacts } from '@/utils/pet'

export const PET_KEY = ['pet']
export const PET_FACTS_KEY = ['pet', 'facts']
const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'

/* eslint-disable @typescript-eslint/no-explicit-any */
const toPet = (r: any): PetRow => ({
  id: String(r.id),
  name: String(r.name ?? ''),
  wearing: Array.isArray(r.wearing) ? r.wearing.map(String) : [],
  earned: r.earned && typeof r.earned === 'object' ? r.earned : typeof r.earned === 'string' ? JSON.parse(r.earned || '{}') : {},
  levelSeen: Number(r.level_seen) || 1,
  createdAt: String(r.created_at),
})

/** The pet, created on first read. Null when the table isn't on the server yet. */
async function loadPet(): Promise<PetRow | null> {
  if (!enabledBackend()) return null
  const { data, error } = await supabase.from('pets').select('*').limit(1)
  if (error) {
    console.warn('[pet] could not load', error.message)
    return null
  }
  if (data && data.length > 0) return toPet(data[0])
  const { data: created, error: insertError } = await supabase.from('pets').insert({}).select('*').single()
  if (insertError) {
    // 23505: another device made it first.
    if (insertError.code === '23505') {
      const again = await supabase.from('pets').select('*').limit(1)
      return again.data?.[0] ? toPet(again.data[0]) : null
    }
    console.warn('[pet] could not create', insertError.message)
    return null
  }
  return toPet(created)
}

export const usePetRow = () => useQuery({ queryKey: PET_KEY, queryFn: loadPet, retry: false, staleTime: 30_000 })

/** The pet's name as saved right now, for pop-ups that read it when they open. */
export const currentPetName = (queryClient: QueryClient) => queryClient.getQueryData<PetRow | null>(PET_KEY)?.name.trim() || 'Fico'

type PetPatch = Partial<Pick<PetRow, 'name' | 'wearing' | 'earned' | 'levelSeen'>>

export async function savePet(queryClient: QueryClient, patch: PetPatch) {
  const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
  if (!pet) return
  // Show the change at once; the save follows.
  queryClient.setQueryData<PetRow | null>(PET_KEY, { ...pet, ...patch })
  const row: Record<string, unknown> = {}
  if (patch.name !== undefined) row.name = patch.name
  if (patch.wearing !== undefined) row.wearing = patch.wearing
  if (patch.earned !== undefined) row.earned = patch.earned
  if (patch.levelSeen !== undefined) row.level_seen = patch.levelSeen
  const { error } = await supabase.from('pets').update(row).eq('id', pet.id)
  if (error) {
    queryClient.setQueryData<PetRow | null>(PET_KEY, (now) => (now ? { ...now, ...Object.fromEntries(Object.keys(patch).map((k) => [k, pet[k as keyof PetRow]])) } : now))
    throw error
  }
}

/**
 * Pet names are unique across Fico (migration 0083), so a name is claimed on the server first. Only
 * then is it saved like any other change, so a taken name never gets stuck in sync.
 * 'ok' also when the server doesn't have the check yet; 'offline' when it can't be reached.
 */
export async function claimPetName(name: string): Promise<'ok' | 'taken' | 'bad' | 'offline'> {
  if (!enabledBackend()) return 'ok'
  try {
    const { data, error } = await supabaseServer.rpc('pet_claim_name', { p_name: name })
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') return 'ok'
      return 'offline'
    }
    return data === 'taken' ? 'taken' : data === 'bad' ? 'bad' : 'ok'
  } catch {
    return 'offline'
  }
}

export const useSavePet = () => {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: (patch: PetPatch) => savePet(queryClient, patch) })
}

// --- facts ---------------------------------------------------------------------------------------

const quiet = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

/** Give up on a slow lookup. Chat history lives only on the server, and offline its retries would hold the whole pet back for ~10 s. */
const within = <T,>(ms: number, work: Promise<T>, fallback: T): Promise<T> =>
  Promise.race([work, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))])

const rows = async (query: PromiseLike<{ data: any[] | null; error: any }>) => {
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

const SAFETY_NET = /emergency|safety|rainy/i

async function loadFacts(since: string): Promise<PetFacts> {
  if (!enabledBackend()) return NO_FACTS
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const [logged, income, wallets, budgets, bills, chats, goals, milestones, debts, worth, social, todays] = await Promise.all([
    quiet(() => rows(supabase.from('transactions').select('created_at,date').order('created_at', { ascending: false }).limit(5000)), []),
    quiet(() => rows(supabase.from('transactions').select('id').eq('type', 'income').limit(1)), []),
    quiet(() => rows(supabase.from('wallets').select('id,name,type,balance,status')), []),
    quiet(() => rows(supabase.from('budgets').select('id,status,created_at')), []),
    quiet(() => rows(supabase.from('bills').select('id').eq('reminder', true).neq('status', 'archived').limit(1)), []),
    // Missing this only delays the "asked Fico" achievement; earned ones are kept on the pet.
    within(1500, quiet(() => rows(supabase.from('chat_threads').select('id').limit(1)), []), []),
    quiet(() => rows(supabase.from('goals').select('id,name,target_amount,linked_wallet_ids,status')), []),
    quiet(() => rows(supabase.from('milestones').select('kind,subject_id,level').in('level', ['100', 'cleared'])), []),
    quiet(() => rows(supabase.from('obligations').select('id').eq('direction', 'debt').eq('status', 'settled').limit(1)), []),
    quiet(() => rows(supabase.from('net_worth_snapshots').select('snapshot_date,net_worth').order('snapshot_date', { ascending: true }).limit(1000)), []),
    // Friends live on the server only; offline this just waits for the next look.
    within(1500, loadSocialFacts(), { friendCount: 0, referred: false }),
    // For the day's challenge: notes, the time and categories of today's entries. Never the amounts.
    quiet(() => rows(supabase.from('transactions').select('created_at,type,description,category_id').gte('created_at', midnight.toISOString()).limit(200)), []),
  ])

  // XP days: entered after the pet arrived. Streak days: from all history, so the
  // streak shows the logging the user already does. logDays says how late an entry can be.
  const sinceMs = new Date(since).getTime()
  const localDay = (v: unknown) => (v ? format(new Date(String(v)), 'yyyy-MM-dd') : null)
  const entries = logged.map((t) => ({ made: localDay(t.created_at)!, dated: localDay(t.date), at: new Date(t.created_at).getTime() }))
  const sinceDay = localDay(since)!
  const loggedDays = logDays(entries.filter((t) => t.at >= sinceMs)).filter((d) => d >= sinceDay)
  const activeDays = logDays(entries)

  const activeWallets = wallets.filter((w) => w.status !== 'archived')
  const goalWallets = activeWallets.filter((w) => w.type !== 'credit_card').map((w) => ({ id: String(w.id), name: w.name, type: w.type, balance: Number(w.balance) || 0 }))

  const weekAgo = Date.now() - 7 * 86_400_000
  const liveBudgets = budgets.filter((b) => b.status !== 'archived')
  const budgetWeekClean = liveBudgets.some((b) => new Date(b.created_at).getTime() <= weekAgo) && !liveBudgets.some((b) => b.status === 'exceeded')

  const liveGoals = goals.filter((g) => g.status !== 'archived')
  const reachedIds = new Set(milestones.filter((m) => m.kind === 'goal' && m.level === '100').map((m) => String(m.subject_id)))
  const progress = liveGoals.map((g) => {
    const goal = { id: String(g.id), name: g.name, targetAmount: Number(g.target_amount) || 0, deadline: null, linkedWalletIds: (g.linked_wallet_ids ?? []).map(String), status: g.status } as Goal
    const p = goalProgress(goal, goalWallets)
    return { goal, p, reached: p.reached || reachedIds.has(goal.id) }
  })
  // Saved in total: each wallet counted once, even when several goals use it.
  const counted = new Map<string, number>()
  for (const { p } of progress) for (const w of p.wallets) counted.set(w.id, w.balance)
  const savedTotal = [...counted.values()].reduce((s, b) => s + Math.max(0, b), 0)

  const worthList = worth.map((w) => Number(w.net_worth) || 0)
  const last = worthList[worthList.length - 1] ?? 0
  const netWorthHigh = worthList.length >= 14 && last > 0 && worthList.slice(0, -1).every((v) => last >= v) && last > worthList[0]

  return {
    loggedDays,
    activeDays,
    hasIncome: income.length > 0,
    walletCount: activeWallets.length,
    hasBudget: liveBudgets.length > 0,
    budgetWeekClean,
    hasBillReminder: bills.length > 0,
    askedChat: chats.length > 0,
    goalReached: reachedIds.size > 0 || progress.some((x) => x.reached),
    safetyNetFilled: progress.some((x) => x.reached && SAFETY_NET.test(x.goal.name)),
    debtCleared: debts.length > 0 || milestones.some((m) => m.kind === 'debt' && m.level === 'cleared'),
    netWorthHigh,
    savedTotal,
    allGoalsDone: progress.length > 0 && progress.every((x) => x.reached),
    friendCount: social.friendCount,
    referred: social.referred,
    hasGoal: liveGoals.length > 0,
    today: todayFacts(todays),
  }
}

function todayFacts(list: any[]): TodayFacts {
  const priced = list.filter((t) => t.type === 'income' || t.type === 'expense')
  return {
    noted: list.some((t) => String(t.description ?? '').trim().length > 0),
    early: list.some((t) => new Date(t.created_at).getHours() < 12),
    entries: priced.length,
    uncategorized: priced.filter((t) => !t.category_id).length,
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const usePetFacts = (since: string | undefined) =>
  useQuery({ queryKey: [...PET_FACTS_KEY, since], queryFn: () => loadFacts(since!), enabled: !!since, staleTime: 15_000 })
