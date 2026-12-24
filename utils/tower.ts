// The endless tower: floor after floor, each a little harder than the last, with no top. Pure rules, no
// I/O, checked by scripts/test-tower.mts. The server side is fico-api migration 0097.
//
// Fair by design, like the rest of the game (the user's rule: level makes a pet strong, money never does,
// and faking doesn't pay):
//   * Nothing here reads an amount. A floor's foe is set by the floor number only; the pet's strength by
//     its level and cards.
//   * Tries come from logging: TOWER_TRIES a day, only on a day something was logged. Fifty entries are
//     still the same tries, so making things up gives nothing extra.
//   * A try is a run: climb until the pet rests or runs away. HP carries from floor to floor, with a little
//     back between floors; card plays fill up again for each floor.
//   * Every GUARD_EVERY floors there is a guardian (a land boss, scaled). Beating it saves the spot: the
//     next try starts on the floor after it.
//   * The server counts the floors: one at a time, never above towerCap(level) and never more than
//     MAX_RUN in one try, so a made-up claim can't jump to the top.
//   * Climbing gives no XP and no cards; the tower is for the leaderboard (pet name and highest floor).
//     The first win of a logged day still counts as the day's win, the same as any battle.

import { FIRST_MONSTERS as MONSTERS, type Monster } from './battle'
import { BOSSES } from './bosses'

export const TOWER_TRIES = 3
export const GUARD_EVERY = 5
/** Most floors one try can climb. Same number in the server (tower_climb). */
export const MAX_RUN = 10
/** Share of the pet's max HP it gets back after each floor it clears. */
export const REST_SHARE = 0.3
/** Each floor stands for this much of a level. */
export const FLOORS_PER_LEVEL = 4

/** The level a floor is made for: floor 1 is level 1, floor 45 is level 12, and it never stops. */
export const floorLevel = (floor: number) => 1 + (Math.max(1, floor) - 1) / FLOORS_PER_LEVEL
export const isGuardFloor = (floor: number) => floor % GUARD_EVERY === 0

/**
 * The highest floor the server believes a level can reach: two levels past what the floor is made for.
 * Same formula as tower_cap in migration 0097.
 */
export const towerCap = (level: number) => FLOORS_PER_LEVEL * (level + 2) + 1

/** Where the next try starts: the floor after the last guardian beaten. */
export const startFloor = (best: number) => Math.floor(Math.max(0, best) / GUARD_EVERY) * GUARD_EVERY + 1

/** HP back after clearing a floor. */
export const restHp = (hp: number, maxHp: number) => Math.min(maxHp, hp + Math.round(maxHp * REST_SHARE))

/**
 * The foe on a floor. Regular floors cycle through the monsters, guardians through the bosses; the look
 * and moves come from them, the numbers from the floor. Its id is the monster's, so its sprite is drawn.
 */
export function floorFoe(floor: number): Monster & { floor: number; guard: boolean } {
  const n = Math.max(1, Math.floor(floor))
  const x = floorLevel(n)
  const guard = isGuardFloor(n)
  const base = guard ? BOSSES[(n / GUARD_EVERY - 1) % BOSSES.length] : MONSTERS[(n - 1 - Math.floor(n / GUARD_EVERY)) % MONSTERS.length]
  const hp = Math.round((guard ? 1.35 : 1) * (30 + 11 * x))
  const lo = Math.round(4 + 1.2 * x)
  const hi = lo + 3 + Math.floor(x / 4)
  return {
    ...base,
    id: base.id,
    name: base.name,
    hp,
    hit: [lo, hi],
    rage: guard ? 1 + Math.floor(x / 4) : undefined,
    level: Math.floor(x),
    floor: n,
    guard,
  }
}

/** Tries left today: none on a day nothing was logged. */
export const triesLeft = (usedToday: number, loggedToday: boolean) => (loggedToday ? Math.max(0, TOWER_TRIES - usedToday) : 0)

/** What the server counts when a try says it cleared `floor`: the next floor only, inside the caps. */
export function climbAllowed(run: { start: number; reached: number }, floor: number, level: number): boolean {
  return Number.isInteger(floor) && floor === run.reached + 1 && floor <= towerCap(level) && floor - run.start < MAX_RUN
}

// --- rewards for climbing ---------------------------------------------------------------------------
//
// One reward on each of these floors, given once when the server's best floor reaches it. The best floor
// is counted on the server (migration 0097), so only real climbs pay, and the floors themselves only open
// with level, so a stronger pet earns them and a richer one never does. The basic sub pet and the basic
// mount are sure rewards here (the Shiny one when the plain one is already found); the rarer ones stay
// rare finds from monsters and bosses. Kept in the pet row as `tower:<floor>` in `earned`, no new table.

export type TowerRewardKind = 'sub' | 'mount' | 'color' | 'clothes'
export interface TowerReward {
  floor: number
  kind: TowerRewardKind
  /** The sub pet, mount, pet color or clothing id. */
  id: string
  name: string
}

export const TOWER_REWARDS: TowerReward[] = [
  { floor: 5, kind: 'sub', id: 'impy', name: 'Impy' },
  { floor: 10, kind: 'mount', id: 'pony', name: 'Hay Pony' },
  { floor: 15, kind: 'color', id: 'granite', name: 'Granite pet color' },
  { floor: 25, kind: 'clothes', id: 'helm', name: 'Knight helm' },
  { floor: 35, kind: 'color', id: 'beacon', name: 'Beacon pet color' },
  { floor: 45, kind: 'clothes', id: 'banner', name: 'Tower banner' },
]
export const TOWER_KIND_NAME: Record<TowerRewardKind, string> = { sub: 'Sub pet', mount: 'Mount', color: 'Pet color', clothes: 'Clothes' }
export const towerRewardKey = (floor: number) => `tower:${floor}`
export const nextTowerReward = (best: number) => TOWER_REWARDS.find((r) => r.floor > best) ?? null

/**
 * What to add to `earned` for every reward floor at or below `best` not given yet, and what it was. A sub pet
 * or mount already owned comes Shiny; when both are owned the floor is only marked as given.
 */
export function towerRewardPatch(best: number, earned: Record<string, string>, today: string): { patch: Record<string, string>; got: (TowerReward & { shiny: boolean })[] } {
  const patch: Record<string, string> = {}
  const got: (TowerReward & { shiny: boolean })[] = []
  for (const r of TOWER_REWARDS) {
    const key = towerRewardKey(r.floor)
    if (r.floor > best || key in earned) continue
    patch[key] = today
    if (r.kind === 'sub' || r.kind === 'mount') {
      const k = (shiny: boolean) => `${r.kind}:${r.id}${shiny ? ':shiny' : ''}`
      const shiny = k(false) in earned
      if (shiny && k(true) in earned) continue
      patch[k(shiny)] = today
      got.push({ ...r, shiny })
    } else got.push({ ...r, shiny: false })
  }
  return { patch, got }
}

/** One line for a reward just given. */
export const towerRewardLine = (r: TowerReward & { shiny: boolean }) =>
  r.kind === 'sub' ? `${r.shiny ? 'Shiny ' : ''}${r.name} wants to follow you! Pick it in the Den.` : r.kind === 'mount' ? `A ${r.shiny ? 'Shiny ' : ''}${r.name} is yours to ride! Find it at the Stable.` : r.kind === 'color' ? `The ${r.name} is yours. Try it on in Dress up.` : `The ${r.name} is yours. Put it on in Dress up.`
