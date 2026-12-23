// Plans with friends (fico-api migration 0086): save together, or plan and split an event's costs.
// Online only, like friends: plans live across several people's accounts, so these calls go straight
// to Supabase. A plan's members see only what's added to the plan, never anyone's wallets or spending.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import type { Look } from '@/utils/pet'
import { settleUp, splitEqually } from '@/utils/shared-plans'

export const PLANS_KEY = ['shared-plans']
export const planKey = (id: string) => ['shared-plans', id]

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
// Written out so production builds drop the sample plans (see lib/demo/demo.ts).
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

export type PlanKind = 'save' | 'event'
export type EntryKind = 'save' | 'expense' | 'settle'

export interface PlanSummary {
  id: string
  kind: PlanKind
  name: string
  emoji: string
  target: number | null
  eventDate: string | null
  currency: string
  status: 'active' | 'done'
  myStatus: 'invited' | 'joined'
  invitedBy: string
  members: number
  usernames: string[]
  saved: number
  spent: number
  mySaved: number
  /** + others owe me, − I owe others. */
  myBalance: number
}

export interface PlanMember {
  id: string
  username: string
  status: 'invited' | 'joined'
  petName: string
  look: Look
  wearing: string[]
  level: number
  saved: number
  balance: number
}

export interface PlanLine {
  id: string
  name: string
  amount: number
}

export interface PlanEntry {
  id: string
  kind: EntryKind
  amount: number
  title: string
  lineId: string | null
  paidBy: string
  paidTo: string | null
  date: string
  createdBy: string
  shares: Record<string, number>
}

export interface PlanDetail {
  me: string
  plan: { id: string; kind: PlanKind; name: string; emoji: string; target: number | null; eventDate: string | null; currency: string; status: 'active' | 'done'; createdBy: string }
  members: PlanMember[]
  lines: PlanLine[]
  entries: PlanEntry[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any) => Number(v) || 0
const toSummary = (r: any): PlanSummary => ({
  id: String(r.id),
  kind: r.kind,
  name: String(r.name ?? ''),
  emoji: String(r.emoji ?? ''),
  target: r.target == null ? null : num(r.target),
  eventDate: r.event_date ?? null,
  currency: String(r.currency ?? 'PHP'),
  status: r.status === 'done' ? 'done' : 'active',
  myStatus: r.my_status === 'joined' ? 'joined' : 'invited',
  invitedBy: String(r.invited_by ?? ''),
  members: num(r.members),
  usernames: Array.isArray(r.usernames) ? r.usernames.map(String) : [],
  saved: num(r.saved),
  spent: num(r.spent),
  mySaved: num(r.my_saved),
  myBalance: num(r.my_balance),
})

const toDetail = (d: any): PlanDetail => ({
  me: String(d.me),
  plan: {
    id: String(d.plan.id),
    kind: d.plan.kind,
    name: String(d.plan.name ?? ''),
    emoji: String(d.plan.emoji ?? ''),
    target: d.plan.target == null ? null : num(d.plan.target),
    eventDate: d.plan.event_date ?? null,
    currency: String(d.plan.currency ?? 'PHP'),
    status: d.plan.status === 'done' ? 'done' : 'active',
    createdBy: String(d.plan.created_by),
  },
  members: (d.members ?? []).map((m: any) => ({
    id: String(m.id),
    username: String(m.username ?? ''),
    status: m.status === 'joined' ? 'joined' : 'invited',
    petName: String(m.pet_name ?? ''),
    look: (m.look ?? 'egg') as Look,
    wearing: Array.isArray(m.wearing) ? m.wearing.map(String) : [],
    level: num(m.level) || 1,
    saved: num(m.saved),
    balance: num(m.balance),
  })),
  lines: (d.lines ?? []).map((l: any) => ({ id: String(l.id), name: String(l.name), amount: num(l.amount) })),
  entries: (d.entries ?? []).map((e: any) => ({
    id: String(e.id),
    kind: e.kind,
    amount: num(e.amount),
    title: String(e.title ?? ''),
    lineId: e.line_id ?? null,
    paidBy: String(e.paid_by),
    paidTo: e.paid_to ?? null,
    date: String(e.date),
    createdBy: String(e.created_by),
    shares: Object.fromEntries(Object.entries(e.shares ?? {}).map(([k, v]) => [k, num(v)])),
  })),
})

// --- sample plans for demo mode ------------------------------------------------------------------

const ME = 'me'
const demoMembers: PlanMember[] = [
  { id: ME, username: 'you', status: 'joined', petName: 'Fico', look: 'young', wearing: [], level: 5, saved: 0, balance: 0 },
  { id: 'migs', username: 'migs', status: 'joined', petName: 'Mango', look: 'peacock', wearing: ['tophat', 'bowtie'], level: 9, saved: 0, balance: 0 },
  { id: 'ana', username: 'ana', status: 'joined', petName: 'Piso', look: 'young', wearing: ['flowers', 'scarf', 'color:rose'], level: 6, saved: 0, balance: 0 },
  { id: 'jr', username: 'jr', status: 'invited', petName: 'Pip', look: 'chick', wearing: ['cap'], level: 3, saved: 0, balance: 0 },
]
let demoPlans: PlanDetail[] = [
  {
    me: ME,
    plan: { id: 'p1', kind: 'event', name: 'Baguio trip', emoji: '🏔️', target: 15000, eventDate: '2027-01-20', currency: 'PHP', status: 'active', createdBy: ME },
    members: demoMembers.map((m) => ({ ...m })),
    lines: [
      { id: 'l1', name: 'Hotel', amount: 7500 },
      { id: 'l2', name: 'Bus', amount: 3000 },
      { id: 'l3', name: 'Food', amount: 4500 },
    ],
    entries: [
      { id: 'e3', kind: 'settle', amount: 1000, title: 'GCash', lineId: null, paidBy: 'ana', paidTo: ME, date: '2026-12-22', createdBy: 'ana', shares: {} },
      { id: 'e2', kind: 'expense', amount: 2700, title: 'Bus tickets', lineId: 'l2', paidBy: 'migs', paidTo: null, date: '2026-12-21', createdBy: 'migs', shares: splitEqually(2700, [ME, 'migs', 'ana']) },
      { id: 'e1', kind: 'expense', amount: 6000, title: 'Hotel deposit', lineId: 'l1', paidBy: ME, paidTo: null, date: '2026-12-20', createdBy: ME, shares: splitEqually(6000, [ME, 'migs', 'ana']) },
    ],
  },
  {
    me: ME,
    plan: { id: 'p2', kind: 'save', name: 'Japan 2027', emoji: '🗾', target: 60000, eventDate: '2027-10-01', currency: 'PHP', status: 'active', createdBy: 'migs' },
    members: demoMembers.slice(0, 2).map((m) => ({ ...m })),
    lines: [],
    entries: [
      { id: 's3', kind: 'save', amount: 2500, title: '', lineId: null, paidBy: 'migs', paidTo: null, date: '2026-12-15', createdBy: 'migs', shares: {} },
      { id: 's2', kind: 'save', amount: 3000, title: 'Payday', lineId: null, paidBy: ME, paidTo: null, date: '2026-12-15', createdBy: ME, shares: {} },
      { id: 's1', kind: 'save', amount: 5000, title: '13th month', lineId: null, paidBy: ME, paidTo: null, date: '2026-12-10', createdBy: ME, shares: {} },
    ],
  },
]
const demoInvite: PlanSummary = {
  id: 'p3',
  kind: 'event',
  name: 'Ana’s birthday dinner',
  emoji: '🎂',
  target: 6000,
  eventDate: '2027-01-05',
  currency: 'PHP',
  status: 'active',
  myStatus: 'invited',
  invitedBy: 'ana',
  members: 2,
  usernames: ['ana', 'migs'],
  saved: 0,
  spent: 0,
  mySaved: 0,
  myBalance: 0,
}
let demoInviteOpen = true

/** Work the totals out like the server does, so demo mode behaves the same. */
function demoRecount(p: PlanDetail): PlanDetail {
  const members = p.members.map((m) => {
    let balance = 0
    let saved = 0
    for (const e of p.entries) {
      if (e.kind === 'save' && e.paidBy === m.id) saved += e.amount
      if (e.kind !== 'save' && e.paidBy === m.id) balance += e.amount
      if (e.kind === 'expense') balance -= e.shares[m.id] ?? 0
      if (e.kind === 'settle' && e.paidTo === m.id) balance -= e.amount
    }
    return { ...m, saved, balance: Math.round(balance * 100) / 100 }
  })
  return { ...p, members }
}
demoPlans = demoPlans.map(demoRecount)

const demoSummary = (p: PlanDetail): PlanSummary => ({
  id: p.plan.id,
  kind: p.plan.kind,
  name: p.plan.name,
  emoji: p.plan.emoji,
  target: p.plan.target,
  eventDate: p.plan.eventDate,
  currency: p.plan.currency,
  status: p.plan.status,
  myStatus: 'joined',
  invitedBy: '',
  members: p.members.filter((m) => m.status === 'joined').length,
  usernames: p.members.filter((m) => m.status === 'joined').map((m) => m.username),
  saved: p.entries.filter((e) => e.kind === 'save').reduce((s, e) => s + e.amount, 0),
  spent: p.entries.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount, 0),
  mySaved: p.members.find((m) => m.id === p.me)?.saved ?? 0,
  myBalance: p.members.find((m) => m.id === p.me)?.balance ?? 0,
})

const demoEdit = (id: string, f: (p: PlanDetail) => PlanDetail) => {
  demoPlans = demoPlans.map((p) => (p.plan.id === id ? demoRecount(f(p)) : p))
}

// --- reads ---------------------------------------------------------------------------------------

/** Null when plans aren't on the server yet (or there's no server). */
async function loadPlans(): Promise<PlanSummary[] | null> {
  if (demo()) return [...(demoInviteOpen ? [demoInvite] : []), ...demoPlans.map(demoSummary)]
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('shared_plans_list')
  if (error) {
    console.warn('[shared plans] could not load', error.message)
    return null
  }
  return (data ?? []).map(toSummary)
}

async function loadPlan(id: string): Promise<PlanDetail | null> {
  if (demo()) return demoPlans.find((p) => p.plan.id === id) ?? null
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('shared_plan_get', { p_plan: id })
  if (error) {
    if (/not in this plan/.test(error.message)) return null
    throw error
  }
  return data ? toDetail(data) : null
}

export const usePlans = () => useQuery({ queryKey: PLANS_KEY, queryFn: loadPlans, retry: 1, staleTime: 20_000, refetchInterval: 60_000 })
// Friends add to the plan from their phones, so keep it fresh while it's open.
export const usePlan = (id: string | null) =>
  useQuery({ queryKey: planKey(id ?? ''), queryFn: () => loadPlan(id!), enabled: !!id, retry: 1, staleTime: 5_000, refetchInterval: 20_000 })

/** Who pays whom to settle the plan, from the members' balances. */
export const planTransfers = (p: PlanDetail) => settleUp(p.members.filter((m) => m.status === 'joined').map((m) => ({ id: m.id, balance: m.balance })))

// --- changes -------------------------------------------------------------------------------------

const rpc = async (name: string, args: Record<string, unknown>) => {
  const { data, error } = await supabaseServer.rpc(name, args)
  if (error) throw error
  return data
}

const useRefresh = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: PLANS_KEY })
}

export interface NewPlan {
  kind: PlanKind
  name: string
  emoji: string
  target: number | null
  eventDate: string | null
  currency: string
  /** Friendship ids from the friends list. */
  friends: string[]
  lines: { name: string; amount: number }[]
}

export const useCreatePlan = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (p: NewPlan): Promise<string> => {
      if (demo()) {
        const id = `p${Date.now()}`
        demoPlans = [
          { me: ME, plan: { id, kind: p.kind, name: p.name, emoji: p.emoji, target: p.target, eventDate: p.eventDate, currency: p.currency, status: 'active', createdBy: ME }, members: [{ ...demoMembers[0] }], lines: p.lines.map((l, i) => ({ id: `${id}l${i}`, ...l })), entries: [] },
          ...demoPlans,
        ]
        return id
      }
      return String(
        await rpc('shared_plan_create', {
          p_kind: p.kind,
          p_name: p.name,
          p_emoji: p.emoji,
          p_target: p.target,
          p_event_date: p.eventDate,
          p_currency: p.currency,
          p_friends: p.friends,
          p_lines: p.lines,
        })
      )
    },
    onSuccess: refresh,
  })
}

export const useUpdatePlan = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (p: { id: string; name: string; emoji: string; target: number | null; eventDate: string | null; status: 'active' | 'done'; lines?: { id?: string; name: string; amount: number }[] }) => {
      if (demo()) {
        demoEdit(p.id, (d) => ({
          ...d,
          plan: { ...d.plan, name: p.name, emoji: p.emoji, target: p.target, eventDate: p.eventDate, status: p.status },
          lines: p.lines ? p.lines.map((l, i) => ({ id: l.id ?? `${p.id}n${i}${Date.now()}`, name: l.name, amount: l.amount })) : d.lines,
        }))
        return
      }
      await rpc('shared_plan_update', { p_plan: p.id, p_name: p.name, p_emoji: p.emoji, p_target: p.target, p_event_date: p.eventDate, p_status: p.status })
      if (p.lines) await rpc('shared_plan_set_lines', { p_plan: p.id, p_lines: p.lines })
    },
    onSuccess: refresh,
  })
}

export const useRespondPlan = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      if (demo()) {
        demoInviteOpen = false
        return
      }
      await rpc('shared_plan_respond', { p_plan: id, p_accept: accept })
    },
    onSuccess: refresh,
  })
}

export const useInviteToPlan = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, friends }: { id: string; friends: string[] }) => {
      if (demo()) return friends.length
      return Number(await rpc('shared_plan_invite', { p_plan: id, p_friends: friends }))
    },
    onSuccess: refresh,
  })
}

export type LeaveResult = 'left' | 'deleted' | 'not_settled'

export const useLeavePlan = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, who, wholePlan }: { id: string; who?: string; wholePlan?: boolean }): Promise<LeaveResult> => {
      if (demo()) {
        const p = demoPlans.find((d) => d.plan.id === id)
        if (who) {
          demoEdit(id, (d) => ({ ...d, members: d.members.filter((m) => m.id !== who) }))
          return 'left'
        }
        if (p && (wholePlan ? p.members.some((m) => m.balance !== 0) : (p.members.find((m) => m.id === ME)?.balance ?? 0) !== 0)) return 'not_settled'
        demoPlans = demoPlans.filter((d) => d.plan.id !== id)
        return wholePlan ? 'deleted' : 'left'
      }
      if (wholePlan) return (await rpc('shared_plan_delete', { p_plan: id })) as LeaveResult
      return (await rpc('shared_plan_leave', { p_plan: id, p_who: who ?? null })) as LeaveResult
    },
    onSuccess: refresh,
  })
}

export interface NewEntry {
  planId: string
  kind: EntryKind
  amount: number
  title: string
  paidBy: string
  paidTo?: string | null
  shares?: Record<string, number>
  lineId?: string | null
  date: string
}

export const useAddEntry = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (e: NewEntry): Promise<string> => {
      if (demo()) {
        const id = `x${Date.now()}`
        demoEdit(e.planId, (d) => ({
          ...d,
          entries: [{ id, kind: e.kind, amount: e.amount, title: e.title, lineId: e.lineId ?? null, paidBy: e.paidBy, paidTo: e.paidTo ?? null, date: e.date, createdBy: ME, shares: e.shares ?? {} }, ...d.entries],
        }))
        return id
      }
      return String(
        await rpc('shared_plan_add_entry', {
          p_plan: e.planId,
          p_kind: e.kind,
          p_amount: e.amount,
          p_title: e.title,
          p_paid_by: e.paidBy,
          p_paid_to: e.kind === 'settle' ? e.paidTo : null,
          p_shares: e.kind === 'expense' ? e.shares ?? {} : {},
          p_line: e.kind === 'expense' ? e.lineId ?? null : null,
          p_date: e.date,
        })
      )
    },
    onSuccess: refresh,
  })
}

export const useDeleteEntry = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ planId, id }: { planId: string; id: string }) => {
      if (demo()) {
        demoEdit(planId, (d) => ({ ...d, entries: d.entries.filter((x) => x.id !== id) }))
        return
      }
      await rpc('shared_plan_delete_entry', { p_entry: id })
    },
    onSuccess: refresh,
  })
}

/** Tag on the lending rows a plan makes in my own Debts, so settling up can find them again. */
export const planTag = (planId: string) => `shared-plan:${planId}`
