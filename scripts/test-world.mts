// The walkable world: maps, walking, exits and what things say. Run: npx tsx scripts/test-world.mts
import { FIRST_TILES as FIRST, FRIEND_LINES, bossThings, spotBeside, whereIs, MAP_H, MAP_W, PLACES, START, THINGS, TILES, canStand, facing, isOpen, pathTo, step, talk, thingAt, validSpot, type Spot, type WorldFacts } from '../utils/world'
import { LANDS } from '../utils/page-scenes'
import { AREAS, areaAt } from '../utils/world-map'
import { MONSTERS } from '../utils/battle'
import { MAX_LEVEL, TROPHIES } from '../utils/pet'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const walk = (at: Spot, x: number, y: number, level = MAX_LEVEL) => {
  let s = at
  for (const d of pathTo(at, x, y) ?? []) s = step(s, d, level).to
  return s
}

for (const l of LANDS) check(`${l.name} is ${MAP_W} by ${MAP_H}`, TILES[l.id].length === MAP_H && TILES[l.id].every((r) => r.length === MAP_W), TILES[l.id].map((r) => r.length))
check('the lands are ten times as big as they were', (LANDS.length * MAP_W * MAP_H) / (LANDS.length * 18 * 14) >= 10)
check('each land has one way in and one way on', LANDS.every((l, i) => TILES[l.id].join('').split('<').length - 1 === (i ? 1 : 0) && TILES[l.id].join('').split('>').length - 1 === (i < LANDS.length - 1 ? 1 : 0)))
// The first maps are kept in the top left, so saved spots and everything on them stay put. Only a few
// tiles on their edge became roads into the rest of the land.
for (const l of LANDS) check(`${l.name} keeps its first map`, FIRST[l.id].every((row, y) => [...row].every((c, x) => TILES[l.id][y][x] === (c === '>' ? ':' : c) || TILES[l.id][y][x] === ':')))
check('every area has a name and its sign', AREAS.every((a) => a.name && (THINGS.some((t) => t.kind === 'sign' && t.id === `${a.land}-${a.id}` && areaAt(t.land, t.x, t.y) === a) || !a.sign)))
check('signs and new monsters stand beside a road', THINGS.filter((t) => t.kind !== 'place' && (t.x >= 18 || t.y >= 14)).every((t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ':='.includes(TILES[t.land][t.y + dy]?.[t.x + dx] ?? 'T'))))
check('the Den keeps its front clear and the Stable stands on the spot kept for it by town', thingAt('meadow', 10, 3) === null && thingAt('meadow', 19, 2)?.id === 'stable' && [19, 20].every((x) => canStand('meadow', x, 4)) && [18, 21, 22].every((x) => [1, 2, 3].every((y) => canStand('meadow', x, y))))
for (const t of THINGS) {
  let clear = true
  for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) if ('T^~<>'.includes(TILES[t.land][y][x]) || thingAt(t.land, x, y) !== t) clear = false
  check(`${t.id} stands on free ground`, clear)
}
check('every monster is out there once', MONSTERS.every((m) => THINGS.filter((t) => t.kind === 'monster' && t.id === m.id).length === 1 && !!FRIEND_LINES[m.id]))
check('every trophy has its statue', TROPHIES.every((x) => THINGS.filter((t) => t.kind === 'trophy' && t.id === x.id).length === 1))
check('every place is in town, so none waits for a level', THINGS.filter((t) => t.kind === 'place').length === Object.keys(PLACES).length && THINGS.filter((t) => t.kind === 'place').every((t) => t.land === 'meadow') && isOpen('meadow', 1))

// Walk the whole world from the start: every thing can be walked up to and looked at, then on to the next land.
check('the start is free', canStand(START.land, START.x, START.y))
let at: Spot = START
for (const l of LANDS) {
  check(`in ${l.name}`, at.land === l.id, at)
  for (const t of THINGS.filter((x) => x.land === l.id)) {
    const s = walk(at, t.x, t.y)
    check(`  can walk up to ${t.id}`, facing(s) === t, s)
  }
  const free = TILES[l.id].flatMap((r, y) => [...r].map((_, x) => [x, y] as const)).filter(([x, y]) => canStand(l.id, x, y) && !'<>'.includes(TILES[l.id][y][x]))
  check('  no walled-in corner', free.every(([x, y]) => pathTo(at, x, y) !== null), free.filter(([x, y]) => pathTo(at, x, y) === null))
  const y = TILES[l.id].findIndex((r) => r.includes('>'))
  if (y >= 0) at = walk(at, TILES[l.id][y].indexOf('>'), y)
}
for (const l of [...LANDS].reverse().slice(0, -1)) {
  const y = TILES[l.id].findIndex((r) => r.includes('<'))
  at = walk(at, 0, y)
  check(`back from ${l.name}`, at.land === LANDS[LANDS.indexOf(l) - 1].id, at)
}

const gate = walk(START, MAP_W - 2, TILES.meadow.findIndex((r) => r.includes('>')), 1)
check('a land above your level stays closed', step(gate, 'right', 1).type === 'closed' && step(gate, 'right', 2).type === 'closed')
check('and opens at its level', step(gate, 'right', 3).type === 'travel')
check('walking into a wall only turns', step({ ...START, x: 1, y: 5 }, 'left', 1).type === 'bump' && step({ ...START, x: 1, y: 5 }, 'left', 1).to.x === 1)
check('no path into water', pathTo({ land: 'lake', x: 1, y: 4, dir: 'right' }, 5, 2) === null)
check('already there: no steps', pathTo(START, START.x, START.y)!.length === 0)

check('a saved spot is kept', validSpot({ land: 'grove', x: 1, y: 4, dir: 'up' }, 3).land === 'grove')
for (const bad of [null, {}, { land: 'moon', x: 1, y: 1, dir: 'up' }, { land: 'meadow', x: 0, y: 0, dir: 'up' }, { land: 'grove', x: 1, y: 4, dir: 'up' }, { land: 'meadow', x: 2.5, y: 5, dir: 'up' }] as any[]) check(`a bad spot starts over ${JSON.stringify(bad)}`, validSpot(bad, 1) === START)

const none: WorldFacts = { wallets: null, wishes: null, fits: null, billsDue: null, plants: null, goalPct: null, goals: null, debtPct: null, debts: null, budgets: null }
const zero: WorldFacts = { wallets: 0, wishes: 0, fits: 0, billsDue: 0, plants: [], goalPct: 0, goals: 0, debtPct: 0, debts: 0, budgets: 0 }
for (const f of [none, zero, { ...zero, wallets: 1, wishes: 1, fits: 1, billsDue: 1, goals: 1, debts: 1, budgets: 1 }]) for (const t of THINGS) for (const beaten of [[], ['imp'], MONSTERS.map((m) => m.id)]) {
  const s = talk(t, f, beaten, new Set())
  if (!s.line || !s.title || /null|undefined|NaN|wishs/.test(s.line + s.title)) check(`${t.id} says something sensible`, false, s)
}
check('only the next monster and beaten ones can be battled', !talk(THINGS.find((t) => t.id === 'dragon')!, none, [], new Set()).action && talk(THINGS.find((t) => t.id === 'imp')!, none, [], new Set()).action?.fight === 'imp')

// "Show on map": every monster and boss has a free spot right beside it, turned toward it.
check('every monster and boss can be shown on the map', [...MONSTERS.map((m) => m.id), ...bossThings().map((t) => t.id)].every((id) => { const t = whereIs(id); const s = t && spotBeside(t); return !!s && facing(s) === t }))

console.log(failures ? `\n${failures} failed` : '\nall world checks passed')
process.exit(failures ? 1 : 0)
