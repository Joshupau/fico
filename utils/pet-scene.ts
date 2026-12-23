// Gamified Fico: turns money data into what the pet and its themed objects show. Pure, so
// scripts/test-pet-scene.mts can check it. Every value here is also written as text beside the art:
// the picture is the fast read, the text the exact one.

import type { SafeToSpend } from './safe-to-spend'

export type Fan = 'open' | 'half' | 'folded'

/**
 * Home: the tail fan follows Safe to spend. Open while at least half of today's share is left,
 * half open while some is left, folded once today's share is used up or bills before payday are
 * more than the cash. Null when there is no answer yet (loading, or a backend without bills).
 */
export function fanFor(safe: Pick<SafeToSpend, 'perDay' | 'leftToday' | 'short'> | null): Fan | null {
  if (!safe) return null
  if (safe.short || safe.leftToday <= 0 || safe.perDay <= 0) return 'folded'
  return safe.leftToday / safe.perDay >= 0.5 ? 'open' : 'half'
}

/** A bar that drains: green over half, yellow over a fifth, red below, like an HP bar. */
export type HpTone = 'high' | 'mid' | 'low'
export function hpTone(pct: number): HpTone {
  return pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low'
}
export const hpPct = (left: number, total: number) => (total > 0 ? Math.max(0, Math.min(100, (left / total) * 100)) : 0)

export type Sky = 'day' | 'dusk' | 'night'
export const skyFor = (hour: number): Sky => (hour >= 19 || hour < 5 ? 'night' : hour >= 17 || hour < 7 ? 'dusk' : 'day')

/** Whole days from one yyyy-mm-dd to another. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000)

export interface HomeScene {
  fan: Fan | null
  /** Name of the first bill due before payday; the pet holds an envelope while there is one. */
  envelope: string | null
  /** Evening with nothing logged today: the pet turns toward the add button. */
  nudge: boolean
  sky: Sky
  /** Today's safe to spend as the pet's HP. Null while there is no answer. */
  hp: { pct: number; tone: HpTone; left: string; max: string } | null
  /** The next bill, standing across the field. Null when none is coming. */
  foe: { name: string; days: number; amount: string } | null
  /** The same facts as one sentence, for the text box and screen readers. */
  line: string | null
}

export function homeScene(input: {
  safe: SafeToSpend | null
  name: string
  loggedToday: boolean
  hour: number
  /** Local day, yyyy-mm-dd. */
  today: string
  money: (n: number) => string
}): HomeScene {
  const { safe, name, loggedToday, hour, today, money } = input
  const fan = fanFor(safe)
  const envelope = safe?.billsDue?.[0]?.name?.trim() || (safe?.billsDue?.length ? 'A bill' : null)
  const nudge = !loggedToday && hour >= 18
  let line: string | null = null
  if (safe && fan) {
    line =
      fan === 'open'
        ? `${money(Math.round(safe.leftToday))} of today's ${money(Math.round(safe.perDay))} is still free.`
        : fan === 'half'
          ? `Careful, only ${money(Math.round(Math.max(0, safe.leftToday)))} is left of today's share.`
          : safe.short
            ? `Bills before payday are more than your cash.`
            : `Today's share is used up. ${name} rests, and HP is back tomorrow.`
    if (envelope) line += ` ${name} is holding ${envelope === 'A bill' ? 'a bill' : envelope} for you, due before payday.`
  }
  if (nudge) line = `${line ? line + ' ' : ''}Nothing logged today yet.`
  // Whole pesos: the status box is narrow, and the exact figures are on the Safe to spend card.
  const whole = (s: string) => s.replace(/\.00$/, '')
  const left = safe ? Math.max(0, safe.short ? 0 : safe.leftToday) : 0
  const pct = safe ? hpPct(left, safe.perDay) : 0
  const hp = safe ? { pct, tone: hpTone(pct), left: whole(money(Math.round(left))), max: whole(money(Math.round(Math.max(0, safe.perDay)))) } : null
  const bill = safe?.billsDue?.[0] ?? safe?.nextBill ?? null
  const foe = bill ? { name: bill.name?.trim() || 'Bill', days: daysBetween(today, bill.dueDate), amount: money(bill.amount) } : null
  return { fan, envelope, nudge, line, sky: skyFor(hour), hp, foe }
}

/** Goals: how built the nest is, 0 (a few twigs) to 4 (finished bowl). A reached goal gets an egg and a feather. */
export type NestStage = 0 | 1 | 2 | 3 | 4
export function nestStage(pct: number): NestStage {
  const p = Math.max(0, Math.min(100, Number(pct) || 0))
  if (p >= 100) return 4
  if (p >= 66) return 3
  if (p >= 33) return 2
  if (p > 0) return 1
  return 0
}

/** Bills: what the envelope looks like. */
export type EnvelopeState = 'later' | 'soon' | 'late' | 'paid' | 'income' | 'received'
export function envelopeState(bill: { type?: string; settled: boolean; dueDays: number | null }): EnvelopeState {
  const income = bill.type === 'income'
  if (bill.settled) return income ? 'received' : 'paid'
  if (income) return 'income'
  if (bill.dueDays !== null && bill.dueDays < 0) return 'late'
  if (bill.dueDays !== null && bill.dueDays <= 3) return 'soon'
  return 'later'
}

/** Something standing on the road to payday. `at` is 0 (today) to 1 (payday). */
export interface RoadStop {
  at: number
  kind: 'bill' | 'plan'
  /** How many are due around here: close ones share a spot so they never overlap. */
  count: number
  late: boolean
}
/** Safe to spend: the days left as a road, with the bills and plans on the way. */
export function roadTo(safe: Pick<SafeToSpend, 'days' | 'billsDue' | 'plansDue'>, today: string, gap = 0.17): { days: number; stops: RoadStop[] } {
  const days = Math.max(1, Math.round(safe.days))
  const place = (date: string) => Math.max(0, Math.min(1, daysBetween(today, date) / days))
  const all: RoadStop[] = [
    ...safe.billsDue.map((b) => ({ at: place(b.dueDate), kind: 'bill' as const, count: 1, late: daysBetween(today, b.dueDate) < 0 })),
    ...safe.plansDue.map((p) => ({ at: place(p.date), kind: 'plan' as const, count: 1, late: false })),
  ].sort((a, b) => a.at - b.at)
  const stops: RoadStop[] = []
  for (const s of all) {
    const last = stops.at(-1)
    if (last && s.at - last.at < gap) {
      last.count += s.count
      last.late ||= s.late
      if (s.kind === 'bill') last.kind = 'bill'
    } else stops.push({ ...s })
  }
  return { days, stops }
}
