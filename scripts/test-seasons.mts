// Monthly seasons: lands, bosses and outfits. Run: npx tsx scripts/test-seasons.mts
import { CARDS, FLAP, MONSTERS, cardById, ownsCard, playTurn, startBattle, type Battle, type Monster, type Player } from '../utils/battle'
import { BOSSES, bossById, bossState } from '../utils/bosses'
import { LOOT, rollDrop } from '../utils/loot'
import { CLOTHES, NO_FACTS, XP_PER_BOSS, evaluate, lockText, owns, type PetRow } from '../utils/pet'
import { SEASONS, SEASON_DOOR, inSeason, seasonEnds, seasonFor, seasonOfBoss } from '../utils/seasons'
import { SEASON_START, sizeOf, THINGS, TILES, canStand, facing, pathTo, step, talk, thingAt, tileAt, validSpot, wildFoe, type Spot, type WorldFacts } from '../utils/world'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const walk = (at: Spot, x: number, y: number) => {
  let s = at
  for (const d of pathTo(at, x, y) ?? []) s = step(s, d, 12).to
  return s
}

// --- the calendar ---------------------------------------------------------------------------------
check('one season for each month', SEASONS.length === 12 && SEASONS.every((s, i) => s.month === i))
const ids = SEASONS.map((s) => s.boss.id)
check('season boss ids are new', new Set(ids).size === 12 && ids.every((id) => !MONSTERS.some((m) => m.id === id) && !BOSSES.some((b) => b.id === id)))
check('December is Frostlight Village', seasonFor(new Date(2026, 11, 24)).name === 'Frostlight Village' && seasonFor(new Date(2027, 0, 1)).boss.id === 'wraith')
check('a season ends on the last day of its month', seasonEnds(new Date(2026, 11, 24)).getDate() === 31 && seasonEnds(new Date(2027, 1, 3)).getDate() === 28)
check('a season boss is out only in its month', inSeason('yeti', new Date(2026, 11, 31)) && !inSeason('yeti', new Date(2027, 0, 1)))
check('season bosses are found by id', ids.every((id) => bossById(id)?.land === 'season' && seasonOfBoss(id)?.boss.id === id))

// --- outfits --------------------------------------------------------------------------------------
check('each season has its own outfit', SEASONS.every((s) => CLOTHES.filter((c) => c.season?.boss === s.boss.id).length === 1 && CLOTHES.find((c) => c.id === s.outfit)?.season?.boss === s.boss.id))
check('outfit ids are unique', new Set(CLOTHES.map((c) => c.id)).size === CLOTHES.length)
const antlers = CLOTHES.find((c) => c.id === 'antlers')!
check('a season outfit is locked, even at the top level', !owns(antlers, 12, new Set()) && lockText(antlers) === 'December boss')
const row: PetRow = { id: 'p', name: '', wearing: ['antlers'], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
check('it cannot be worn before the boss is beaten', evaluate(row, NO_FACTS, '2026-12-24').wearing.length === 0)
const won = evaluate({ ...row, earned: { 'boss:yeti': '2026-12-24' } }, NO_FACTS, '2026-12-24')
const plain = evaluate({ ...row, wearing: ['beanie'] }, NO_FACTS, '2026-12-24')
check('the first win gives the outfit and boss XP, and no trophy', won.wearing.join() === 'antlers' && won.xp - plain.xp === XP_PER_BOSS && won.trophyCount === 0, { won: won.xp, plain: plain.xp })
check('kept after the month is over', evaluate({ ...row, earned: { 'boss:yeti': '2026-12-24' } }, NO_FACTS, '2027-02-01').wearing.join() === 'antlers')
check('every season boss has a keepsake for rematches', ids.every((id) => LOOT.filter((l) => l.from === id).length === 1))
check('rematch loot needs a logged day', rollDrop('yeti', '2026-12-24', {}, false, 'p').found === null)

// --- the land -------------------------------------------------------------------------------------
check(`season land is 18 by 14`, TILES.season.length === 14 && TILES.season.every((r) => r.length === 18) && sizeOf("season").w === 18)
for (const t of THINGS.filter((x) => x.land === 'season')) check(`${t.kind} ${t.id} stands on free ground`, !'T^~<>o'.includes(TILES.season[t.y][t.x]) && thingAt('season', t.x, t.y) === t)
check('this month\u2019s boss is in the land', THINGS.some((t) => t.land === 'season' && t.kind === 'boss' && t.id === seasonFor().boss.id))
check('the way in is free ground next to the way back', canStand('season', SEASON_DOOR.x, SEASON_DOOR.y) && tileAt('season', SEASON_DOOR.x - 1, SEASON_DOOR.y) === '<')
check('a saved spot in the season land is kept', validSpot(SEASON_START, 1) === SEASON_START)
const free = TILES.season.flatMap((r, y) => [...r].map((_, x) => [x, y] as const)).filter(([x, y]) => canStand('season', x, y) && tileAt('season', x, y) !== '<')
check('no walled-in corner', free.every(([x, y]) => pathTo(SEASON_START, x, y) !== null), free.filter(([x, y]) => pathTo(SEASON_START, x, y) === null))
for (const t of THINGS.filter((x) => x.land === 'season')) check(`  can walk up to ${t.id}`, facing(walk(SEASON_START, t.x, t.y)) === t)
const back = step(SEASON_START, 'left', 1)
const gate = THINGS.find((t) => t.kind === 'gate')!
check('the way back leads out in front of the gate', back.type === 'travel' && back.to.land === 'meadow' && facing(back.to) === gate, back)
const facts = {} as WorldFacts
check('the gate takes you in', talk(gate, facts, [], new Set()).action?.travel === 'season')
check('the gate says when the outfit is won', /You won the/.test(talk(gate, facts, [], new Set(), [seasonFor().boss.id]).line))
const bossThing = THINGS.find((t) => t.land === 'season' && t.kind === 'boss')!
check('the boss wakes once the first monster is beaten', !talk(bossThing, facts, [], new Set()).action && talk(bossThing, facts, ['imp'], new Set()).action?.boss === bossThing.id && bossState(bossById(bossThing.id)!, ['imp'], {}) === 'awake')
check('a beaten season boss is not offered to friends', !/bring others/.test(talk(bossThing, facts, ['imp'], new Set(), [bossThing.id]).line))
check('tall grass sends any monster already beaten', wildFoe('season', ['dragon'], 0) === 'dragon' && wildFoe('season', [], 0) === null)

// --- balance: level decides, like every other boss ------------------------------------------------
function choose(b: Battle, m: Monster): string {
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
function rate(b: Monster, level: number, fed = false) {
  const p: Player = { level, beaten: MONSTERS.filter((m) => m.level <= level).map((m) => m.id), earned: new Set(['budget', 's3']) }
  const score = (id: string) => { const c = cardById(id)!; return c.heal ? 99 : (c.power ?? 0) * (c.hits ?? 1) * (c.kind === b.weak ? 1.5 : c.kind === b.tough ? 0.6 : 1) }
  const hand = CARDS.filter((c) => ownsCard(c, p) && c.id !== 'payday').map((c) => c.id).sort((x, y) => score(y) - score(x)).slice(0, 4)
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
for (const s of SEASONS) {
  const b = s.boss
  const at = rate(b, b.level)
  const top = rate(b, 12)
  const early = rate(b, b.level - 3)
  console.log(`     ${b.name}: level ${b.level} wins ${(at.win * 100).toFixed(0)}% in ${at.turns.toFixed(1)} turns, level 12: ${(top.win * 100).toFixed(0)}%, level ${b.level - 3}: ${(early.win * 100).toFixed(0)}%`)
  check(`${b.name} is a real fight at its level`, at.win >= 0.45 && at.win <= 0.92 && at.turns >= 6, at)
  check(`${b.name} is easier at a higher level`, top.win > at.win, top)
  check(`${b.name} is hard well below it`, early.win < at.win * 0.7, early)
}

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall season checks passed')
