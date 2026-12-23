// Boss fights together. Run: npx tsx scripts/test-team-battle.mts
import { CARDS, MONSTERS, bestHand, cardById, ownsCard, playTurn, startBattle } from '../utils/battle'
import { BOSSES } from '../utils/bosses'
import { seeded } from '../utils/live-pvp'
import { REST, TEAM_MAX_TURNS, playTeamTurn, replayTeam, startTeam, type Seat, type TeamMove, type TeamState } from '../utils/team-battle'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seat = (level: number, hand: string[] = [], name = 'Pip'): Seat => ({ name, look: 'young', wearing: [], level, hand, leftTurn: null })
const golem = BOSSES[0]
const half = () => 0.5

const beatenBefore = (after: string) => MONSTERS.slice(0, MONSTERS.findIndex((m) => m.id === after) + 1).map((m) => m.id)
const smart = (b: (typeof BOSSES)[number], s: TeamState, seats: Seat[], i: number) => {
  const can = seats[i].hand.map((id) => cardById(id)!).filter((c) => s.uses[i][c.id] > 0)
  if (!can.length) return 'flap'
  const heal = can.find((c) => c.heal)
  if (heal && s.hp[i] < s.maxHp[i] * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => ((c.power ?? 0) + (c.power ? seats[i].level * 0.8 : 0)) * (c.hits ?? 1) * (c.kind === b.weak ? 1.5 : c.kind === b.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}

// Balance: a party has as much to do as one pet, and is never the harder way.
for (const b of BOSSES) {
  const p = { level: b.level, earned: new Set(['budget', 'coin']), beaten: beatenBefore(b.after) }
  const hand = bestHand(p, b)
  const solo = Array.from({ length: 300 }, (_, k) => {
    let x = startBattle(b, hand, b.level, false)
    const rng = seeded('solo', k)
    for (let n = 0; x.result === 'on' && n < 100; n++) {
      const s = { uses: [x.uses], hp: [x.hp], maxHp: [x.maxHp] } as unknown as TeamState
      x = playTurn(x, smart(b, s, [seat(b.level, hand)], 0), 'Pip', rng, b).battle
    }
    return x.result === 'won'
  }).filter(Boolean).length / 300
  const rate = (n: number, level: number) => {
    const seats = Array.from({ length: n }, () => seat(level, level === b.level ? hand : bestHand({ ...p, level }, b)))
    let wins = 0, turns = 0
    for (let k = 0; k < 300; k++) {
      let s = startTeam(b, seats)
      while (s.result === 'on') s = playTeamTurn(b, seats, s, seats.map((_, i) => (s.hp[i] ? smart(b, s, seats, i) : REST)), seeded(`${b.id}${n}${k}`, s.turn)).state
      if (s.result === 'won') wins++
      turns += s.turn - 1
    }
    return { win: wins / 300, turns: turns / 300 }
  }
  const r = [1, 2, 3, 4].map((n) => rate(n, b.level))
  const early = rate(4, Math.max(1, b.level - 3))
  console.log(`     ${b.name}: old solo ${(solo * 100).toFixed(0)}%, party of 1-4 ${r.map((x) => `${(x.win * 100).toFixed(0)}% in ${x.turns.toFixed(1)}`).join(', ')}; four at level ${Math.max(1, b.level - 3)}: ${(early.win * 100).toFixed(0)}%`)
  check(`${b.name}: every party can win at its level`, r.every((x) => x.win >= 0.7), r)
  check(`${b.name}: a full party still has a real fight`, r[3].turns >= 5 && r[3].turns <= 14, r[3])
}

// Everyone sees the same fight.
const party = [seat(3, ['coin', 'list', 'merienda', 'umbrella'], 'A'), seat(6, ['piggy', 'list', 'gust', 'payday'], 'B'), seat(2, [], 'C')]
const picks = ['list', 'list', 'peck', 'merienda', 'gust', 'merienda', 'umbrella', 'flap', 'coin']
const moves: TeamMove[] = picks.map((card, i) => ({ turn: 1 + Math.floor(i / 3), seat: i % 3, card }))
const all = replayTeam('f1', golem, party, moves, 4)
check('the same moves replay the same, in any order', JSON.stringify(all) === JSON.stringify(replayTeam('f1', golem, party, [...moves].reverse(), 4)))
check('a turn still being picked is not played', replayTeam('f1', golem, party, moves, 2).state.turn === 2)
check('another fight rolls differently', JSON.stringify(all) !== JSON.stringify(replayTeam('f2', golem, party, moves, 4)))

const s0 = startTeam(golem, party)
const loss = (p: (string | undefined)[]) => s0.bossHp - playTeamTurn(golem, party, s0, p, half).state.bossHp
check('two of a kind make a combo', loss(['list', 'list', REST]) > (loss(['list', REST, REST]) + loss([REST, 'list', REST])) * 1.1)
check('a block only covers its own pet', (() => { const h = playTeamTurn(golem, party, s0, ['umbrella', 'list', 'peck'], half).state; return h.maxHp[0] - h.hp[0] < h.maxHp[1] - h.hp[1] })())
check('a heal reaches the others', (() => { const h = { ...s0, hp: s0.hp.map(() => 20) }; const r = playTeamTurn(golem, party, h, ['merienda', undefined, undefined], half).steps.find((x) => x.act === 'heal')!; return r.hp[0] === 34 && r.hp[1] === 27 })())
check('a knocked-out pet neither plays nor is hit', (() => { const h = { ...s0, hp: [0, 40, 40] }; const r = playTeamTurn(golem, party, h, ['list', REST, REST], half).state; return r.hp[0] === 0 && r.bossHp === s0.bossHp })())
check('a player who left is out, and the rest go on', (() => { const gone = party.map((s, i) => (i === 0 ? { ...s, leftTurn: 1 } : s)); const r = playTeamTurn(golem, gone, s0, ['list', 'list', 'peck'], half).state; return r.hp[0] === s0.hp[0] && r.result === 'on' })())
check('when the only pets left are out, it is lost', playTeamTurn(golem, party.map((s, i) => (i ? { ...s, leftTurn: 1 } : s)), { ...s0, hp: [1, 40, 40] }, ['list'], half).state.result === 'lost')
check('a card with no plays left is a Little Flap', playTeamTurn(golem, party, { ...s0, uses: [{ list: 0 }, {}, {}] }, ['list'], half).steps[0].text.includes('Little Flap'))
check('it always ends', (() => { let s = startTeam(BOSSES[3], [seat(12)]); let n = 0; while (s.result === 'on' && n < 99) { s = { ...playTeamTurn(BOSSES[3], [seat(12)], s, [REST], half).state, hp: [50] }; n++ } return n <= TEAM_MAX_TURNS })())
check('bosses all have cards against them', BOSSES.every((b) => CARDS.some((c) => c.kind === b.weak && ownsCard(c, { level: 12, earned: new Set(), beaten: [] }))))

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall team battle checks passed')
