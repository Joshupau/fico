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
