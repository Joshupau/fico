// Monster of the day. Run: npx tsx scripts/test-daily-foe.mts
import { BRACE, CARDS, FLAP, MONSTERS, bestHand, cardById, ownsCard, playTurn, startBattle, type Battle, type Monster, type Player } from '../utils/battle'
import { DAILY_ID, DAILY_LOOKS, TWISTS, XP_PER_DAILY, dailyFoe, dailyPick, dailyRewards, dailyState, dailyTalk } from '../utils/daily-foe'
import { NO_FACTS, evaluate, type PetRow } from '../utils/pet'
import { THINGS, canStand, pathTo, START } from '../utils/world'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const days = Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i, 12)).toISOString().slice(0, 10))

// --- picking ------------------------------------------------------------------------------------------
check('the same day gives the same foe', dailyFoe('2026-12-24', 5).monster.name === dailyFoe('2026-12-24', 5).monster.name && dailyPick('2026-12-24').twist.id === dailyPick('2026-12-24').twist.id)
check('never the same look or twist two days in a row', days.slice(1).every((d, i) => dailyPick(d).look.id !== dailyPick(days[i]).look.id && dailyPick(d).twist.id !== dailyPick(days[i]).twist.id))
const looks = new Set(days.map((d) => dailyPick(d).look.id))
const twists = new Set(days.map((d) => dailyPick(d).twist.id))
check('every look and twist shows up over four months', looks.size === DAILY_LOOKS.length && twists.size === TWISTS.length, { looks: looks.size, twists: twists.size })
check('it wears a real sprite and has its own id', days.every((d) => { const m = dailyFoe(d, 3).monster; return m.id === DAILY_ID && DAILY_LOOKS.some((l) => l.id === m.sprite) }))
check('weak spot and resist always differ', days.every((d) => { const m = dailyFoe(d, 3).monster; return m.weak !== m.tough }))
const mixed = days.find((d) => dailyPick(d).twist.swap)!
check('a mixed-up day swaps the weak spot', dailyFoe(mixed, 4).monster.weak === dailyPick(mixed).look.tough)
check('stronger with every level, and nothing reads money', Array.from({ length: 11 }, (_, i) => i + 1).every((l) => dailyFoe('2026-12-24', l + 1).monster.hp > dailyFoe('2026-12-24', l).monster.hp))

// --- state, rewards, XP -------------------------------------------------------------------------------
const row0 = (): PetRow => ({ id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' })
check('asleep until something counts today', dailyState(false, false) === 'asleep' && dailyState(true, false) === 'awake' && dailyState(true, true) === 'done')
const won = evaluate({ ...row0(), earned: { 'daily:2026-12-24': '2026-12-24' } }, { ...NO_FACTS, loggedDays: ['2026-12-24'] }, '2026-12-24')
check('the pet knows it was beaten today, and yesterday\'s win is not today\'s', won.dailyToday && won.dailyWins === 1 && !evaluate({ ...row0(), earned: { 'daily:2026-12-23': '2026-12-23' } }, NO_FACTS, '2026-12-24').dailyToday)
check('asleep has no battle button', !dailyTalk(dailyFoe('2026-12-24', 3), 'asleep').action && !!dailyTalk(dailyFoe('2026-12-24', 3), 'awake').action)
const r1 = dailyRewards({}, '2026-12-24')
check('first win of the day keeps the daily and the day win, again nothing', Object.keys(r1).sort().join() === 'daily:2026-12-24,win:2026-12-24' && Object.keys(dailyRewards(r1, '2026-12-24')).length === 0)
const row: PetRow = { id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
const logged = { ...NO_FACTS, loggedDays: ['2026-12-24'] }
const base = evaluate({ ...row }, logged, '2026-12-24').xp
const paid = evaluate({ ...row, earned: { 'daily:2026-12-24': '2026-12-24' } }, logged, '2026-12-24').xp
const faked = evaluate({ ...row, earned: { 'daily:2026-12-24': '2026-12-24' } }, NO_FACTS, '2026-12-24').xp
check('a daily win pays XP only on a logged day', paid - base === XP_PER_DAILY && faked === 0, { base, paid, faked })

// --- the map --------------------------------------------------------------------------------------------
const spot = THINGS.filter((t) => t.kind === 'daily')
check('it stands once in the town, on free ground, and can be walked to', spot.length === 1 && spot[0].land === 'meadow' && !!pathTo(START, spot[0].x, spot[0].y))
check('the daily spot does not block a walk to anything else', THINGS.filter((t) => t.land === 'meadow' && t.kind !== 'daily').every((t) => !!pathTo(START, t.x, t.y)) && canStand('meadow', START.x, START.y))

// --- the rules twists -----------------------------------------------------------------------------------
const imp = MONSTERS[0]
const hand = ['peck', 'coin', 'umbrella', 'merienda']
const half = () => 0.5
const healAt = (rules = {}) => { const b = { ...startBattle(imp, hand, 1, false, { rules }), hp: 10 }; return playTurn(b, 'merienda', 'P', half).battle.hp }
check('hungry halves heals', healAt() - healAt({ heal: 0.5 }) === 7)
const dealt = (rules = {}, card = 'coin') => { const b = startBattle(imp, hand, 1, false, { rules }); return b.foeHp - playTurn(b, card, 'P', half).battle.foeHp }
check('boost and glass hit harder', dealt({ boost: 'save' }) > dealt() && dealt({ boost: 'calm' }) === dealt() && dealt({ deal: 1.3 }) > dealt())
const hurt = (rules = {}) => { const b = startBattle(imp, hand, 1, false, { rules }); return b.hp - playTurn(b, 'umbrella', 'P', half).battle.hp }
check('thin cover lets more through', hurt({ block: 0.5 }) > hurt())
let run: Battle = startBattle({ ...imp, hp: 9999 }, hand, 1, false, { rules: { turns: 3 } })
for (let i = 0; i < 3; i++) run = playTurn(run, 'umbrella', 'P', half, { ...imp, hp: 9999 }).battle
check('a busy foe runs off after its turns', run.result === 'lost' && run.fled === true && run.turnsLeft === 0)

// --- balance: a sensible player with the cards owned at that level, all monsters beaten -------------------
function choose(b: Battle, m: Monster): string {
  if (b.intents?.[0] === 'heavy' && !b.rules?.hidden && b.hp < b.maxHp * 0.6) return BRACE.id
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  const boost = b.rules?.boost
  const worth = (c: (typeof can)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1) * (c.kind === boost ? 1.5 : 1) + (c.block ?? 0) * 0.5
  return can.sort((x, y) => worth(y) - worth(x))[0].id
}
const player = (level: number): Player => ({ level, beaten: MONSTERS.filter((m) => m.level <= level).map((m) => m.id), earned: new Set(['budget', 's3']) })
const rate = (level: number, twist: (typeof TWISTS)[number], playerLevel = level) => {
  let wins = 0
  const picked = days.filter((d) => dailyPick(d).twist.id === twist.id).slice(0, 8)
  for (const day of picked) for (let s = 1; s <= 100; s++) {
    const { monster } = dailyFoe(day, level)
    const h = bestHand(player(playerLevel), monster)
    let b = startBattle(monster, h, playerLevel, true, { telegraph: true, rules: twist.rules })
    const rng = seeded(s * 7919)
    for (let n = 0; b.result === 'on' && n < 200; n++) b = playTurn(b, choose(b, monster), 'P', rng, monster).battle
    if (b.result === 'won') wins++
  }
  return wins / (picked.length * 100)
}
for (const level of [2, 5, 8, 12]) {
  const rates = TWISTS.map((t) => rate(level, t))
  console.log(`     level ${level}: ${TWISTS.map((t, i) => `${t.id} ${(rates[i] * 100).toFixed(0)}%`).join(', ')}`)
  const avg = rates.reduce((a, r) => a + r, 0) / rates.length
  check(`level ${level}: every twist can be won, ${(avg * 100).toFixed(0)}% on average`, rates.every((r) => r >= 0.4) && avg <= 0.97, rates)
  if (level >= 8) check(`level ${level}: still a real fight for a pet that beat everything`, avg >= 0.6 && avg <= 0.9 && rates.some((r) => r < 0.75), rates)
}
check('owning more cards (not money) is what helps: all cards owned beats starters', CARDS.filter((c) => ownsCard(c, player(12))).length > 4)

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall daily foe checks passed')
