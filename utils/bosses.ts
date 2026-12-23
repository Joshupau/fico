// Bosses: one at the far end of each land, bigger than its monsters, that turns furious at half HP.
// A boss wakes up once the last monster of its land is beaten. Beating it the first time pays boss XP
// and gives its pet color; after that it can be fought again for loot (utils/loot.ts). Like the
// monsters, bosses are money habits, never the user's own bills or spending, and nothing here reads an
// amount: strength comes from level and cards only.
//
// Raids are the same bosses fought together by up to four friends over three days (fico-api migration
// 0089). Each player gets one round a day, on a day they logged something; the server checks that,
// caps the damage by level (raidCap, mirrored in SQL) and picks the loot.

import { CARDS, HIT_PER_LEVEL, type Monster } from './battle'
import type { Land } from './page-scenes'
import { seasonBosses, type MapLand } from './seasons'

export interface Boss extends Monster {
  land: MapLand
  /** The monster that has to be beaten first. */
  after: string
  /** Raid HP for each player who joins. */
  raidHp: number
  /** What it says once beaten. */
  friendLine: string
}

export const BOSSES: Boss[] = [
  {
    id: 'golem',
    name: 'Bargain Golem',
    about: 'Buys anything with a red tag on it.',
    hp: 96,
    hit: [6, 10],
    rage: 3,
    weak: 'plan',
    tough: 'save',
    moves: ['stomps on a "50% off" sign', 'stacks one more deal on its back'],
    level: 3,
    land: 'meadow',
    after: 'flea',
    raidHp: 160,
    friendLine: 'Half off of something I didn\u2019t need is still money gone.',
  },
  {
    id: 'ogre',
    name: 'Clutter Ogre',
    about: 'Keeps everything, uses nothing.',
    hp: 164,
    hit: [8, 11],
    rage: 4,
    weak: 'calm',
    tough: 'plan',
    moves: ['hides behind boxes of stuff', 'throws a gadget it never opened'],
    level: 6,
    land: 'grove',
    after: 'moth',
    raidHp: 260,
    friendLine: 'I sold three boxes. There\u2019s room to breathe in here now.',
  },
  {
    id: 'leech',
    name: 'Lifestyle Leech',
    about: 'Every raise, a bigger bill.',
    hp: 212,
    hit: [11, 15],
    rage: 5,
    weak: 'save',
    tough: 'calm',
    moves: ['upgrades your plan again', 'sips from your payday'],
    level: 9,
    land: 'lake',
    after: 'fog',
    raidHp: 360,
    friendLine: 'The raise goes to savings first. I still live fine.',
  },
  {
    id: 'colossus',
    name: 'Pay-Later Colossus',
    about: 'Buy now, pay forever.',
    hp: 231,
    hit: [14, 18],
    rage: 5,
    weak: 'plan',
    tough: 'save',
    moves: ['splits a buy into twelve', 'slams a "0% interest" stone'],
    level: 12,
    land: 'summit',
    after: 'dragon',
    raidHp: 460,
    friendLine: 'If I can\u2019t pay it today, I wait. The stone is just a stone.',
  },
]
/** A land boss, or a season boss (utils/seasons.ts). */
export const bossById = (id: string) => BOSSES.find((b) => b.id === id) ?? seasonBosses().find((b) => b.id === id)
export const bossOf = (land: Land) => BOSSES.find((b) => b.land === land)!

/** First win against a boss pays XP_PER_BOSS (kept in utils/pet.ts, which counts the XP). */
export { XP_PER_BOSS } from './pet'

export type BossState = 'asleep' | 'awake' | 'beaten'
/** `earned` holds `boss:<id>` once beaten; `beaten` is the list of monsters beaten. */
export const bossState = (b: Boss, beaten: string[], earned: Record<string, string> | Set<string>): BossState =>
  (earned instanceof Set ? earned.has(`boss:${b.id}`) : `boss:${b.id}` in earned) ? 'beaten' : beaten.includes(b.after) ? 'awake' : 'asleep'

/** What to add to `earned` after a boss win. Empty when the boss was already beaten and today's win counted. */
export function bossRewards(boss: string, earned: Record<string, string>, today: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!(`boss:${boss}` in earned)) out[`boss:${boss}`] = today
  if (!(`win:${today}` in earned)) out[`win:${today}`] = today
  return out
}

// --- raids ------------------------------------------------------------------------------------------

export const RAID_PARTY = 4
export const RAID_DAYS = 3
/** Turns in one raid round. */
export const RAID_TURNS = 5

/**
 * The most a round can deal at this level: the hardest-hitting card in the game, on a weak spot with
 * the best roll, every turn. The server (raid_cap in migration 0089) uses the same numbers and keeps
 * any higher claim down to this.
 */
export function raidCap(level: number): number {
  const best = Math.max(...CARDS.map((c) => (c.hits ?? 1) * ((c.power ?? 0) + level * HIT_PER_LEVEL)))
  return Math.ceil(best * 1.5 * 1.1 * RAID_TURNS)
}
/** Most of a boss's HP one round can take: 60% of one player's share, so no raid is won alone in a day. */
export const RAID_ROUND_SHARE = 0.6
/** What the server counts for a round that claims `damage`: within the level cap and the round share. */
export const raidCounted = (boss: Boss, level: number, damage: number, hpLeft: number) =>
  Math.max(0, Math.min(Math.round(damage), raidCap(level), Math.floor(boss.raidHp * RAID_ROUND_SHARE), hpLeft))
/** The level the server believes for raids: what the pet card says, but at most 1 + the days logged. */
export const raidLevel = (cardLevel: number, loggedDays: number) => Math.max(1, Math.min(cardLevel, 1 + loggedDays, 12))
