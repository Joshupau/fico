// Friend battles. Run: npx tsx scripts/test-pvp.mts
import { CARDS, FLAP, MONSTERS, cardById, ownsCard, playTurn, startBattle, type Battle, type Monster } from '../utils/battle'
import { rivalFoe, rivalHand } from '../utils/pvp'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

const starter = rivalFoe({ id: 'f1', petName: 'Mango', level: 1, hand: [] })
check('no saved hand means the starters', rivalHand([]).length === 4 && rivalHand(['nope', 'coin', 'coin']).join() === 'coin')
check('a friend is a foe with their pet name', starter.name === 'Mango' && starter.id === 'rival:f1' && starter.hp > 0 && starter.hit[0] < starter.hit[1])
check('weak spot and resist differ', starter.weak !== starter.tough)
check('same friend, same foe', JSON.stringify(rivalFoe({ id: 'f1', petName: 'Mango', level: 1, hand: [] })) === JSON.stringify(starter))
check('a blank pet name reads Fico', rivalFoe({ id: 'f2', petName: ' ', level: 3, hand: [] }).name === 'Fico')
check(
  'higher level, tougher foe',
  rivalFoe({ id: 'f1', petName: '', level: 9, hand: [] }).hp > starter.hp && rivalFoe({ id: 'f1', petName: '', level: 9, hand: [] }).hit[1] > starter.hit[1],
)
check('a level past the last monster still grows', rivalFoe({ id: 'f1', petName: '', level: 12, hand: [] }).hp > rivalFoe({ id: 'f1', petName: '', level: 10, hand: [] }).hp)
check(
  'moves name their cards',
  starter.moves.some((m) => m.startsWith('plays ')),
)

// Balance with a simple player: best cards for the foe, heal when low, else the hardest hit.
const handFor = (level: number, foe?: Monster) => {
  const p = { level, beaten: MONSTERS.filter((m) => m.level < level).map((m) => m.id), earned: new Set(['budget', 'coin', 's3']) }
  const score = (id: string) => {
    const c = cardById(id)!
    return c.heal ? 99 : (c.power ?? 0) * (c.hits ?? 1) * (foe ? (c.kind === foe.weak ? 1.5 : c.kind === foe.tough ? 0.6 : 1) : 1)
  }
  return CARDS.filter((c) => ownsCard(c, p) && c.id !== 'payday')
    .map((c) => c.id)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 4)
}
const choose = (b: Battle, m: Monster) => {
  const can = Object.keys(b.uses)
    .filter((id) => b.uses[id] > 0)
    .map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
const rate = (me: number, them: number) => {
  const foe = rivalFoe({ id: `friend-${them}`, petName: 'R', level: them, hand: handFor(them) })
  const hand = handFor(me, foe)
  let wins = 0
  let turns = 0
  for (let s = 1; s <= 400; s++) {
    let b = startBattle(foe, hand, me, false)
    const rng = seeded(s * 7919)
    let n = 0
    while (b.result === 'on' && n < 200) {
      b = playTurn(b, choose(b, foe), 'Pip', rng, foe).battle
      n++
    }
    if (b.result === 'won') wins++
    turns += n
  }
  return { win: wins / 400, turns: turns / 400 }
}
for (const level of [2, 5, 8, 11]) {
  const even = rate(level, level)
  const up = rate(level, level + 3)
  console.log(`     level ${level}: same level ${(even.win * 100).toFixed(0)}% in ${even.turns.toFixed(1)} turns, three above ${(up.win * 100).toFixed(0)}%`)
  check(`level ${level}: a friend at your level can be beaten`, even.win >= 0.4 && even.turns >= 3 && even.turns <= 12, even)
  check(`level ${level}: a friend three levels up is harder`, up.win < even.win, up)
}

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall friend battle checks passed')
