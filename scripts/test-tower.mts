// Endless tower rules and balance. Run: npx tsx scripts/test-tower.mts
import { BRACE, FLAP, MONSTERS, bestHand, cardById, playTurn, startBattle, type Battle, type Monster, type Player } from '../utils/battle'
import { MAX_RUN, TOWER_REWARDS, TOWER_TRIES, nextTowerReward, towerRewardPatch, climbAllowed, floorFoe, floorLevel, isGuardFloor, restHp, startFloor, towerCap, triesLeft } from '../utils/tower'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

check('floor 1 is level 1, floor 45 is level 12', floorLevel(1) === 1 && floorLevel(45) === 12)
check('every fifth floor is a guardian', isGuardFloor(5) && isGuardFloor(50) && !isGuardFloor(6) && floorFoe(10).guard && !floorFoe(11).guard)
check('each floor is harder than the one before (same kind)', [1, 2, 3, 6, 11, 40, 100].every((n) => floorFoe(n + 1).hp > floorFoe(n).hp || floorFoe(n + 1).guard !== floorFoe(n).guard))
check('there is no top', floorFoe(1000).hp > floorFoe(500).hp && floorFoe(1000).hit[1] > floorFoe(500).hit[1])
check('guardians are bigger than the floors around them', [5, 10, 25, 60].every((n) => floorFoe(n).hp > floorFoe(n + 1).hp && !!floorFoe(n).rage))
check('every foe is a known monster, so its sprite draws', [1, 4, 5, 9, 20, 33, 77].every((n) => !!floorFoe(n).name && floorFoe(n).hit[0] < floorFoe(n).hit[1]))
check('tries start after the last guardian beaten', startFloor(0) === 1 && startFloor(4) === 1 && startFloor(5) === 6 && startFloor(14) === 11)
check('tries come from logging only', triesLeft(0, false) === 0 && triesLeft(0, true) === TOWER_TRIES && triesLeft(5, true) === 0)
check('rest gives some HP back, never above max', restHp(10, 100) === 40 && restHp(90, 100) === 100)
const run = { start: 6, reached: 8 }
check('only the next floor counts', climbAllowed(run, 9, 12) && !climbAllowed(run, 10, 12) && !climbAllowed(run, 8, 12) && !climbAllowed(run, 9.5, 12))
check('one try climbs at most MAX_RUN floors', climbAllowed({ start: 6, reached: 6 + MAX_RUN - 2 }, 6 + MAX_RUN - 1, 12) && !climbAllowed({ start: 6, reached: 6 + MAX_RUN - 1 }, 6 + MAX_RUN, 12))
check('a low level can not claim a high floor', !climbAllowed({ start: 21, reached: 21 }, 22, 1) && towerCap(1) === 13 && climbAllowed({ start: 11, reached: 12 }, 13, 1))

// Rewards: once per floor, from the server's best floor only.
import { CLOTHES, PET_COLORS, colorLock, lockText, owns, ownsColor } from '../utils/pet'
import { subPetById } from '../utils/sub-pets'
import { mountById } from '../utils/mounts'
const day = '2026-12-24'
check('every reward points at a real item', TOWER_REWARDS.every((r) => (r.kind === 'sub' ? subPetById(r.id)?.rarity === 'common' : r.kind === 'mount' ? mountById(r.id)?.rarity === 'common' : r.kind === 'color' ? PET_COLORS.some((c) => c.id === r.id && 'from' in c && c.from === `tower:${r.floor}`) : CLOTHES.some((c) => c.id === r.id && c.tower === r.floor))))
check('reward floors are guardian floors, in order', TOWER_REWARDS.every((r, i) => r.floor % 5 === 0 && (i === 0 || r.floor > TOWER_REWARDS[i - 1].floor)))
const none = towerRewardPatch(4, {}, day)
check('nothing below floor 5', Object.keys(none.patch).length === 0 && nextTowerReward(4)?.floor === 5)
const first = towerRewardPatch(12, {}, day)
check('floor 12 gives the basic sub pet and the basic mount', first.got.map((r) => r.id).join() === 'impy,pony' && 'sub:impy' in first.patch && 'mount:pony' in first.patch && 'tower:5' in first.patch && 'tower:10' in first.patch, first)
check('each reward comes once', Object.keys(towerRewardPatch(12, first.patch, day).patch).length === 0)
const shiny = towerRewardPatch(10, { 'sub:impy': '2026-12-01' }, day)
check('an owned sub pet comes Shiny', 'sub:impy:shiny' in shiny.patch && shiny.got[0].shiny)
const both = towerRewardPatch(5, { 'sub:impy': 'x', 'sub:impy:shiny': 'x' }, day)
check('owning both only marks the floor', both.got.length === 0 && Object.keys(both.patch).join() === 'tower:5')
const all = towerRewardPatch(60, {}, day)
check('the tower colors and clothes unlock with their floor', ownsColor('granite', all.patch) && !ownsColor('granite', {}) && owns(CLOTHES.find((c) => c.id === 'helm')!, 1, new Set(Object.keys(all.patch))) && !owns(CLOTHES.find((c) => c.id === 'helm')!, 12, new Set()))
check('locks say which floor', colorLock('beacon') === 'Tower floor 35' && lockText(CLOTHES.find((c) => c.id === 'banner')!) === 'Tower floor 45')

// Balance: a sensible player climbs with one hand for the whole try, reading the foe's moves.
function choose(b: Battle, m: Monster): string {
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (b.intents?.[0] === 'heavy' && b.foeHp > 25) return BRACE.id
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
function climb(level: number, tries: number, seed: number): number {
  const p: Player = { level, beaten: MONSTERS.filter((m) => m.level <= level + 1).map((m) => m.id), earned: new Set(['budget', 'bill', 's3', 's7']) }
  const hand = bestHand(p, { weak: 'plan', tough: 'plan' })
  const rng = seeded(seed)
  let best = 0
  for (let t = 0; t < tries; t++) {
    const start = startFloor(best)
    let hp: number | undefined
    for (let floor = start; floor - start < MAX_RUN && floor <= towerCap(level); floor++) {
      const m = floorFoe(floor)
      let b = startBattle(m, hand, level, true, { telegraph: true, rng })
      if (hp !== undefined) b = { ...b, hp }
      for (let n = 0; b.result === 'on' && n < 200; n++) b = playTurn(b, choose(b, m), 'Pip', rng, m).battle
      if (b.result !== 'won') break
      best = floor
      hp = restHp(b.hp, b.maxHp)
    }
  }
  return best
}
const median = (level: number, tries: number) => Array.from({ length: 80 }, (_, i) => climb(level, tries, i * 31 + 7)).sort((a, b) => a - b)[40]
const walls = [3, 6, 9, 12].map((l) => ({ level: l, day: median(l, TOWER_TRIES), month: median(l, 30) }))
for (const w of walls) console.log(`     level ${w.level}: ${w.day} floors on day one, ${w.month} after 30 tries (cap ${towerCap(w.level)})`)
check('a higher level climbs higher', walls.every((w, i) => i === 0 || w.month > walls[i - 1].month), walls)
check('one day never climbs past floor 30', walls.every((w) => w.day <= TOWER_TRIES * MAX_RUN), walls)
check('honest players stay under the server cap from level 6', walls.filter((w) => w.level >= 6).every((w) => w.month < towerCap(w.level)), walls)
check('level 12 still meets a wall (the tower never ends)', walls[3].month < 60, walls[3])

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall tower checks passed')
