// Tracker talent tree, daily challenges and battles that show the foe's next move.
// Run: npx tsx scripts/test-talents.mts
import { BRANCHES, START_POINTS, TALENTS, TOTAL_COST, nodeState, perksOf, shieldDays, takeTalent, talentPoints } from '../utils/talents'
import { CHALLENGES, challengeFor, dailyQuests } from '../utils/quests'
import { NO_FACTS, NO_TODAY, XP_PER_CHEST, evaluate, type PetRow } from '../utils/pet'
import { BRACE, CARDS, FLAP, MONSTERS, cardById, ownsCard, playTurn, rollIntent, startBattle, type Battle, type Monster } from '../utils/battle'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => `2026-12-${String(from + i).padStart(2, '0')}`)
const quests = (list: string[]) => Object.fromEntries(list.map((d) => [`quest:${d}`, d]))
const open = { hasBudget: true, hasBill: true, hasGoal: true }
const shut = { hasBudget: false, hasBill: false, hasGoal: false }

// The tree.
check('four branches of five', BRANCHES.length === 4 && TALENTS.length === 20 && BRANCHES.every((b) => TALENTS.filter((t) => t.branch === b.id).length === 5))
check('about three weeks of daily quests fills it', TOTAL_COST - START_POINTS >= 18 && TOTAL_COST - START_POINTS <= 26, TOTAL_COST)
check('ids are unique', new Set(TALENTS.map((t) => t.id)).size === TALENTS.length)
check('every branch ends in a title', BRANCHES.every((b) => TALENTS.filter((t) => t.branch === b.id && t.title).length === 1))

// Points: one per finished quest day that was really logged.
const real = new Set(days(1, 5))
check('start points, then one per real quest day', talentPoints(quests(days(1, 5)), real).total === START_POINTS + 5)
check('a quest day with no log gives no point', talentPoints(quests(['2026-12-20']), real).total === START_POINTS)
check('spending counts', talentPoints({ ...quests(days(1, 5)), 'talent:s1': '2026-12-05' }, real).free === START_POINTS + 4)

// Learning.
check('first node of Logging is ready at once', nodeState('s1', {}, START_POINTS, shut) === 'ready')
check('a node needs the one before', nodeState('s2', {}, 5, shut) === 'locked' && nodeState('s2', { 'talent:s1': 'x' }, 5, shut) === 'ready')
check('a branch opens with its habit', nodeState('p1', {}, 5, shut) === 'locked' && nodeState('p1', {}, 5, open) === 'ready')
check('not enough points', nodeState('s5', { 's1': '', 'talent:s1': '', 'talent:s2': '', 'talent:s3': '', 'talent:s4': '' }, 1, shut) === 'locked')
check('take adds the node', JSON.stringify(takeTalent('s1', {}, real, shut, '2026-12-05')) === '{"talent:s1":"2026-12-05"}')
check('cannot take twice or without points', takeTalent('s1', { 'talent:s1': 'x' }, real, shut, 'd') === null && takeTalent('s2', { 'talent:s1': 'x', 'talent:p1': 'x' }, new Set(), open, 'd') === null)

// Perks.
const all = Object.fromEntries(TALENTS.map((t) => [`talent:${t.id}`, '2026-12-01']))
const p = perksOf(all)
check('all perks add up', p.chestXp === 21 && p.fedHp === 13 && p.guard === 12 && p.restDays === 1 && p.shield && p.reroll && p.preview && p.reveal && p.titles.length === 4, p)

// Chest XP from a perk only counts from the day it was learned.
const pet: PetRow = { id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
const logged = days(1, 4)
const base = evaluate({ ...pet, earned: quests(logged) }, { ...NO_FACTS, loggedDays: logged }, '2026-12-04')
const perk = evaluate({ ...pet, earned: { ...quests(logged), 'talent:s1': '2026-12-03' } }, { ...NO_FACTS, loggedDays: logged }, '2026-12-04')
check('chest perk pays only for chests from then on', perk.xp - base.xp === 6, [base.xp, perk.xp])
check('talent points on the state', base.talent.total === START_POINTS + 4 && perk.talent.spent === 1)

// Streak shield.
check('one missed day is covered', shieldDays(['2026-12-01', '2026-12-02', '2026-12-04'], '2026-12-05', '2026-12-01').join() === '2026-12-03')
check('two missed days in a row are not', shieldDays(['2026-12-01', '2026-12-04'], '2026-12-05', '2026-12-01').length === 0)
check('one a week at most', shieldDays(['2026-12-01', '2026-12-03', '2026-12-05'], '2026-12-06', '2026-12-01').length === 1)
check('not before it was learned', !shieldDays(['2026-12-01', '2026-12-03'], '2026-12-05', '2026-12-03').includes('2026-12-02'))
const shielded = { ...pet, earned: { 'talent:s5': '2026-12-01' } }
const facts = { ...NO_FACTS, loggedDays: ['2026-12-01', '2026-12-02', '2026-12-04'] }
check('the shield keeps the streak', evaluate(shielded, facts, '2026-12-04').streak === 3 && evaluate(pet, facts, '2026-12-04').streak === 1)
check('a shielded day is not a logged day', evaluate(shielded, facts, '2026-12-04').days === 3 && evaluate(shielded, facts, '2026-12-04').shielded.join() === '2026-12-03')

// Challenges.
const month = days(1, 30)
check('never the same challenge two days running', month.every((d, i) => i === 0 || challengeFor(d).id !== challengeFor(month[i - 1]).id))
check('every challenge comes up in a month', new Set(month.map((d) => challengeFor(d).id)).size === CHALLENGES.length)
check('a swap gives another one', month.every((d) => challengeFor(d, true).id !== challengeFor(d).id))
check('a nothing-spent day never gets a challenge that needs an entry', month.every((d) => !dailyQuests({ loggedToday: false, noSpendToday: true, today: NO_TODAY, marks: [], day: d }).challenge.needsEntry))
const note = CHALLENGES.find((c) => c.id === 'note')!
check('a note challenge reads today\u2019s entries', note.done({ ...NO_TODAY, noted: true }, []) && !note.done(NO_TODAY, []))
check('sorting needs at least one entry', !CHALLENGES.find((c) => c.id === 'sorted')!.done(NO_TODAY, []))
check('chest XP unchanged without perks', XP_PER_CHEST === 15)

// Battles that show the foe's next move.
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647)
check('never two big hits in a row', Array.from({ length: 500 }, (_, i) => rollIntent('heavy', seeded(i + 1))).every((x) => x !== 'heavy'))
const imp = MONSTERS[0]
const half = () => 0.5
const tb = startBattle(imp, ['peck', 'coin', 'umbrella', 'merienda'], 3, false, { telegraph: true, rng: half })
check('the first move is never a big hit', tb.intents![0] !== 'heavy' && tb.intents!.length === 2)
check('without telegraph there are no intents', startBattle(imp, ['peck'], 3, false).intents === undefined)
const heavy: Battle = { ...tb, intents: ['heavy', 'hit'] }
const lump = heavy.hp - playTurn(heavy, 'peck', 'Pip', half, imp).battle.hp
const plain = heavy.hp - playTurn({ ...tb, intents: ['hit', 'hit'] }, 'peck', 'Pip', half, imp).battle.hp
const braced = heavy.hp - playTurn(heavy, BRACE.id, 'Pip', half, imp).battle.hp
check('a big hit hurts more, and Brace stops most of it', lump > plain && braced < plain / 2, [lump, plain, braced])
check('Brace only in battles that show moves', playTurn({ ...tb, intents: undefined }, BRACE.id, 'Pip', half, imp).steps.length === 0)
const guarding: Battle = { ...tb, intents: ['guard', 'hit'] }
check('a guarding foe takes less', guarding.foeHp - playTurn(guarding, 'coin', 'Pip', half, imp).battle.foeHp < tb.foeHp - playTurn({ ...tb, intents: ['hit', 'hit'] }, 'coin', 'Pip', half, imp).battle.foeHp)
const guarded = startBattle(imp, ['peck'], 3, false, { guard: 99 })
check('the first-hit guard works once', playTurn(guarded, 'peck', 'Pip', half, imp).battle.hp === guarded.hp && playTurn(guarded, 'peck', 'Pip', half, imp).battle.guard === 0)
check('talent HP only on logged days', startBattle(imp, ['peck'], 3, true, { fedHp: 5 }).maxHp - startBattle(imp, ['peck'], 3, true).maxHp === 5 && startBattle(imp, ['peck'], 3, false, { fedHp: 5 }).maxHp === startBattle(imp, ['peck'], 3, false).maxHp)

// Reading the foe wins more than ignoring it, and a logged day with a careful player stays fair.
const worth = (m: Monster) => (c: (typeof CARDS)[number]) => (c.power ?? 0) * (c.hits ?? 1) * (c.kind === m.weak ? 1.5 : c.kind === m.tough ? 0.6 : 1)
const naive = (b: Battle, m: Monster) => {
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (heal && b.hp < b.maxHp * 0.4) return heal.id
  return can.sort((x, y) => worth(m)(y) - worth(m)(x))[0].id
}
const careful = (b: Battle, m: Monster) => {
  const can = Object.keys(b.uses).filter((id) => b.uses[id] > 0).map((id) => cardById(id)!)
  const now = b.intents?.[0]
  const block = can.filter((c) => c.block).sort((x, y) => y.block! - x.block!)[0]
  if (now === 'heavy') return block?.id ?? BRACE.id
  if (!can.length) return FLAP.id
  const heal = can.find((c) => c.heal)
  if (now === 'guard' && heal && b.hp < b.maxHp * 0.7) return heal.id
  if (heal && b.hp < b.maxHp * 0.4 && now !== 'guard') return heal.id
  const atk = can.filter((c) => c.power).sort((x, y) => worth(m)(y) - worth(m)(x))
  if (now === 'guard' && atk.length > 1) return atk[atk.length - 1].id
  return atk[0]?.id ?? can[0].id
}
const winRate = (i: number, chooser: typeof naive, fed: boolean) => {
  const m = MONSTERS[i]
  const pl = { level: m.level, beaten: MONSTERS.slice(0, i).map((x) => x.id), earned: new Set(['budget', 'coin']) }
  const score = (id: string) => (cardById(id)!.heal ? 99 : worth(m)(cardById(id)!))
  const hand = CARDS.filter((c) => ownsCard(c, pl) && c.id !== 'payday').map((c) => c.id).sort((a, b) => score(b) - score(a)).slice(0, 4)
  let wins = 0
  for (let s = 1; s <= 400; s++) {
    const rng = seeded(s * 7919)
    let b = startBattle(m, hand, m.level, fed, { telegraph: true, rng })
    for (let n = 0; b.result === 'on' && n < 200; n++) b = playTurn(b, chooser(b, m), 'Pip', rng, m).battle
    if (b.result === 'won') wins++
  }
  return wins / 400
}
MONSTERS.forEach((m, i) => {
  const smart = winRate(i, careful, true)
  const lazy = winRate(i, naive, true)
  console.log(`     ${m.name}: careful ${(smart * 100).toFixed(0)}%, ignoring moves ${(lazy * 100).toFixed(0)}%`)
  check(`${m.name}: a careful player on a logged day wins most fights`, smart >= 0.75, smart)
  if (i >= 4) check(`${m.name}: reading the foe matters`, smart > lazy, [smart, lazy])
})

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall talent checks passed')
