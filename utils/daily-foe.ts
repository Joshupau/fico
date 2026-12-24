// Monster of the day: one extra fight a day, standing in the town on the Map. It is one of the monsters
// or bosses already met, grown to the pet's own level and given a twist on the rules for the day, so it
// stays a real fight after every land is cleared. Pure rules, checked by scripts/test-daily-foe.mts.
//
// It only wakes up on a counted day (something logged, or "Nothing spent"), so faking nothing pays and a
// missed day costs nothing: tomorrow there is a new one. Its strength reads the level, never an amount.
// The first win of a day is kept as `daily:<day>` in pets.earned and pays XP_PER_DAILY on a counted day.

import { FIRST_MONSTERS as MONSTERS, type BattleRules, type Kind, type Monster } from './battle'
import { BOSSES } from './bosses'

export { XP_PER_DAILY } from './pet'
export const DAILY_ID = 'daily'

export interface Twist {
  id: string
  /** Its name for the day, as in "Foggy day". */
  name: string
  /** What it changes, in one line. */
  text: string
  rules?: BattleRules
  /** Its weak spot and the kind it resists trade places. */
  swap?: boolean
  /** Its HP is this much of the usual, to keep easy and hard twists about as fair. */
  hp?: number
}

export const TWISTS: Twist[] = [
  { id: 'hungry', name: 'Hungry day', text: 'Healing is halved, but it has less HP.', rules: { heal: 0.5 }, hp: 0.8 },
  { id: 'fog', name: 'Foggy day', text: 'Its next move is hidden, so you can\u2019t brace.', rules: { hidden: true } },
  { id: 'mixed', name: 'Mixed-up day', text: 'Its weak spot and what it resists have swapped.', swap: true },
  { id: 'glass', name: 'Glass day', text: 'Everyone hits 30% harder.', rules: { deal: 1.3, foeHit: 1.3 } },
  { id: 'thin', name: 'Thin cover', text: 'Blocks stop half as much, but it has less HP.', rules: { block: 0.5 }, hp: 0.92 },
  { id: 'hurry', name: 'Busy day', text: 'It runs off after 11 turns.', rules: { turns: 11 } },
  { id: 'save', name: 'Save day', text: 'Save cards hit 1.5 times harder, but it has more HP.', rules: { boost: 'save' }, hp: 1.15 },
  { id: 'plan', name: 'Plan day', text: 'Plan cards hit 1.5 times harder, but it has more HP.', rules: { boost: 'plan' }, hp: 1.15 },
  { id: 'calm', name: 'Calm day', text: 'Calm cards hit 1.5 times harder, but it has more HP.', rules: { boost: 'calm' }, hp: 1.15 },
]

/** Every look it can take: the monsters and the bosses. */
export const DAILY_LOOKS: Monster[] = [...MONSTERS, ...BOSSES]

/** Days since 2026-01-01, by the calendar date (the same for everyone on that date). */
const dayNumber = (day: string) => Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(2026, 0, 1)) / 86_400_000)
const mod = (n: number, m: number) => ((n % m) + m) % m

/**
 * Steps of 5 through the 12 looks and 4 through the 9 twists: never the same one two days in a row, every
 * one comes round, and the same pair only comes back after 36 days.
 */
export function dailyPick(day: string): { look: Monster; twist: Twist } {
  const n = dayNumber(day)
  return { look: DAILY_LOOKS[mod(n * 5, DAILY_LOOKS.length)], twist: TWISTS[mod(n * 4 + 3, TWISTS.length)] }
}

/**
 * HP and hits for a level, checked with a simulated player in scripts/test-daily-foe.mts: a real fight at
 * every level (most twists won two times in three to nine in ten), never a sure thing.
 */
const HP_BY_LEVEL = [84, 104, 125, 148, 175, 198, 214, 226, 240, 252, 262, 272]
export const dailyHp = (level: number) => HP_BY_LEVEL[Math.max(1, Math.min(level, HP_BY_LEVEL.length)) - 1]
export const dailyHit = (level: number): [number, number] => [Math.round(4 + level * 1.0), Math.round(7 + level * 1.15)]
export const DAILY_RAGE = 2

const other = (a: Kind, b: Kind): Kind => (['save', 'plan', 'calm'] as Kind[]).find((k) => k !== a && k !== b)!

export interface DailyFoe {
  day: string
  monster: Monster
  twist: Twist
}

/** Today's foe for a pet of this level. */
export function dailyFoe(day: string, level: number): DailyFoe {
  const { look, twist } = dailyPick(day)
  const weak = twist.swap ? look.tough : look.weak
  const tough = twist.swap ? look.weak : look.tough
  return {
    day,
    twist,
    monster: {
      id: DAILY_ID,
      sprite: look.id,
      name: `Elder ${look.name}`,
      about: look.about,
      hp: Math.round(dailyHp(level) * (twist.hp ?? 1)),
      hit: dailyHit(level),
      rage: DAILY_RAGE,
      weak: weak === tough ? other(weak, tough) : weak,
      tough,
      moves: look.moves,
      level,
    },
  }
}

export type DailyState = 'asleep' | 'awake' | 'done'
/** Asleep until something counts today; done once beaten today. */
export const dailyState = (dayCounted: boolean, beatenToday: boolean): DailyState => (beatenToday ? 'done' : dayCounted ? 'awake' : 'asleep')

/** What to add to `earned` after a win: the day's daily win and the day's battle win. Empty when both are kept. */
export function dailyRewards(earned: Record<string, string>, day: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!(`daily:${day}` in earned)) out[`daily:${day}`] = day
  if (!(`win:${day}` in earned)) out[`win:${day}`] = day
  return out
}

/** What it says on the Map. */
export function dailyTalk(foe: DailyFoe, state: DailyState): { title: string; line: string; action?: { label: string; href?: string; fight?: string; boss?: string } } {
  const title = 'Monster of the day'
  if (state === 'asleep') return { title, line: `${foe.monster.name} is asleep. Log something today to wake it. A new one comes every day.` }
  if (state === 'done') return { title, line: `${foe.monster.name} is beaten for today. A new monster comes tomorrow.`, action: { label: 'Fight again', href: '/pet/battle?daily=1' } }
  return { title, line: `${foe.monster.name}, ${foe.twist.name}: ${foe.twist.text}`, action: { label: 'Battle', href: '/pet/battle?daily=1' } }
}
