// Card battle rules. Run: npx tsx scripts/test-battle.mts
import { CARDS, FLAP, HAND_SIZE, MONSTERS, STARTER_HAND, bestHand, cardById, cardLock, cardText, monsterState, outOfCards, ownsCard, playTurn, putInSlot, startBattle, validHand, winRewards, type Battle, type Player } from '../utils/battle'
import { NO_FACTS, XP_PER_MONSTER, XP_PER_WIN_DAY, colorOf, evaluate, outfit, type PetRow } from '../utils/pet'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const player = (level: number, beaten: string[] = [], earned: string[] = []): Player => ({ level, beaten, earned: new Set(earned) })
const imp = MONSTERS[0]

check('ids are unique', new Set(CARDS.map((c) => c.id)).size === CARDS.length && new Set(MONSTERS.map((m) => m.id)).size === MONSTERS.length)
check('every monster gives a card', MONSTERS.every((m) => CARDS.some((c) => c.monster === m.id)))
check('every card says what it does and how to get it', CARDS.every((c) => cardText(c) && (c.start || cardLock(c))))
check('a new pet owns the four starters', STARTER_HAND.length === HAND_SIZE && CARDS.filter((c) => ownsCard(c, player(1))).length === 4)
check('a bad saved hand is repaired', validHand(['nope', 'fullfan', 'coin', 'coin'], player(1)).join() === 'coin' && validHand(['nope'], player(1)).join() === STARTER_HAND.join())
check('beating a monster gives its card', ownsCard(cardById('m-imp')!, player(1, ['imp'])) && !ownsCard(cardById('m-imp')!, player(1)))
check('order of monsters', monsterState('imp', []) === 'next' && monsterState('flea', []) === 'ahead' && monsterState('imp', ['imp']) === 'beaten' && monsterState('flea', ['imp']) === 'next')

const b0 = startBattle(imp, STARTER_HAND, 1, false)
const half = () => 0.5
const t1 = playTurn(b0, 'coin', 'Pip', half)
check('a turn uses a play and moves both HPs', t1.battle.uses.coin === 11 && t1.battle.foeHp < b0.foeHp && t1.battle.hp < b0.hp && b0.uses.coin === 12, t1)
check('weak spot hits harder', b0.foeHp - playTurn(b0, 'peck', 'Pip', half).battle.foeHp > b0.foeHp - t1.battle.foeHp)
check('cover blocks', playTurn(b0, 'umbrella', 'Pip', half).battle.hp === b0.hp)
check('healing stops at full', playTurn(b0, 'merienda', 'Pip', half).battle.hp <= b0.maxHp)
// Pops (the numbers on screen) match what the rules did.
const popsOf = (t: { steps: { pops?: { on: unknown; kind: string; text: string; tag?: string }[] }[] }) => t.steps.flatMap((s) => s.pops ?? [])
const peckPops = popsOf(playTurn(b0, 'peck', 'Pip', half))
const peckDealt = b0.foeHp - playTurn(b0, 'peck', 'Pip', half).battle.foeHp
check('a weak-spot hit pops big with its damage', peckPops.some((p) => p.on === 'foe' && p.kind === 'big' && p.text === `-${peckDealt}` && p.tag === 'Weak spot!'), peckPops)
check('a plain hit pops plain', popsOf(t1).some((p) => p.on === 'foe' && p.kind === 'dmg' && p.text === `-${b0.foeHp - t1.battle.foeHp}`))
check('the foe hitting back pops over the pet', popsOf(t1).some((p) => p.on === 'pet' && p.text === `-${b0.hp - t1.battle.hp}`))
check('a full block pops Blocked', popsOf(playTurn(b0, 'umbrella', 'Pip', half)).some((p) => p.on === 'pet' && p.kind === 'block' && p.text === 'Blocked!'))
const pockets = popsOf(playTurn(startBattle(imp, ['pockets'], 6, false), 'pockets', 'Pip', half)).filter((p) => p.on === 'foe')
check('a multi-hit card pops once per hit', pockets.length === 3, pockets)
const same = (r: number) => JSON.stringify(playTurn(b0, 'coin', 'Pip', seeded(r)).battle) === JSON.stringify(playTurn(b0, 'coin', 'Pip', seeded(r)).battle)
check('pops change nothing in the rules', same(7) && t1.battle.foeHp === b0.foeHp - Number(popsOf(t1).find((p) => p.on === 'foe')!.text.slice(1)))
check('a used-up card does nothing', playTurn({ ...b0, uses: { ...b0.uses, coin: 0 } }, 'coin', 'Pip', half).steps.length === 0)
check('the last step shows the final HP', t1.steps.at(-1)!.hp === t1.battle.hp && t1.steps.at(-1)!.foeHp === t1.battle.foeHp)
check('out of cards, it can still flap', outOfCards({ ...b0, uses: { coin: 0 } }) && playTurn({ ...b0, uses: { coin: 0 } }, FLAP.id, 'Pip', half).steps.length > 0)
check('logging today gives more HP', startBattle(imp, STARTER_HAND, 1, true).maxHp > b0.maxHp)

// XP: once per monster, once per day.
const row: PetRow = { id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
const first = winRewards('imp', {}, '2026-12-23')
check('first win pays twice, a rematch pays nothing', Object.keys(first).length === 2 && Object.keys(winRewards('imp', first, '2026-12-23')).length === 0 && Object.keys(winRewards('imp', first, '2026-12-24')).join() === 'win:2026-12-24')
const won = evaluate({ ...row, earned: first }, NO_FACTS, '2026-12-23')
check('battle XP counts', won.xp === XP_PER_MONSTER + XP_PER_WIN_DAY && won.beaten.join() === 'imp' && won.wonToday && won.fresh.length === 0, won)

// Colors live beside the clothes and are never mistaken for one.
check('color round trip', colorOf(outfit(['cap'], 'rose')) === 'rose' && colorOf(['cap']) === 'blue' && outfit(['color:rose', 'cap'], 'blue').join() === 'cap')
const rose = evaluate({ ...row, wearing: ['color:rose'] }, NO_FACTS, '2026-12-23')
check('a color is not an outfit', rose.wearing.length === 0 && rose.color === 'rose' && rose.drawn.join() === 'color:rose' && !rose.earned.has('dressed'))

// Balance: play each monster 600 times with a simple sensible player.
function choose(b: Battle): string {
  const m = MONSTERS.find((x) => x.id === b.monster)!
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
const rate = (i: number, level: number) => {
  const m = MONSTERS[i]
  const p = player(level, MONSTERS.slice(0, i).map((x) => x.id), ['budget', 'coin'])
  const score = (id: string) => { const c = cardById(id)!; return c.heal ? 99 : (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) }
  const hand = CARDS.filter((c) => ownsCard(c, p) && c.id !== 'payday').map((c) => c.id).sort((a, b) => score(b) - score(a)).slice(0, 4)
  let wins = 0, turns = 0, longest = 0
  for (let s = 1; s <= 600; s++) {
    let b = startBattle(m, hand, level, false)
    const rng = seeded(s * 7919)
    let n = 0
    while (b.result === 'on' && n < 200) { b = playTurn(b, choose(b), 'Pip', rng).battle; n++ }
    if (b.result === 'won') wins++
    turns += n
    longest = Math.max(longest, n)
  }
  return { win: wins / 600, turns: turns / 600, longest }
}
MONSTERS.forEach((m, i) => {
  const at = rate(i, m.level)
  const early = rate(i, Math.max(1, m.level - 3))
  console.log(`     ${m.name}: level ${m.level} wins ${(at.win * 100).toFixed(0)}% in ${at.turns.toFixed(1)} turns (longest ${at.longest}), ${Math.max(1, m.level - 3)}: ${(early.win * 100).toFixed(0)}%`)
  check(`${m.name} is fair at its level`, at.win >= 0.75 && at.turns >= 3 && at.turns <= 10, at)
  if (i >= 4) check(`${m.name} is hard three levels early`, early.win < at.win && early.win < 0.75, early)
})

// Strength comes from the level, never from money.
const rich = player(1, [], ['coin', 'wallet', 'piggy', 'shield', 'card', 'growth', 'chest', 'peacock'])
check('money trophies give no cards', CARDS.filter((c) => ownsCard(c, rich)).length === STARTER_HAND.length)
const hit = (level: number) => { const b = startBattle(MONSTERS[7], STARTER_HAND, level, false); return b.foeHp - playTurn(b, 'coin', 'Pip', half).battle.foeHp }
check('every level adds HP and never lowers a hit', Array.from({ length: 11 }, (_, i) => i + 1).every((l) => startBattle(imp, STARTER_HAND, l + 1, false).maxHp > startBattle(imp, STARTER_HAND, l, false).maxHp && hit(l + 1) >= hit(l)) && hit(12) > hit(1) * 1.7)

// "Pick for me" has to be a hand that wins, and it leaves cards that stay where they are.
MONSTERS.forEach((m, i) => {
  const p = player(m.level, MONSTERS.slice(0, i).map((x) => x.id), ['budget', 'coin'])
  const hand = bestHand(p, m, STARTER_HAND)
  check(`${m.name}: picked hand is four different owned cards`, new Set(hand).size === 4 && hand.every((id) => ownsCard(cardById(id)!, p)), hand)
  check(`${m.name}: cards that stay keep their slot`, STARTER_HAND.every((id, s) => !hand.includes(id) || hand[s] === id), hand)
  let wins = 0
  for (let s = 1; s <= 600; s++) {
    let b = startBattle(m, hand, m.level, false)
    const rng = seeded(s * 7919)
    for (let n = 0; b.result === 'on' && n < 200; n++) b = playTurn(b, choose(b), 'Pip', rng).battle
    if (b.result === 'won') wins++
  }
  check(`${m.name}: picked hand wins ${((wins / 600) * 100).toFixed(0)}%`, wins / 600 >= 0.75)
})
check('a card replaces the one in its slot', putInSlot(['a', 'b', 'c', 'd'], 1, 'x').join() === 'a,x,c,d')
check('an empty slot fills from the left', putInSlot(['a', 'b'], 3, 'x').join() === 'a,b,x')
check('a card is never in the deck twice', putInSlot(['a', 'b'], 1, 'a').join() === 'a,b')

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall battle checks passed')
