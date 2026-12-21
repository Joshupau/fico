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

export interface HomeScene {
  fan: Fan | null
  /** Name of the first bill due before payday; the pet holds an envelope while there is one. */
  envelope: string | null
  /** Evening with nothing logged today: the pet turns toward the add button. */
  nudge: boolean
  /** The same facts as one sentence, for the bubble and screen readers. */
  line: string | null
}

export function homeScene(input: {
  safe: SafeToSpend | null
  name: string
  loggedToday: boolean
  hour: number
  money: (n: number) => string
}): HomeScene {
  const { safe, name, loggedToday, hour, money } = input
  const fan = fanFor(safe)
  const envelope = safe?.billsDue?.[0]?.name?.trim() || (safe?.billsDue?.length ? 'A bill' : null)
  const nudge = !loggedToday && hour >= 18
  let line: string | null = null
  if (safe && fan) {
    line =
      fan === 'open'
        ? `Tail open: ${money(Math.round(safe.leftToday))} of today's ${money(Math.round(safe.perDay))} is still free.`
        : fan === 'half'
          ? `Tail half open: ${money(Math.round(Math.max(0, safe.leftToday)))} left of today's share.`
          : safe.short
            ? `Tail folded: bills before payday are more than your cash.`
            : `Tail folded: today's share is used up. Tomorrow it opens again.`
    if (envelope) line += ` ${name} is holding ${envelope === 'A bill' ? 'a bill' : envelope} for you, due before payday.`
  }
  if (nudge) line = `${line ? line + ' ' : ''}Nothing logged today yet.`
  return { fan, envelope, nudge, line }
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
