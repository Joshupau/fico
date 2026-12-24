'use client'

// Plans with friends: save money together for something, or plan and split an event's costs (a trip,
// a dinner). Members see only what's added to the plan, never anyone's wallets or other spending, and
// Fico never moves money between people: you pay each other the usual way and mark it here.
//
// Your own wallets change only when you choose to log your part (see utils/shared-plans.ts
// walletPlanForCost): your share of a cost you paid is spending, the friends' part is lending in Debts,
// and a settle-up is spending when you pay or a repayment of that lending when you're paid back.
// Data: queries/user/friends/shared-plans.ts (fico-api migration 0086).

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { ArrowRight, Check, ChevronLeft, MessageCircle, PiggyBank, Plus, Receipt, Settings, Trash2, UserPlus, Users, X } from '@/components/ui/icons'
import { EmptyState } from '@/components/peacock-mascot'
import { PixelPet } from '@/components/pet/pixel-pet'
import { BlockBar, Plate, StatBox, StatLine, SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { chipClass, Field, FormSheet, fieldClass, MoneyField, scrollRowClass } from '@/components/ui/form-sheet'
import { WalletPicker } from '@/components/page/wallet/wallet-picker'
import { useFriends } from '@/queries/user/friends/friends'
import {
  planTag,
  planTransfers,
  useAddEntry,
  useCreatePlan,
  useDeleteEntry,
  useInviteToPlan,
  useLeavePlan,
  usePlan,
  usePlans,
  useRespondPlan,
  useUpdatePlan,
  type EntryKind,
  type PlanDetail,
  type PlanEntry,
  type PlanKind,
  type PlanMember,
  type PlanSummary,
} from '@/queries/user/friends/shared-plans'
import { usePlanUnread } from '@/queries/user/friends/plan-chat'
import { PlanChat } from '@/components/together/plan-chat'
import { useCreateTransaction } from '@/queries/user/transaction/transaction'
import { useCreateObligation, useListObligations, useRecordObligationPayment } from '@/queries/user/obligation/obligations'
import { useListCategories } from '@/queries/user/category/categories'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { planProgress, sharesOk, sharesTotal, splitEqually, walletPlanForCost } from '@/utils/shared-plans'
import { cn } from '@/lib/utils'
import type { Obligation } from '@/types/obligation'

const card = 'rounded-3xl border border-border bg-card shadow-ios p-4 sm:p-5'
const button =
  'inline-flex h-11 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-transform duration-(--dur-press) active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50'
const EMOJI: Record<PlanKind, string[]> = {
  save: ['🐷', '✈️', '🗾', '🏝️', '🎁', '🏠', '🚗', '💍'],
  event: ['🏔️', '🏖️', '🎂', '🍜', '🎉', '⛺', '🎤', '🎄'],
}
const today = () => format(new Date(), 'yyyy-MM-dd')
const niceDate = (d: string | null) => (d ? format(parseISO(d), 'MMM d, yyyy') : '')

function useMoney() {
  const { currency } = useSettingsStore()
  return (n: number, c?: string) => formatMoney(n, c ?? currency)
}

function Shell({ children, title }: { children: ReactNode; title: string }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">With friends</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">{title}</h1>
          <div className="mt-5 space-y-6">{children}</div>
        </main>
      </IonContent>
    </IonPage>
  )
}

function SectionTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
      {aside && <span className="text-sm text-muted-foreground">{aside}</span>}
    </div>
  )
}

const KIND_NAME: Record<PlanKind, string> = { save: 'Saving together', event: 'Event budget' }

/** "You're owed ₱1,000", "You owe ₱900" or "All settled up". */
function BalanceText({ balance, className }: { balance: number; className?: string }) {
  const money = useMoney()
  if (Math.abs(balance) < 0.005) return <span className={cn('text-muted-foreground', className)}>All settled up</span>
  return balance > 0 ? (
    <span className={cn('text-success', className)}>You&rsquo;re owed {money(balance)}</span>
  ) : (
    <span className={cn('text-destructive', className)}>You owe {money(-balance)}</span>
  )
}

/* ---------- list of plans ---------- */

function Invites({ plans }: { plans: PlanSummary[] }) {
  const { mutate, isPending, variables } = useRespondPlan()
  const invites = plans.filter((p) => p.myStatus === 'invited')
  if (!invites.length) return null
  return (
    <div>
      <SectionTitle title="Invites" aside={invites.length} />
      <ul className={cn(card, 'mt-3 divide-y divide-border p-0 sm:p-0')}>
        {invites.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
            {p.emoji && <PixelEmoji emoji={p.emoji} className="size-8 shrink-0" />}
            <p className="min-w-0 flex-1 text-sm text-foreground">
              <strong>@{p.invitedBy}</strong> asked you to join <strong>{p.name}</strong>
              <span className="block text-muted-foreground">
                {KIND_NAME[p.kind]}
                {p.eventDate ? ` · ${niceDate(p.eventDate)}` : ''} · with {p.usernames.map((u) => `@${u}`).join(', ')}
              </span>
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={isPending && variables?.id === p.id} onClick={() => mutate({ id: p.id, accept: false })} className={cn(button, 'h-9 border border-border bg-secondary text-foreground')}>
                Decline
              </button>
              <button
                type="button"
                disabled={isPending && variables?.id === p.id}
                onClick={() => mutate({ id: p.id, accept: true }, { onSuccess: () => toast.success(`You joined ${p.name}`) })}
                className={cn(button, 'h-9 bg-primary text-primary-foreground')}
              >
                Join
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function UnreadBadge({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return (
    <span className={cn('inline-flex h-6 min-w-6 shrink-0 items-center justify-center bg-destructive px-1.5 text-xs font-bold text-white tabular-nums', className)} aria-label={`${n} unread ${n === 1 ? 'message' : 'messages'}`}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

function PlanCard({ p }: { p: PlanSummary }) {
  const money = useMoney()
  const { data: unread } = usePlanUnread()
  const prog = planProgress(p.kind, p.target, p.saved, p.spent)
  return (
    <li>
      <Link to={`/together?plan=${p.id}`} className={cn(card, 'block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary')}>
        <Plate title={p.name} icon={p.kind === 'save' ? 'nest' : 'calendar'}>
          <UnreadBadge n={unread?.[p.id] ?? 0} />
          {p.emoji && <PixelEmoji emoji={p.emoji} className="size-6 shrink-0" />}
        </Plate>
        <p className="text-sm text-muted-foreground">
          {KIND_NAME[p.kind]}
          {p.eventDate ? ` · ${niceDate(p.eventDate)}` : ''}
          {p.status === 'done' ? ' · Done' : ''}
        </p>
        {prog.target ? (
          <>
            <BlockBar pct={prog.pct} color={prog.over ? 'var(--destructive)' : p.kind === 'save' ? 'var(--exp)' : 'var(--gold)'} className="mt-3" />
            <p className="mt-1.5 text-sm tabular-nums text-foreground">
              {money(prog.done, p.currency)} {p.kind === 'save' ? 'saved' : 'spent'} of {money(prog.target, p.currency)}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm tabular-nums text-foreground">
            {money(prog.done, p.currency)} {p.kind === 'save' ? 'saved' : 'spent'} so far
          </p>
        )}
        <dl className="mt-3 space-y-1.5">
          <StatLine label="People">{p.usernames.map((u) => `@${u}`).join(', ')}</StatLine>
          {p.kind === 'save' ? (
            <StatLine label="You put in">{money(p.mySaved, p.currency)}</StatLine>
          ) : (
            <StatLine label="You">
              <BalanceText balance={p.myBalance} />
            </StatLine>
          )}
        </dl>
      </Link>
    </li>
  )
}

const LIST_TABS = ['active', 'done'] as const

function PlanList({ onNew }: { onNew: (k: PlanKind) => void }) {
  const { data: plans, isLoading } = usePlans()
  const [pickedTab, setTab] = useSubTab(LIST_TABS)
  if (isLoading) return <Skeleton className="h-64 rounded-3xl" />
  if (!plans) {
    return (
      <section className={card}>
        <EmptyState pose="advisor" title="Plans with friends aren't set up yet" description="Check your connection and open this page again." />
      </section>
    )
  }
  const joined = plans.filter((p) => p.myStatus === 'joined')
  const active = joined.filter((p) => p.status === 'active')
  const done = joined.filter((p) => p.status === 'done')
  const tab = done.length ? pickedTab : 'active'
  return (
    <>
      <Invites plans={plans} />
      {done.length > 0 && (
        <SubTabs
          label="Plans"
          tabs={[
            { value: 'active', label: 'Active', badge: active.length || undefined },
            { value: 'done', label: 'Done', badge: done.length },
          ]}
          value={tab}
          onChange={setTab}
        />
      )}
      {tab === 'active' && (
      <TabPanel value="active" className="space-y-6">
      <div>
        <SectionTitle title="Your plans" aside={active.length || undefined} />
        {active.length ? (
          <ul className="mt-3 space-y-4">
            {active.map((p) => (
              <PlanCard key={p.id} p={p} />
            ))}
          </ul>
        ) : (
          <div className={cn(card, 'mt-3')}>
            <EmptyState pose="advisor" title="No plans yet" description="Start one and invite friends: save up for a trip together, or plan an outing and split what it costs." />
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onNew('save')} className={cn(button, 'h-12 bg-primary text-primary-foreground')}>
          <PiggyBank className="h-4 w-4" aria-hidden="true" />
          Save together
        </button>
        <button type="button" onClick={() => onNew('event')} className={cn(button, 'h-12 border-2 border-(--ink) bg-card text-foreground')}>
          <Receipt className="h-4 w-4" aria-hidden="true" />
          Plan an event
        </button>
      </div>
      </TabPanel>
      )}
      {tab === 'done' && (
        <TabPanel value="done">
          <SectionTitle title="Done" aside={done.length} />
          <ul className="mt-3 space-y-4">
            {done.map((p) => (
              <PlanCard key={p.id} p={p} />
            ))}
          </ul>
        </TabPanel>
      )}
    </>
  )
}

/* ---------- new / edit plan ---------- */

interface LineDraft {
  id?: string
  name: string
  amount: string
}

function PlanSheet({ open, kind: startKind, plan, onClose, onCreated }: { open: boolean; kind: PlanKind; plan: PlanDetail | null; onClose: () => void; onCreated?: (id: string) => void }) {
  const { currency } = useSettingsStore()
  const money = useMoney()
  const { data: friends } = useFriends()
  const create = useCreatePlan()
  const update = useUpdatePlan()
  const [kind, setKind] = useState<PlanKind>(startKind)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('')
  const [target, setTarget] = useState('')
  const [date, setDate] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [lines, setLines] = useState<LineDraft[]>([])

  useEffect(() => {
    if (!open) return
    const k = plan?.plan.kind ?? startKind
    setKind(k)
    setName(plan?.plan.name ?? '')
    setEmoji(plan?.plan.emoji ?? EMOJI[k][0])
    setTarget(plan?.plan.target ? String(plan.plan.target) : '')
    setDate(plan?.plan.eventDate ?? '')
    setPicked([])
    setLines(plan ? plan.lines.map((l) => ({ id: l.id, name: l.name, amount: String(l.amount) })) : [])
  }, [open, plan, startKind])

  const accepted = (friends ?? []).filter((f) => f.kind === 'friend')
  const cleanLines = lines.map((l) => ({ id: l.id, name: l.name.trim(), amount: Number(l.amount) || 0 })).filter((l) => l.name && l.amount > 0)
  const linesSum = cleanLines.reduce((s, l) => s + l.amount, 0)
  const busy = create.isPending || update.isPending

  const submit = () => {
    if (!name.trim()) return void toast.error('Give the plan a name')
    const targetNum = Number(target) || (kind === 'event' && linesSum > 0 ? linesSum : 0)
    if (plan) {
      update.mutate(
        { id: plan.plan.id, name: name.trim(), emoji, target: targetNum || null, eventDate: date || null, status: plan.plan.status, lines: kind === 'event' ? cleanLines : undefined },
        { onSuccess: () => (toast.success('Plan saved'), onClose()), onError: () => toast.error('Could not save. Check your connection.') }
      )
      return
    }
    create.mutate(
      { kind, name: name.trim(), emoji, target: targetNum || null, eventDate: date || null, currency, friends: picked, lines: kind === 'event' ? cleanLines : [] },
      {
        onSuccess: (id) => {
          toast.success(picked.length ? `Plan started. ${picked.length === 1 ? 'Your friend gets' : 'Your friends get'} an invite.` : 'Plan started')
          onClose()
          onCreated?.(id)
        },
        onError: (e) => toast.error(/too many plans/.test((e as Error)?.message ?? '') ? 'You have 30 plans going. Finish one first.' : 'Could not start the plan. Check your connection.'),
      }
    )
  }

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={plan ? 'Edit plan' : kind === 'save' ? 'Save together' : 'Plan an event'}
      description="Name the plan, set a target or budget, and pick friends to invite."
      submitLabel={plan ? 'Save' : 'Start plan'}
      onSubmit={submit}
      busy={busy}
    >
      {!plan && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kind of plan">
          {(['save', 'event'] as PlanKind[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k)
                if (EMOJI[kind].includes(emoji)) setEmoji(EMOJI[k][0])
              }}
              className={cn(chipClass(kind === k), 'rounded-2xl py-3')}
            >
              {KIND_NAME[k]}
            </button>
          ))}
        </div>
      )}
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={kind === 'save' ? 'Japan 2027' : 'Baguio trip'} aria-label="Name" className={fieldClass} />
      </Field>
      <Field label="Picture">
        <div className={scrollRowClass} role="group" aria-label="Picture">
          {EMOJI[kind].map((em) => (
            <button key={em} type="button" aria-pressed={emoji === em} aria-label={em} onClick={() => setEmoji(em)} className={cn(chipClass(emoji === em), 'px-2.5')}>
              <PixelEmoji emoji={em} className="size-6" />
            </button>
          ))}
        </div>
      </Field>
      <Field label={kind === 'save' ? 'Target (optional)' : 'Budget (optional)'} hint={kind === 'event' && !target && linesSum > 0 ? `Leave it empty to use the budget lines: ${money(linesSum)}.` : undefined}>
        <MoneyField value={target} onChange={setTarget} ariaLabel={kind === 'save' ? 'Target' : 'Budget'} />
      </Field>
      <Field label={kind === 'save' ? 'Save by (optional)' : 'Date (optional)'}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" className={fieldClass} />
      </Field>
      {kind === 'event' && (
        <Field label="Budget lines (optional)" hint="Like Hotel, Food and Gas. Costs can go under a line.">
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={l.name}
                  maxLength={30}
                  onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  placeholder="Hotel"
                  aria-label={`Line ${i + 1} name`}
                  className={cn(fieldClass, 'flex-1')}
                />
                <input
                  value={l.amount}
                  inputMode="decimal"
                  onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/[^0-9.]/g, '') } : x)))}
                  placeholder="0"
                  aria-label={`Line ${i + 1} amount`}
                  className={cn(fieldClass, 'w-28 tabular-nums')}
                />
                <button type="button" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))} className="hit shrink-0 px-2 text-muted-foreground hover:text-destructive">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            {lines.length < 30 && (
              <button type="button" onClick={() => setLines([...lines, { name: '', amount: '' }])} className="flex h-10 items-center gap-1.5 text-sm font-semibold text-primary">
                <Plus className="h-4 w-4" aria-hidden="true" /> Add a line
              </button>
            )}
          </div>
        </Field>
      )}
      {!plan && (
        <Field label="Invite friends" hint="They join when they accept. They see only this plan, never your wallets or other spending.">
          {accepted.length ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Friends to invite">
              {accepted.map((f) => (
                <button key={f.id} type="button" aria-pressed={picked.includes(f.id)} onClick={() => setPicked(picked.includes(f.id) ? picked.filter((x) => x !== f.id) : [...picked, f.id])} className={chipClass(picked.includes(f.id))}>
                  @{f.username}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No friends yet. <Link to="/pet/friends" className="font-semibold text-primary">Add one by their code</Link>, or start alone and invite them later.
            </p>
          )}
        </Field>
      )}
    </FormSheet>
  )
}

/* ---------- add to a plan ---------- */

function useExpenseCategories() {
  const { data } = useListCategories({ type: 'expense', limit: '100' })
  return useMemo(() => {
    const d = data?.data as unknown as { items?: unknown[] } | unknown[] | undefined
    const list = (Array.isArray(d) ? d : d?.items ?? []) as { _id?: string; id?: string; name: string }[]
    return list.map((c) => ({ id: String(c._id ?? c.id), name: String(c.name) }))
  }, [data])
}

/** Open lending rows this plan made in my own Debts, oldest first. */
function usePlanLending(planId: string) {
  const { data } = useListObligations({ direction: 'lending', limit: '100' })
  return useMemo(() => {
    const d = data?.data as { items?: Obligation[] } | undefined
    return (d?.items ?? [])
      .filter((o) => (o.tags ?? []).includes(planTag(planId)) && o.remainingBalance > 0 && o.status !== 'settled' && o.status !== 'archived')
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
  }, [data, planId])
}

export interface EntryStart {
  kind: EntryKind
  paidBy?: string
  paidTo?: string
  amount?: number
}

function EntrySheet({ detail, start, onClose }: { detail: PlanDetail; start: EntryStart | null; onClose: () => void }) {
  const money = useMoney()
  const add = useAddEntry()
  const createTx = useCreateTransaction()
  const createLending = useCreateObligation()
  const recordPayment = useRecordObligationPayment()
  const categories = useExpenseCategories()
  const lending = usePlanLending(detail.plan.id)
  const joined = detail.members.filter((m) => m.status === 'joined')
  const me = detail.me
  const nameOf = (id: string) => (id === me ? 'You' : `@${detail.members.find((m) => m.id === id)?.username ?? 'someone'}`)

  const [kind, setKind] = useState<EntryKind>('expense')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [lineId, setLineId] = useState<string | null>(null)
  const [paidBy, setPaidBy] = useState(me)
  const [paidTo, setPaidTo] = useState('')
  const [forWho, setForWho] = useState<string[]>([])
  const [custom, setCustom] = useState(false)
  const [customShares, setCustomShares] = useState<Record<string, string>>({})
  const [log, setLog] = useState(false)
  const [walletId, setWalletId] = useState('')
  const [toWalletId, setToWalletId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!start) return
    setKind(start.kind)
    setTitle('')
    setAmount(start.amount ? String(start.amount) : '')
    setDate(today())
    setLineId(null)
    setPaidBy(start.paidBy ?? me)
    setPaidTo(start.paidTo ?? joined.find((m) => m.id !== (start.paidBy ?? me))?.id ?? '')
    setForWho(joined.map((m) => m.id))
    setCustom(false)
    setCustomShares({})
    setLog(false)
    setWalletId('')
    setToWalletId('')
    setCategoryId('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start])

  const amountNum = Number(amount) || 0
  const shares = useMemo(
    () => (custom ? Object.fromEntries(forWho.map((id) => [id, Number(customShares[id]) || 0])) : splitEqually(amountNum, forWho)),
    [custom, forWho, customShares, amountNum]
  )
  const myShare = shares[me] ?? 0
  const costPlan = walletPlanForCost(paidBy === me, amountNum, myShare)
  const iPay = kind === 'settle' && paidBy === me
  const iGet = kind === 'settle' && paidTo === me
  const lendingLeft = lending.reduce((s, o) => s + o.remainingBalance, 0)
  const canLog = kind === 'save' || (kind === 'expense' && paidBy === me) || iPay || (iGet && lendingLeft > 0)

  if (!start) return null

  const logInWallet = async (entryTitle: string) => {
    const label = `${entryTitle} (${detail.plan.name})`
    if (kind === 'save') {
      await createTx.mutateAsync({ type: 'transfer', walletId, toWalletId, amount: amountNum, description: `Saved for ${detail.plan.name}`, date })
    } else if (kind === 'expense') {
      if (costPlan.expense > 0) await createTx.mutateAsync({ type: 'expense', walletId, categoryId: categoryId || undefined, amount: costPlan.expense, description: `${label}, your share`, date })
      if (costPlan.lent > 0) {
        const others = Object.keys(shares).filter((id) => id !== me && shares[id] > 0)
        await createLending.mutateAsync({
          direction: 'lending',
          name: label,
          counterparty: others.map(nameOf).join(', ').slice(0, 80) || 'Friends',
          principalAmount: costPlan.lent,
          startDate: new Date(date).toISOString(),
          walletId,
          tags: [planTag(detail.plan.id)],
          notes: 'Friends\u2019 part of a shared cost. It comes back when they settle up in Plans with friends.',
        })
      }
    } else if (iPay) {
      await createTx.mutateAsync({ type: 'expense', walletId, categoryId: categoryId || undefined, amount: amountNum, description: `Paid ${nameOf(paidTo)} back (${detail.plan.name})`, date })
    } else if (iGet) {
      // Paid back: repay this plan's lending rows, oldest first, so it isn't counted as income.
      let left = amountNum
      for (const o of lending) {
        if (left <= 0) break
        const part = Math.min(left, o.remainingBalance)
        await recordPayment.mutateAsync({ id: o.id, amount: part, walletId, date: new Date(date).toISOString(), idempotencyKey: `${o.id}:${Date.now()}` })
        left = Math.round((left - part) * 100) / 100
      }
      if (left > 0) toast(`${money(left)} was more than the plan's lending in Debts, so only ${money(amountNum - left)} was added to your wallet.`)
    }
  }

  const submit = async () => {
    if (amountNum <= 0) return void toast.error('Enter an amount')
    if (kind === 'expense' && !title.trim()) return void toast.error('Say what it was for')
    if (kind === 'expense' && !sharesOk(amountNum, shares)) return void toast.error(custom ? `The shares add up to ${money(sharesTotal(shares))}, not ${money(amountNum)}` : 'Pick who it was for')
    if (kind === 'settle' && (!paidTo || paidTo === paidBy)) return void toast.error('Pick who got the money')
    if (log && canLog) {
      if (!walletId) return void toast.error('Pick a wallet')
      if (kind === 'save' && (!toWalletId || toWalletId === walletId)) return void toast.error('Pick the savings wallet it goes into')
    }
    setBusy(true)
    const entryTitle = title.trim() || (kind === 'save' ? 'Savings' : kind === 'settle' ? 'Settle up' : 'Cost')
    try {
      await add.mutateAsync({ planId: detail.plan.id, kind, amount: amountNum, title: title.trim(), paidBy, paidTo: kind === 'settle' ? paidTo : null, shares: kind === 'expense' ? shares : undefined, lineId, date })
    } catch (e) {
      setBusy(false)
      return void toast.error((e as Error)?.message && !/fetch|network/i.test((e as Error).message) ? (e as Error).message : 'Could not add it. Check your connection.')
    }
    try {
      if (log && canLog) await logInWallet(entryTitle)
      toast.success(kind === 'save' ? 'Savings added' : kind === 'settle' ? 'Marked as paid' : 'Cost added')
    } catch {
      toast.error('Added to the plan, but it could not be logged in your wallet. Add it there yourself.')
    }
    setBusy(false)
    onClose()
  }

  const title_ = kind === 'save' ? 'Add savings' : kind === 'settle' ? 'Settle up' : 'Add a cost'
  return (
    <FormSheet open onClose={onClose} title={title_} description="Add to the plan. Friends in the plan see it." submitLabel={title_} onSubmit={submit} busy={busy}>
      {kind === 'settle' ? (
        <>
          <Field label="Who paid">
            <div className={scrollRowClass} role="group" aria-label="Who paid">
              {joined.map((m) => (
                <button key={m.id} type="button" aria-pressed={paidBy === m.id} onClick={() => (setPaidBy(m.id), m.id !== me && setPaidTo(me), m.id === me && paidTo === me && setPaidTo(''))} className={chipClass(paidBy === m.id)}>
                  {nameOf(m.id)}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Who got it">
            <div className={scrollRowClass} role="group" aria-label="Who got it">
              {joined
                .filter((m) => m.id !== paidBy && (paidBy === me || m.id === me))
                .map((m) => (
                  <button key={m.id} type="button" aria-pressed={paidTo === m.id} onClick={() => setPaidTo(m.id)} className={chipClass(paidTo === m.id)}>
                    {nameOf(m.id)}
                  </button>
                ))}
            </div>
          </Field>
        </>
      ) : kind === 'expense' ? (
        <Field label="What for">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Hotel deposit" aria-label="What for" className={fieldClass} />
        </Field>
      ) : null}
      <Field label="Amount">
        <MoneyField value={amount} onChange={setAmount} ariaLabel="Amount" />
      </Field>
      {kind === 'expense' && (
        <>
          {detail.lines.length > 0 && (
            <Field label="Budget line (optional)">
              <div className={scrollRowClass} role="group" aria-label="Budget line">
                {detail.lines.map((l) => (
                  <button key={l.id} type="button" aria-pressed={lineId === l.id} onClick={() => setLineId(lineId === l.id ? null : l.id)} className={chipClass(lineId === l.id)}>
                    {l.name}
                  </button>
                ))}
              </div>
            </Field>
          )}
          <Field label="Paid by">
            <div className={scrollRowClass} role="group" aria-label="Paid by">
              {joined.map((m) => (
                <button key={m.id} type="button" aria-pressed={paidBy === m.id} onClick={() => setPaidBy(m.id)} className={chipClass(paidBy === m.id)}>
                  {nameOf(m.id)}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Split between">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Split between">
              {joined.map((m) => (
                <button key={m.id} type="button" aria-pressed={forWho.includes(m.id)} onClick={() => setForWho(forWho.includes(m.id) ? forWho.filter((x) => x !== m.id) : [...forWho, m.id])} className={chipClass(forWho.includes(m.id))}>
                  {nameOf(m.id)}
                </button>
              ))}
            </div>
            <label className="mt-3 flex items-center justify-between gap-3 text-sm text-foreground">
              Different amounts
              <Switch checked={custom} onCheckedChange={setCustom} aria-label="Different amounts" />
            </label>
            {custom ? (
              <div className="mt-2 space-y-2">
                {forWho.map((id) => (
                  <label key={id} className="flex items-center gap-3 text-sm text-foreground">
                    <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
                    <input
                      value={customShares[id] ?? ''}
                      inputMode="decimal"
                      onChange={(e) => setCustomShares({ ...customShares, [id]: e.target.value.replace(/[^0-9.]/g, '') })}
                      placeholder="0"
                      aria-label={`${nameOf(id)} share`}
                      className={cn(fieldClass, 'w-32 tabular-nums')}
                    />
                  </label>
                ))}
                <p className={cn('text-xs', sharesOk(amountNum, shares) ? 'text-muted-foreground' : 'text-destructive')}>
                  {money(sharesTotal(shares))} of {money(amountNum)}
                </p>
              </div>
            ) : (
              forWho.length > 0 && amountNum > 0 && <p className="mt-2 text-xs text-muted-foreground">{money(shares[forWho[0]] ?? 0)} each</p>
            )}
          </Field>
        </>
      )}
      {kind === 'save' && (
        <Field label="Note (optional)">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Payday" aria-label="Note" className={fieldClass} />
        </Field>
      )}
      <Field label="Date">
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} aria-label="Date" className={fieldClass} />
      </Field>

      {canLog && (
        <div className="rounded-2xl border border-border p-4">
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-foreground">
            {kind === 'save' ? 'Move it to a savings wallet' : iGet ? 'Add it to my wallet' : 'Take it out of my wallet'}
            <Switch checked={log} onCheckedChange={setLog} aria-label="Log it in my wallet" />
          </label>
          <p className="mt-1 text-xs text-muted-foreground">
            {kind === 'save'
              ? 'Logs a transfer in your own wallets. Leave it off if the money is already in savings.'
              : kind === 'expense'
                ? costPlan.lent > 0
                  ? `Your share, ${money(costPlan.expense)}, counts as your spending. The other ${money(costPlan.lent)} goes in Debts as money friends owe you, so it isn't counted as spending.`
                  : 'Logs your share as your own spending.'
                : iPay
                  ? 'Logs it as your own spending: this is your share of what someone paid for you.'
                  : `Records it as friends paying back the ${money(lendingLeft)} in Debts, so it isn't counted as income.`}
          </p>
          {log && (
            <div className="mt-4 space-y-4">
              <Field label={kind === 'save' ? 'From' : iGet ? 'Into' : 'From'}>
                <WalletPicker value={walletId} onChange={setWalletId} payFrom={kind !== 'save' && !iGet} />
              </Field>
              {kind === 'save' && (
                <Field label="Savings wallet">
                  <WalletPicker value={toWalletId} onChange={setToWalletId} />
                </Field>
              )}
              {(kind === 'expense' || iPay) && categories.length > 0 && (
                <Field label="Category (optional)">
                  <div className={scrollRowClass} role="group" aria-label="Category">
                    {categories.map((c) => (
                      <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(categoryId === c.id ? '' : c.id)} className={chipClass(categoryId === c.id)}>
                        {c.name}
                      </button>
                    ))}
                  </div>
                </Field>
              )}
            </div>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Fico doesn&rsquo;t send money. Pay each other the usual way, then add it here.</p>
    </FormSheet>
  )
}

/* ---------- one plan ---------- */

function MemberRow({ m, detail, money, onRemoveInvite }: { m: PlanMember; detail: PlanDetail; money: (n: number) => string; onRemoveInvite: () => void }) {
  const isMe = m.id === detail.me
  return (
    <li className={cn('flex items-center gap-3 p-3 sm:p-4', isMe && 'bg-primary/5')}>
      <PixelPet piece={m.look} wear={m.wearing} spin={false} label={m.petName || 'Fico'} className="h-14 w-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-base font-bold text-foreground">{isMe ? 'You' : `@${m.username}`}</p>
        <p className="truncate text-sm text-muted-foreground">
          {m.status === 'invited' ? 'Invited, not joined yet' : `${m.petName || 'Fico'} · Lv ${m.level}`}
        </p>
      </div>
      {m.status === 'invited' ? (
        <button type="button" onClick={onRemoveInvite} className="hit shrink-0 text-xs font-semibold text-muted-foreground hover:text-destructive">
          Cancel invite
        </button>
      ) : detail.plan.kind === 'save' ? (
        <span className="shrink-0 text-sm tabular-nums text-foreground">{money(m.saved)}</span>
      ) : Math.abs(m.balance) < 0.005 ? (
        <span className="shrink-0 text-sm text-muted-foreground">Settled</span>
      ) : (
        <span className={cn('shrink-0 text-right text-sm tabular-nums', m.balance > 0 ? 'text-success' : 'text-destructive')}>
          {m.balance > 0 ? 'Gets back' : 'Owes'}
          <span className="block">{money(Math.abs(m.balance))}</span>
        </span>
      )}
    </li>
  )
}

function EntryRow({ e, detail, money, onOpen }: { e: PlanEntry; detail: PlanDetail; money: (n: number) => string; onOpen: () => void }) {
  const who = (id: string | null) => (id === detail.me ? 'You' : `@${detail.members.find((m) => m.id === id)?.username ?? 'someone who left'}`)
  const line = detail.lines.find((l) => l.id === e.lineId)
  const mine = e.shares[detail.me]
  const text =
    e.kind === 'save' ? `${who(e.paidBy)} saved` : e.kind === 'settle' ? `${who(e.paidBy)} paid ${who(e.paidTo).replace(/^You$/, 'you')} back` : `${who(e.paidBy)} paid`
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:p-4">
        <span className="game-slot size-10 shrink-0" aria-hidden="true">
          {e.kind === 'save' ? <PiggyBank className="h-5 w-5" /> : e.kind === 'settle' ? <ArrowRight className="h-5 w-5" /> : <Receipt className="h-5 w-5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">{e.title || (e.kind === 'save' ? 'Savings' : e.kind === 'settle' ? 'Settle up' : 'Cost')}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {text} · {format(parseISO(e.date), 'MMM d')}
            {line ? ` · ${line.name}` : ''}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums text-foreground">
          {money(e.amount)}
          {e.kind === 'expense' && mine !== undefined && <span className="block text-xs text-muted-foreground">yours {money(mine)}</span>}
        </span>
      </button>
    </li>
  )
}

function InviteSheet({ detail, open, onClose }: { detail: PlanDetail; open: boolean; onClose: () => void }) {
  const { data: friends } = useFriends()
  const invite = useInviteToPlan()
  const [picked, setPicked] = useState<string[]>([])
  useEffect(() => setPicked([]), [open])
  const inPlan = new Set(detail.members.map((m) => m.username))
  const choices = (friends ?? []).filter((f) => f.kind === 'friend' && !inPlan.has(f.username))
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Invite friends"
      description="Pick friends to invite to this plan."
      submitLabel={picked.length > 1 ? `Invite ${picked.length} friends` : 'Invite'}
      submitDisabled={!picked.length}
      busy={invite.isPending}
      onSubmit={() =>
        invite.mutate(
          { id: detail.plan.id, friends: picked },
          { onSuccess: () => (toast.success('Invite sent'), onClose()), onError: () => toast.error('Could not invite. A plan holds up to 20 people.') }
        )
      }
    >
      {choices.length ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Friends to invite">
          {choices.map((f) => (
            <button key={f.id} type="button" aria-pressed={picked.includes(f.id)} onClick={() => setPicked(picked.includes(f.id) ? picked.filter((x) => x !== f.id) : [...picked, f.id])} className={chipClass(picked.includes(f.id))}>
              @{f.username}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          All your friends are in this plan already. <Link to="/pet/friends" className="font-semibold text-primary">Add more friends</Link>.
        </p>
      )}
      <p className="text-sm text-muted-foreground">They see only this plan: what&rsquo;s saved or spent in it and who paid. Never your wallets or other spending.</p>
    </FormSheet>
  )
}

const PLAN_TABS = ['entries', 'people', 'settle', 'budget'] as const

function PlanView({ id }: { id: string }) {
  const history = useHistory()
  const { data: detail, isLoading } = usePlan(id)
  const { data: unread } = usePlanUnread()
  const money = useMoney()
  const update = useUpdatePlan()
  const leave = useLeavePlan()
  const del = useDeleteEntry()
  const [entry, setEntry] = useState<EntryStart | null>(null)
  const [editing, setEditing] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [settings, setSettings] = useState(false)
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null)
  const [openEntry, setOpenEntry] = useState<PlanEntry | null>(null)
  const [pickedTab, setTab] = useSubTab(PLAN_TABS)
  const shownEntry = useRef<PlanEntry | null>(null)
  if (openEntry) shownEntry.current = openEntry

  if (isLoading) return <Skeleton className="h-96 rounded-3xl" />
  if (!detail) {
    return (
      <section className={card}>
        <EmptyState pose="advisor" title="This plan isn't here" description="You may have left it, or it was deleted. Check your connection if you think it should be here." />
        <Link to="/together" className="mt-4 block text-center text-sm font-semibold text-primary">
          See your plans
        </Link>
      </section>
    )
  }
  const { plan } = detail
  const m = (n: number) => money(n, plan.currency)
  const saved = detail.entries.filter((e) => e.kind === 'save').reduce((s, e) => s + e.amount, 0)
  const spent = detail.entries.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amount, 0)
  const prog = planProgress(plan.kind, plan.target, saved, spent)
  const transfers = plan.kind === 'event' ? planTransfers(detail) : []
  const unreadHere = unread?.[plan.id] ?? 0
  const myTransfer = transfers.find((t) => t.from === detail.me || t.to === detail.me)
  const myBalance = detail.members.find((x) => x.id === detail.me)?.balance ?? 0
  const who = (x: string) => (x === detail.me ? 'You' : `@${detail.members.find((y) => y.id === x)?.username ?? ''}`)
  const spentOn = (lineId: string) => detail.entries.filter((e) => e.kind === 'expense' && e.lineId === lineId).reduce((s, e) => s + e.amount, 0)
  const isCreator = plan.createdBy === detail.me
  const x = shownEntry.current
  const hasBudget = plan.kind === 'event' && detail.lines.length > 0
  const tab = (pickedTab === 'settle' && !transfers.length) || (pickedTab === 'budget' && !hasBudget) ? 'entries' : pickedTab

  return (
    <>
      <Link to="/together" className="-mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All plans
      </Link>

      <section className={card}>
        <Plate title={KIND_NAME[plan.kind]} icon={plan.kind === 'save' ? 'nest' : 'calendar'}>
          {plan.emoji && <PixelEmoji emoji={plan.emoji} className="size-6 shrink-0" />}
          <button type="button" onClick={() => setSettings(true)} aria-label="Plan settings" className="flex size-11 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-white">
            <Settings className="h-5 w-5" />
          </button>
        </Plate>
        {(plan.eventDate || plan.status === 'done') && (
          <p className="text-sm text-muted-foreground">
            {plan.eventDate ? `${plan.kind === 'save' ? 'Save by ' : ''}${niceDate(plan.eventDate)}` : ''}
            {plan.status === 'done' ? `${plan.eventDate ? ' · ' : ''}Done` : ''}
          </p>
        )}
        {prog.target && <BlockBar pct={prog.pct} color={prog.over ? 'var(--destructive)' : plan.kind === 'save' ? 'var(--exp)' : 'var(--gold)'} className="mt-3 h-4" />}
        <div className={cn('mt-3 grid grid-cols-2 gap-2', plan.kind === 'event' && prog.target ? 'sm:grid-cols-4' : 'sm:grid-cols-3')}>
          <StatBox label={plan.kind === 'save' ? 'Saved' : 'Spent'}>{m(prog.done)}</StatBox>
          {prog.target ? <StatBox label={plan.kind === 'save' ? 'Target' : 'Budget'}>{m(prog.target)}</StatBox> : null}
          {prog.target ? (
            <StatBox label={prog.over ? 'Over budget' : 'Left'} tone={prog.over ? 'text-destructive' : undefined}>
              {m(prog.over ? prog.done - prog.target : (prog.left ?? 0))}
            </StatBox>
          ) : null}
          {plan.kind === 'event' && (
            <StatBox label="You" tone={myBalance > 0.005 ? 'text-success' : myBalance < -0.005 ? 'text-destructive' : undefined}>
              {Math.abs(myBalance) < 0.005 ? 'Settled' : myBalance > 0 ? `+${m(myBalance)}` : `−${m(-myBalance)}`}
            </StatBox>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {plan.kind === 'save' ? (
            <button type="button" onClick={() => setEntry({ kind: 'save' })} className={cn(button, 'col-span-2 h-12 bg-primary text-primary-foreground')}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add savings
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setEntry({ kind: 'expense' })} className={cn(button, 'h-12 bg-primary text-primary-foreground')}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add a cost
              </button>
              <button type="button" onClick={() => setEntry(myTransfer ? { kind: 'settle', paidBy: myTransfer.from, paidTo: myTransfer.to, amount: myTransfer.amount } : { kind: 'settle' })} className={cn(button, 'h-12 border-2 border-(--ink) bg-card text-foreground')}>
                <Check className="h-4 w-4" aria-hidden="true" /> Settle up
              </button>
            </>
          )}
        </div>
        <button type="button" onClick={() => history.push(`/together?plan=${plan.id}&chat=1`)} className={cn(button, 'mt-2 h-12 w-full border-2 border-(--ink) bg-gold/20 text-foreground')}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Group chat
          <UnreadBadge n={unreadHere} />
        </button>
      </section>

      <SubTabs
        label="Plan"
        tabs={[
          { value: 'entries', label: plan.kind === 'save' ? 'Savings' : 'Costs', badge: detail.entries.length || undefined },
          { value: 'people', label: 'People', badge: detail.members.length },
          ...(transfers.length ? [{ value: 'settle' as const, label: 'Settle up', badge: transfers.length }] : []),
          ...(hasBudget ? [{ value: 'budget' as const, label: 'Budget' }] : []),
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'settle' && (
        <TabPanel value="settle" className={card}>
          <Plate title="To settle up" icon="swap" />
          <ul className="space-y-2">
            {transfers.map((t) => {
              const mine = t.from === detail.me || t.to === detail.me
              return (
                <li key={`${t.from}-${t.to}`} className="flex items-center gap-3">
                  <p className="min-w-0 flex-1 text-sm text-foreground">
                    <strong>{who(t.from)}</strong> {t.from === detail.me ? 'pay' : 'pays'} <strong>{who(t.to).replace(/^You$/, 'you')}</strong>
                    <span className="block tabular-nums">{m(t.amount)}</span>
                  </p>
                  {mine && (
                    <button type="button" onClick={() => setEntry({ kind: 'settle', paidBy: t.from, paidTo: t.to, amount: t.amount })} className={cn(button, 'h-9 shrink-0 bg-primary text-primary-foreground')}>
                      Mark paid
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">The fewest payments that settle everyone. Pay the usual way, then mark it paid.</p>
        </TabPanel>
      )}

      {tab === 'budget' && (
        <TabPanel value="budget" className={card}>
          <Plate title="Budget" icon="sack" />
          <dl className="space-y-3">
            {detail.lines.map((l) => {
              const s = spentOn(l.id)
              return (
                <div key={l.id}>
                  <StatLine label={l.name}>
                    {m(s)} / {m(l.amount)}
                  </StatLine>
                  <BlockBar pct={Math.min(100, (s / l.amount) * 100)} color={s > l.amount ? 'var(--destructive)' : 'var(--gold)'} className="mt-1.5" />
                </div>
              )
            })}
          </dl>
        </TabPanel>
      )}

      {tab === 'people' && (
      <TabPanel value="people" className={cn(card, 'p-0 sm:p-0')}>
        <div className="p-4 pb-0 sm:p-5 sm:pb-0">
          <Plate title="People" icon="gift">
            <button type="button" onClick={() => setInviting(true)} className="flex min-h-11 shrink-0 items-center gap-1.5 pl-3 text-sm focus-visible:outline-2 focus-visible:outline-white">
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Invite
            </button>
          </Plate>
        </div>
        <ul className="-mt-4 divide-y divide-border">
          {detail.members.map((x) => (
            <MemberRow key={x.id} m={x} detail={detail} money={m} onRemoveInvite={() => leave.mutate({ id: plan.id, who: x.id })} />
          ))}
        </ul>
      </TabPanel>
      )}

      {tab === 'entries' && (
      <TabPanel value="entries" className={cn(card, 'p-0 sm:p-0')}>
        <div className="p-4 pb-0 sm:p-5 sm:pb-0">
          <Plate title={plan.kind === 'save' ? 'Savings' : 'Costs and payments'} icon="scroll" />
        </div>
        {detail.entries.length ? (
          <ul className="-mt-4 divide-y divide-border">
            {detail.entries.map((e) => (
              <EntryRow key={e.id} e={e} detail={detail} money={m} onOpen={() => setOpenEntry(e)} />
            ))}
          </ul>
        ) : (
          <p className="-mt-1 px-4 pb-5 text-sm text-muted-foreground sm:px-5">
            {plan.kind === 'save' ? 'Nothing saved yet. Add what you put aside, and friends add theirs.' : 'No costs yet. Add one when someone pays for something.'}
          </p>
        )}
      </TabPanel>
      )}
      <p className="px-1 text-sm text-muted-foreground">
        <Users className="mr-1 inline h-4 w-4" aria-hidden="true" />
        People in this plan see only what&rsquo;s added here. Never your wallets or other spending.
      </p>

      {entry && <EntrySheet detail={detail} start={entry} onClose={() => setEntry(null)} />}
      <PlanSheet open={editing} kind={plan.kind} plan={detail} onClose={() => setEditing(false)} />
      <InviteSheet detail={detail} open={inviting} onClose={() => setInviting(false)} />

      <ConfirmSheet
        open={!!openEntry}
        onOpenChange={(o) => !o && setOpenEntry(null)}
        variant={x?.createdBy === detail.me ? 'destructive' : undefined}
        title={x ? `${x.title || (x.kind === 'save' ? 'Savings' : x.kind === 'settle' ? 'Settle up' : 'Cost')}: ${m(x.amount)}` : ''}
        description={
          x
            ? [
                x.kind === 'expense' ? `${who(x.paidBy)} paid. ` + Object.entries(x.shares).map(([k, v]) => `${who(k)} ${m(v)}`).join(', ') + '.' : '',
                `Added by ${who(x.createdBy).replace(/^You$/, 'you')} on ${niceDate(x.date)}.`,
                x.createdBy === detail.me ? 'Deleting it here doesn\u2019t change anything you logged in your own wallets.' : 'Only the person who added it can delete it.',
              ]
                .filter(Boolean)
                .join(' ')
            : ''
        }
        confirmLabel={x?.createdBy === detail.me ? (
          <>
            <Trash2 className="mr-1 inline h-4 w-4" aria-hidden="true" />
            Delete
          </>
        ) : 'OK'}
        isConfirming={del.isPending}
        confirmingLabel="Deleting…"
        onConfirm={() => {
          if (!x || x.createdBy !== detail.me) return setOpenEntry(null)
          del.mutate({ planId: plan.id, id: x.id }, { onSuccess: () => setOpenEntry(null), onError: () => toast.error('Could not delete. Check your connection.') })
        }}
      />

      <FormSheet open={settings} onClose={() => setSettings(false)} title="Plan settings" description="Edit, finish, leave or delete this plan." submitLabel="Done" onSubmit={() => setSettings(false)}>
        <div className="space-y-2">
          <button type="button" onClick={() => (setSettings(false), setEditing(true))} className={cn(button, 'w-full border border-border bg-secondary text-foreground')}>
            Edit name, {plan.kind === 'save' ? 'target' : 'budget'} and date
          </button>
          <button
            type="button"
            onClick={() =>
              update.mutate(
                { id: plan.id, name: plan.name, emoji: plan.emoji, target: plan.target, eventDate: plan.eventDate, status: plan.status === 'done' ? 'active' : 'done' },
                { onSuccess: () => (toast.success(plan.status === 'done' ? 'Plan is active again' : 'Plan marked as done'), setSettings(false)) }
              )
            }
            className={cn(button, 'w-full border border-border bg-secondary text-foreground')}
          >
            {plan.status === 'done' ? 'Make it active again' : 'Mark as done'}
          </button>
          <button type="button" onClick={() => (setSettings(false), setConfirm('leave'))} className={cn(button, 'w-full text-muted-foreground hover:text-destructive')}>
            Leave this plan
          </button>
          {isCreator && (
            <button type="button" onClick={() => (setSettings(false), setConfirm('delete'))} className={cn(button, 'w-full text-muted-foreground hover:text-destructive')}>
              Delete this plan for everyone
            </button>
          )}
        </div>
      </FormSheet>

      <ConfirmSheet
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        variant="destructive"
        title={confirm === 'delete' ? `Delete ${plan.name}?` : `Leave ${plan.name}?`}
        description={
          confirm === 'delete'
            ? 'It goes for everyone in it. You can only delete it once everyone is settled up. Anything logged in your own wallets stays.'
            : 'You can leave once you\u2019re settled up. What you added stays in the plan for the others.'
        }
        confirmLabel={confirm === 'delete' ? 'Delete' : 'Leave'}
        isConfirming={leave.isPending}
        confirmingLabel="Working…"
        onConfirm={() =>
          leave.mutate(
            { id: plan.id, wholePlan: confirm === 'delete' },
            {
              onSuccess: (r) => {
                setConfirm(null)
                if (r === 'not_settled') return void toast.error(confirm === 'delete' ? 'Settle everyone up first.' : 'Settle up first, so no one is left owed.')
                toast.success(r === 'deleted' ? 'Plan deleted' : 'You left the plan')
                history.replace('/together')
              },
              onError: () => toast.error('Could not do that. Check your connection.'),
            }
          )
        }
      />
    </>
  )
}

function ChatLoader({ id, onBack }: { id: string; onBack: () => void }) {
  const { data: detail, isLoading } = usePlan(id)
  if (detail) return <PlanChat detail={detail} onBack={onBack} />
  return (
    <div className="safe-top grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
      {isLoading ? (
        'Loading\u2026'
      ) : (
        <p>
          This plan isn&rsquo;t here. You may have left it.{' '}
          <Link to="/together" className="font-semibold text-primary">
            See your plans
          </Link>
        </p>
      )}
    </div>
  )
}

export default function TogetherPage() {
  const location = useLocation()
  const history = useHistory()
  const params = new URLSearchParams(location.search)
  const id = params.get('plan')
  const chat = !!id && params.get('chat') === '1'
  const [newKind, setNewKind] = useState<PlanKind | null>(null)
  const { data: plans } = usePlans()
  if (chat) {
    return (
      <IonPage>
        <IonContent scrollY={false} className="bg-background text-foreground">
          <ChatLoader id={id!} onBack={() => history.replace(`/together?plan=${id}`)} />
        </IonContent>
      </IonPage>
    )
  }
  const title = id ? (plans?.find((p) => p.id === id)?.name ?? 'Plan') : 'Plans with friends'
  return (
    <Shell title={title}>
      {id ? (
        <PlanView id={id} />
      ) : (
        <>
          <p className="-mt-2 px-1 text-sm text-muted-foreground">Save up for something together, or plan an outing and split what it costs. Fico keeps count; you pay each other the usual way.</p>
          <PlanList onNew={setNewKind} />
          <p className="px-1 text-sm text-muted-foreground">Friends see only what&rsquo;s added to a plan you share. Never your wallets or other spending.</p>
        </>
      )}
      <PlanSheet open={!!newKind} kind={newKind ?? 'save'} plan={null} onClose={() => setNewKind(null)} onCreated={(pid) => history.push(`/together?plan=${pid}`)} />
    </Shell>
  )
}
