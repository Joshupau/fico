// Live friend battles. Run: npx tsx scripts/test-live-pvp.mts
import { STARTER_HAND } from '../utils/battle'
import { MAX_TURNS, handOf, playLiveTurn, replay, seeded, startLive, usable, type LiveMove, type Side } from '../utils/live-pvp'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const side = (level: number, hand: string[] = []): Side => ({ username: 'u', name: 'P' + level, look: 'chick', wearing: [], level, hand })
const a = side(5, ['coin', 'peck', 'list', 'merienda'])
const b = side(5, ['coin', 'peck', 'list', 'merienda'])

check('empty hand means starters', handOf({ hand: [] }).join() === STARTER_HAND.join())
check('HP grows with level', startLive(side(9), side(2)).maxHp[0] > startLive(side(9), side(2)).maxHp[1])
check('same seed, same numbers', seeded('m', 3)() === seeded('m', 3)() && seeded('m', 3)() !== seeded('m', 4)())
const s0 = startLive(a, b)
const t1 = playLiveTurn(s0, [a, b], ['coin', 'peck'], seeded('m', 1))
check('a turn uses a play each and hurts both', t1.state.uses[0].coin === 11 && t1.state.uses[1].peck === 19 && t1.state.hp[0] < s0.hp[0] && t1.state.hp[1] < s0.hp[1], t1.state)
check('save beats calm', t1.steps.some((s) => s.text === 'Save beats Calm!'))
check('a card not in hand is a flap', usable(s0, 0, 'fullfan').id === 'flap' && usable({ ...s0, uses: [{ coin: 0 }, {}] }, 0, 'coin').id === 'flap')
const blocked = playLiveTurn(s0, [a, b], ['umbrella', 'peck'], seeded('m', 1))
check('unknown card in a hand still plays as flap', blocked.steps[0].text.includes('Little Flap'))

// Replay gives the same result as playing turn by turn, and waits for both cards.
const moves: LiveMove[] = []
let live = startLive(a, b)
const rnd = seeded('pick', 0)
while (live.result === 'on' && live.turn <= MAX_TURNS) {
  const picks: [string, string] = [handOf(a)[Math.floor(rnd() * 4)], handOf(b)[Math.floor(rnd() * 4)]]
  moves.push({ player: 0, turn: live.turn, card: picks[0] }, { player: 1, turn: live.turn, card: picks[1] })
  live = playLiveTurn(live, [a, b], picks, seeded('match-1', live.turn)).state
}
const again = replay('match-1', [a, b], moves)
check('replay matches turn-by-turn play', JSON.stringify(again.state) === JSON.stringify(live), { again: again.state, live })
check('a battle ends', live.result !== 'on')
check('a turn with one card waits', replay('match-1', [a, b], moves.slice(0, 3)).state.turn === 2)

// Level decides: with the same cards and random picks, the higher level wins most battles.
const rate = (la: number, lb: number) => {
  const A = side(la, ['coin', 'peck', 'list', 'merienda'])
  const B = side(lb, ['coin', 'peck', 'list', 'merienda'])
  let wins = 0, turns = 0
  for (let n = 0; n < 400; n++) {
    let s = startLive(A, B)
    const r = seeded('sim', n)
    while (s.result === 'on') s = playLiveTurn(s, [A, B], [handOf(A)[Math.floor(r() * 4)], handOf(B)[Math.floor(r() * 4)]], seeded(`b${n}`, s.turn)).state
    if (s.result === 'won-0') wins++
    turns += s.turn - 1
  }
  return { win: wins / 400, turns: turns / 400 }
}
const even = rate(5, 5)
const up = rate(8, 5)
const far = rate(11, 3)
console.log(`     level 5 vs 5: ${(even.win * 100).toFixed(0)}% in ${even.turns.toFixed(1)} turns · 8 vs 5: ${(up.win * 100).toFixed(0)}% · 11 vs 3: ${(far.win * 100).toFixed(0)}%`)
check('even levels are close', even.win > 0.3 && even.win < 0.7, even)
check('three levels up wins more', up.win > 0.6, up)
check('far ahead nearly always wins', far.win > 0.9, far)
check('battles last a few turns', even.turns >= 4 && even.turns <= 15, even)

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall live battle checks passed')
