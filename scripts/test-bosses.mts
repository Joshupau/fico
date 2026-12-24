// Bosses, loot and raids. Run: npx tsx scripts/test-bosses.mts
import { CARDS, FLAP, MONSTERS, cardById, ownsCard, playTurn, startBattle, type Battle, type Monster, type Player } from '../utils/battle'
import { BOSSES, RAID_TURNS, bossById, bossRewards, bossState, raidCap, raidCounted, raidLevel } from '../utils/bosses'
import { DROP_CHANCE, LOOT, RAID_COLORS, roll, rollDrop } from '../utils/loot'
import { NO_FACTS, PET_COLORS, XP_PER_BOSS, colorLock, evaluate, ownsColor, type PetRow } from '../utils/pet'
import { THINGS, talk, wildFoe, WILD_CHANCE, type WorldFacts } from '../utils/world'
import { TOWER_REWARDS } from '../utils/tower'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

// --- bosses -------------------------------------------------------------------------------------------
check('boss ids are new', BOSSES.every((b) => !MONSTERS.some((m) => m.id === b.id)) && new Set(BOSSES.map((b) => b.id)).size === BOSSES.length)
check('one boss per land, on the map once', BOSSES.every((b) => THINGS.filter((t) => t.kind === 'boss' && t.id === b.id && t.land === b.land).length === 1))
check('each boss wakes after a monster of its own land', BOSSES.every((b) => THINGS.some((t) => t.kind === 'monster' && t.id === b.after && t.land === b.land)))
check('boss states', bossState(BOSSES[0], [], {}) === 'asleep' && bossState(BOSSES[0], ['imp', 'flea'], {}) === 'awake' && bossState(BOSSES[0], ['imp', 'flea'], { 'boss:golem': 'x' }) === 'beaten')
const first = bossRewards('golem', {}, '2026-12-23')
check('first boss win pays boss XP and the day win, a rematch nothing', Object.keys(first).length === 2 && Object.keys(bossRewards('golem', first, '2026-12-23')).length === 0)
const row: PetRow = { id: 'p', name: '', wearing: ['color:clay'], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
check('a boss color is locked until the boss is beaten', evaluate(row, NO_FACTS, '2026-12-23').color === 'blue' && !ownsColor('clay', {}) && colorLock('clay') === 'Beat a boss' && colorLock('blue') === null)
const after = evaluate({ ...row, earned: { 'boss:golem': '2026-12-23' } }, NO_FACTS, '2026-12-23')
check('beating it gives the color and boss XP', after.color === 'clay' && after.xp === XP_PER_BOSS && after.bosses.join() === 'golem' && after.colors.includes('clay'))
check(
  'every found color has a source',
  PET_COLORS.every((c) => {
    if (!('from' in c)) return true
    if (c.from.startsWith('boss:')) return !!bossById(c.from.slice(5))
    if (c.from.startsWith('tower:')) return TOWER_REWARDS.some((r) => r.kind === 'color' && r.id === c.id && `tower:${r.floor}` === c.from)
    return [...RAID_COLORS, 'starlight'].some((r) => `loot:${r}` === c.from)
  }),
)

// Rage: below half HP the boss hits harder.
const golem = BOSSES[0]
const b0 = startBattle(golem, ['peck', 'coin', 'umbrella', 'merienda'], 3, false)
const calm = playTurn({ ...b0, foeHp: golem.hp }, 'peck', 'Pip', () => 0.5, golem)
const angry = playTurn({ ...b0, foeHp: Math.floor(golem.hp / 2) }, 'peck', 'Pip', () => 0.5, golem)
check('a boss gets furious at half HP', angry.battle.raged === true && !calm.battle.raged && b0.hp - angry.battle.hp === b0.hp - calm.battle.hp + golem.rage!, { calm: calm.battle.hp, angry: angry.battle.hp })

// Balance: a sensible player with the cards owned by then.
function choose(b: Battle, m: Monster): string {
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
function bestHand(m: Monster, p: Player) {
  const score = (id: string) => { const c = cardById(id)!; return c.heal ? 99 : (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) }
  return CARDS.filter((c) => ownsCard(c, p) && c.id !== 'payday').map((c) => c.id).sort((a, b) => score(b) - score(a)).slice(0, 4)
}
const playerFor = (b: Monster & { after: string }, level: number): Player => {
  const upTo = MONSTERS.findIndex((m) => m.id === b.after)
  return { level, beaten: MONSTERS.slice(0, upTo + 1).map((m) => m.id), earned: new Set(['budget', 's3']) }
}
function rate(b: (typeof BOSSES)[number], level: number, fed = false) {
  const hand = bestHand(b, playerFor(b, level))
  let wins = 0, turns = 0
  for (let s = 1; s <= 600; s++) {
    let x = startBattle(b, hand, level, fed)
    const rng = seeded(s * 7919)
    let n = 0
    while (x.result === 'on' && n < 200) { x = playTurn(x, choose(x, b), 'Pip', rng, b).battle; n++ }
    if (x.result === 'won') wins++
    turns += n
  }
  return { win: wins / 600, turns: turns / 600 }
}
for (const b of BOSSES) {
  const at = rate(b, b.level)
  const fed = rate(b, b.level, true)
  const early = rate(b, Math.max(1, b.level - 2))
  console.log(`     ${b.name}: level ${b.level} wins ${(at.win * 100).toFixed(0)}% (${(fed.win * 100).toFixed(0)}% fed) in ${at.turns.toFixed(1)} turns, level ${Math.max(1, b.level - 2)}: ${(early.win * 100).toFixed(0)}%`)
  check(`${b.name} is a real fight at its level`, at.win >= 0.45 && at.win <= 0.92 && at.turns >= 6, at)
  check(`${b.name} is winnable when fed`, fed.win >= 0.6, fed)
  check(`${b.name} is harder two levels early`, early.win < at.win, early)
}

// --- raids --------------------------------------------------------------------------------------------
const sql = (L: number) => Math.ceil(Math.max(4 * (3 + L * 0.8), 3 * (4 + L * 0.8), 22 + L * 0.8) * 1.5 * 1.1 * 5)
check('raid cap matches the SQL raid_cap', Array.from({ length: 12 }, (_, i) => i + 1).every((L) => raidCap(L) === sql(L)), Array.from({ length: 12 }, (_, i) => [raidCap(i + 1), sql(i + 1)]))
check('raid cap grows with level', Array.from({ length: 11 }, (_, i) => i + 1).every((L) => raidCap(L + 1) > raidCap(L)))
check('raid level: never above 1 + logged days', raidLevel(12, 3) === 4 && raidLevel(5, 40) === 5 && raidLevel(0, 0) === 1)
// No honest round goes over the cap: best cards for each boss, lucky rolls, every level.
let worst = 0
for (const b of BOSSES)
  for (let L = 1; L <= 12; L++) {
    const hand = CARDS.filter((c) => c.power).sort((x, y) => (y.power! + L) * (y.hits ?? 1) - (x.power! + L) * (x.hits ?? 1)).slice(0, 4).map((c) => c.id)
    let x = startBattle({ ...b, hp: 99999 }, hand, L, true)
    for (let t = 0; t < RAID_TURNS; t++) x = playTurn(x, choose(x, b), 'Pip', () => 0.999, { ...b, hp: 99999 }).battle
    worst = Math.max(worst, (99999 - x.foeHp) / raidCap(L))
  }
check('an honest round never goes over the cap', worst <= 1, worst)
check('a round never takes more than 60% of a share', raidCounted(golem, 12, 9999, 9999) === 96 && raidCounted(golem, 3, 50, 30) === 30 && raidCounted(golem, 3, -5, 30) === 0)
check('raid HP needs a few days of rounds', BOSSES.every((b) => b.raidHp > raidCap(b.level) * 0.6 && b.raidHp < raidCap(b.level) * 4))

// --- loot ---------------------------------------------------------------------------------------------
check('loot ids are unique and every source exists', new Set(LOOT.map((l) => l.id)).size === LOOT.length && LOOT.every((l) => l.from === 'raid' || l.from === 'world' || MONSTERS.some((m) => m.id === l.from) || !!bossById(l.from)))
check('every monster and boss carries something', [...MONSTERS, ...BOSSES].every((m) => LOOT.some((l) => l.from === m.id)))
check('loot never adds power', LOOT.every((l) => !CARDS.some((c) => c.id === l.id)))
const day = '2026-12-23'
check('no drops on a day with no log', rollDrop('imp', day, {}, false, 'pet').found === null && Object.keys(rollDrop('imp', day, {}, false, 'pet').patch).length === 0)
const r1 = rollDrop('imp', day, {}, true, 'pet')
check('a roll marks the day, and the same day never rolls again', `drop:imp:${day}` in r1.patch && rollDrop('imp', day, r1.patch, true, 'pet').found === null)
check('rolls are the same when tried again', JSON.stringify(rollDrop('imp', day, {}, true, 'pet')) === JSON.stringify(r1))
let finds = 0
for (let i = 0; i < 2000; i++) if (rollDrop('imp', day, {}, true, `pet${i}`).found) finds++
check('drop chance is about right', Math.abs(finds / 2000 - DROP_CHANCE.monster) < 0.05, finds / 2000)
check('found everything: nothing more drops', rollDrop('imp', day, { 'loot:tag': day }, true, 'pet').found === null)
check('roll spreads 0 to 1', roll('a') !== roll('b') && roll('a') >= 0 && roll('a') < 1)

// --- world --------------------------------------------------------------------------------------------
const facts = {} as WorldFacts
const boss = THINGS.find((t) => t.kind === 'boss' && t.id === 'golem')!
check('an asleep boss has no fight', !talk(boss, facts, [], new Set()).action)
check('an awake boss can be fought', talk(boss, facts, ['imp', 'flea'], new Set()).action?.boss === 'golem')
check('a beaten boss can be fought for loot', talk(boss, facts, ['imp', 'flea'], new Set(), ['golem']).action?.label === 'Fight for loot')
check('tall grass only sends monsters already beaten in that land', wildFoe('meadow', [], 0) === null && wildFoe('meadow', ['imp'], 0) === 'imp' && wildFoe('meadow', ['crab'], 0) === null && wildFoe('meadow', ['imp'], WILD_CHANCE) === null)

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall boss, loot and raid checks passed')
