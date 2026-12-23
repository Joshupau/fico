// The weekly world boss: every Fico player fights one shared boss from Monday to Sunday (Manila time).
// Pure rules, checked by scripts/test-world-boss.mts; the server side is fico-api migration 0096.
//
// Fair like the rest of the game: nothing here reads an amount. Each day a player logs something gives
// one attack (a 5-turn round). The server keeps every attack within raidCap at the player's level, and
// within 60% of one player's share, and the boss gets one share more for every player who joins, so it
// falls when its players keep logging through the week. Players see each other's pet card only, never a
// username, because strangers share this boss.
//
// Everyone who hit it at least once that week gets the reward on Sunday: XP for the week, plus the boss's
// keepsake and the Starlight pet color when it fell. The server says which weeks are ready; the app keeps
// them in the pet's `earned` map as `world:<week>` and `worldwin:<week>` (week = its Monday).

import { addDays, format, parseISO } from 'date-fns'
import type { Monster } from './battle'
import { RAID_ROUND_SHARE, raidCap } from './bosses'
import { XP_PER_WORLD_WEEK, XP_PER_WORLD_WIN } from './pet'

export interface WorldBoss extends Monster {
  /** Its keepsake (utils/loot.ts), for everyone who helped in a week it fell. */
  keepsake: string
  /** What it says once beaten. */
  friendLine: string
}

/** They take turns, one a week, starting with the titan on Monday 2026-12-21. */
export const WORLD_BOSSES: WorldBoss[] = [
  {
    id: 'titan',
    name: 'Price-Creep Titan',
    about: 'Everything costs a little more each week.',
    hp: 350,
    hit: [12, 17],
    rage: 4,
    weak: 'plan',
    tough: 'calm',
    moves: ['nudges every price up a little', 'shrinks the bag, keeps the price'],
    level: 6,
    keepsake: 'gear',
    friendLine: 'You noticed every little rise. I can\u2019t sneak past a list.',
  },
  {
    id: 'hydra',
    name: 'Sale Hydra',
    about: 'Cut one sale and two more grow back.',
    hp: 350,
    hit: [11, 16],
    rage: 5,
    weak: 'calm',
    tough: 'save',
    moves: ['grows a "today only" head', 'hisses "last chance!"'],
    level: 6,
    keepsake: 'hydra-tooth',
    friendLine: 'Every sale comes back. Waiting a day beats all my heads.',
  },
  {
    id: 'minkraken',
    name: 'Minimum Kraken',
    about: 'Many arms, each one a minimum payment.',
    hp: 350,
    hit: [12, 18],
    rage: 4,
    weak: 'save',
    tough: 'plan',
    moves: ['wraps an arm around payday', 'pulls you under with "just pay the minimum"'],
    level: 6,
    keepsake: 'ink',
    friendLine: 'Pay more than the least and my arms let go.',
  },
]
export const worldBossById = (id: string) => WORLD_BOSSES.find((b) => b.id === id)

/** Monday 2026-12-21, the first world boss week. */
export const FIRST_WEEK = '2026-12-21'
/** HP each player brings when they first join a week. Same as world_boss_share() in migration 0096. */
export const WORLD_HP_PER_PLAYER = 350
/** Days in a world boss week, Monday to Sunday. The reward is ready from the last one. */
export const WORLD_DAYS = 7
/** The pet color everyone who helped gets the first time a world boss falls with them. */
export const WORLD_COLOR = 'starlight'

/** The Monday of the week a day (yyyy-MM-dd) is in. */
export function weekOf(day: string): string {
  const d = parseISO(day)
  return format(addDays(d, -((d.getDay() + 6) % 7)), 'yyyy-MM-dd')
}
/** Whole weeks from the first week, so the bosses take turns. Same as world_boss_of() in SQL. */
export function worldBossOf(week: string): WorldBoss {
  const n = Math.round((parseISO(week).getTime() - parseISO(FIRST_WEEK).getTime()) / (7 * 86_400_000))
  return WORLD_BOSSES[((n % WORLD_BOSSES.length) + WORLD_BOSSES.length) % WORLD_BOSSES.length]
}
/** The Sunday the week's reward is ready. */
export const rewardDay = (week: string) => format(addDays(parseISO(week), WORLD_DAYS - 1), 'yyyy-MM-dd')

/** What the server counts for an attack that claims `damage`: within the level cap and the share. */
export const worldCounted = (level: number, damage: number, hpLeft: number) =>
  Math.max(0, Math.min(Math.round(damage), raidCap(level), Math.floor(WORLD_HP_PER_PLAYER * RAID_ROUND_SHARE), hpLeft))

/** A week the server says is ready: I hit it at least once, and it is that week's Sunday or later. */
export interface WorldReward {
  week: string
  boss: string
  won: boolean
}

/** What to add to `earned` for the ready rewards. Empty when every reward is already kept. */
export function worldRewards(rewards: WorldReward[], earned: Record<string, string>, today: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const r of rewards) {
    if (!/^\d{4}-\d\d-\d\d$/.test(r.week) || rewardDay(r.week) > today) continue
    if (!(`world:${r.week}` in earned)) out[`world:${r.week}`] = today
    if (!r.won) continue
    if (!(`worldwin:${r.week}` in earned)) out[`worldwin:${r.week}`] = today
    const keep = worldBossById(r.boss)?.keepsake
    if (keep && !(`loot:${keep}` in earned)) out[`loot:${keep}`] = today
    if (!(`loot:${WORLD_COLOR}` in earned)) out[`loot:${WORLD_COLOR}`] = today
  }
  return out
}

/** XP a reward gives, for the reward screen. Counted in utils/pet.ts from the `earned` keys. */
export const worldRewardXp = (won: boolean) => XP_PER_WORLD_WEEK + (won ? XP_PER_WORLD_WIN : 0)

/** "2 days left", "Last day", "Reward day" from today and the week. */
export function weekLeft(week: string, today: string): string {
  const left = Math.round((parseISO(rewardDay(week)).getTime() - parseISO(today).getTime()) / 86_400_000)
  return left <= 0 ? 'Sunday: reward day' : left === 1 ? '1 day left' : `${left} days left`
}
