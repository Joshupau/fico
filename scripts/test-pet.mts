// Gamified pet rules. Run: npx tsx scripts/test-pet.mts
import { CHALLENGES, PAGE_MARKS, challengeFor, dailyQuests } from '../utils/quests'
import { OLD_RULES_UNTIL, XP_PER_CHEST, XP_PER_DAY, XP_PER_WIN_DAY, canSayNoSpend, logDays, noSpendDays, feed, lookBefore, CLOTHES, NO_FACTS, NO_TODAY, evaluate, levelFor, lockText, cleanName, streaks, toggleWear, clothesBetween, owns, type PetRow } from '../utils/pet'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

const pet: PetRow = { id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
const today = '2026-12-21'

// Streaks.
check('no days, no streak', JSON.stringify(streaks([], today)) === '{"streak":0,"best":0}')
check('streak alive until today ends', streaks(['2026-12-19', '2026-12-20'], today).streak === 2)
check('today counts', streaks(['2026-12-19', '2026-12-20', '2026-12-21'], today).streak === 3)
check('a missed day resets the streak, not the best', JSON.stringify(streaks(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-20'], today)) === '{"streak":1,"best":4}')
check('duplicate days count once', streaks(['2026-12-21', '2026-12-21'], today).streak === 1)
check('across a month end', streaks(['2026-11-30', '2026-12-01'], '2026-12-01').streak === 2)

// A fresh egg.
const fresh = evaluate(pet, NO_FACTS, today)
check('fresh pet: level 1 egg, 0 XP', fresh.level === 1 && fresh.look === 'egg' && fresh.xp === 0, fresh)

// First day: 10 + 30 (first day logged).
const day1 = evaluate(pet, { ...NO_FACTS, loggedDays: [today] }, today)
check('first logged day gives 40 XP', day1.xp === 40 && day1.fresh.join() === 'firstlog', day1)

// Naming and dressing count.
const named = evaluate({ ...pet, name: 'Pip', wearing: ['beanie'] }, { ...NO_FACTS, loggedDays: [today] }, today)
check('naming + outfit: 90 XP, level 2', named.xp === 90 && named.level === 2, named)

// Earned stays earned even when the facts change.
const kept = evaluate({ ...pet, earned: { budget: '2026-12-02', coin: '2026-12-02' } }, NO_FACTS, today)
check('an achievement and a trophy from before the new rules keep their XP', kept.xp === 140 && kept.fresh.length === 0, kept)

// Trophies.
const rich = evaluate(pet, { ...NO_FACTS, hasIncome: true, walletCount: 3, savedTotal: 100_000 }, today)
check('money milestones give badges, no XP', rich.xp === 0 && rich.level === 1 && rich.trophyCount === 3, rich)
const newTrophies = evaluate({ ...pet, earned: Object.fromEntries(['coin', 'chest', 'peacock'].map((k) => [k, OLD_RULES_UNTIL])) }, NO_FACTS, today)
check('trophies saved under the new rules give no XP', newTrophies.xp === 0 && newTrophies.trophyCount === 3, newTrophies)
const TEN = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
const poor = evaluate(pet, { ...NO_FACTS, loggedDays: TEN }, today)
const wealthy = evaluate(pet, { ...NO_FACTS, loggedDays: TEN, hasIncome: true, walletCount: 9, savedTotal: 9_000_000, goalReached: true, safetyNetFilled: true, debtCleared: true, netWorthHigh: true, allGoalsDone: true }, today)
check('same habits, same level, however much money', poor.xp === wealthy.xp && poor.level === wealthy.level, [poor.xp, wealthy.xp])

// Faked entries don't pay.
const e = (made: string, dated: string | null = made) => ({ made, dated })
check('many entries in a day count once', logDays(Array.from({ length: 50 }, () => e(today))).length === 1)
check('a late entry fills its day', logDays([e('2026-12-21', '2026-12-19')]).sort().join() === '2026-12-19,2026-12-21')
check('a streak cannot be typed in afterwards', streaks(logDays(Array.from({ length: 30 }, (_, i) => e(today, `2026-11-${String(i + 1).padStart(2, '0')}`))), today).best === 1)
check('dates in the future count for today only', logDays([e('2026-12-21', '2026-12-25')]).join() === '2026-12-21')
const NEW = '2026-12-28'
const idle = evaluate({ ...pet, earned: { [`win:${NEW}`]: NEW, [`quest:${NEW}`]: NEW } }, NO_FACTS, NEW)
check('playing without logging gives no daily XP', idle.xp === 0 && !idle.dayCounted, idle)
const later = evaluate({ ...pet, earned: { [`win:${NEW}`]: NEW, firstlog: NEW } }, { ...NO_FACTS, loggedDays: [NEW] }, NEW)
check('logging later that day brings the win XP back', later.xp === XP_PER_DAY + 30 + XP_PER_WIN_DAY, later)
check('a clean budget needs a logged week', !evaluate(pet, { ...NO_FACTS, budgetWeekClean: true }, today).earned.has('under') && evaluate(pet, { ...NO_FACTS, budgetWeekClean: true, loggedDays: ['2026-12-18', '2026-12-19', '2026-12-20'] }, today).earned.has('under'))

// A day with nothing spent is fine.
const none = (...days: string[]) => Object.fromEntries(days.map((d) => [`none:${d}`, d]))
const frugal = evaluate({ ...pet, earned: none(today) }, { ...NO_FACTS, activeDays: ['2026-12-19', '2026-12-20'] }, today)
check('nothing spent pays like an entry and keeps the streak', frugal.xp === XP_PER_DAY && frugal.streak === 2 && frugal.dayCounted, frugal)
check('a run goes on across a day with nothing spent', JSON.stringify(streaks(['2026-12-18', '2026-12-19', '2026-12-21'], today, ['2026-12-20'])) === '{"streak":3,"best":3}')
check('only saying nothing was spent is no streak', streaks([], today, ['2026-12-20', '2026-12-21']).streak === 0)
const five = none('2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19')
check('four of those in seven days at most', noSpendDays(five).length === 4 && !canSayNoSpend(none('2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'), today) && canSayNoSpend(none('2026-12-14', '2026-12-16', '2026-12-17', '2026-12-18'), today))

// Streak achievements count the best run since the pet arrived.
const run = Array.from({ length: 7 }, (_, i) => `2026-12-0${i + 1}`)
const week = evaluate(pet, { ...NO_FACTS, loggedDays: run }, today)
check('7 days logged: s3 + s7 + firstlog + 70', week.xp === 70 + 30 + 30 + 60 && week.streak === 0 && week.best === 7, week)

// The streak also counts days from before the pet arrived (the user's real logging), without adding
// those days as XP. This was the "streak stuck at 0" bug: only post-pet days were read.
const before = evaluate({ ...pet, createdAt: '2026-12-21T09:00:00Z' }, { ...NO_FACTS, loggedDays: [], activeDays: ['2026-12-18', '2026-12-19', '2026-12-20'] }, today)
check('history keeps the streak alive', before.streak === 3 && before.best === 3, before)
check('history days give no day XP', before.days === 0, before)
const mixed = evaluate(pet, { ...NO_FACTS, loggedDays: ['2026-12-21'], activeDays: ['2026-12-19', '2026-12-20'] }, today)
check('pet days and history join into one run', mixed.streak === 3, mixed)

// Levels.
check('levels', levelFor(0) === 1 && levelFor(49) === 1 && levelFor(50) === 2 && levelFor(1650) === 12 && levelFor(99999) === 12)
const maxed = evaluate({ ...pet, earned: Object.fromEntries(['d10', 'd25', 'coin', 'wallet', 'piggy', 'shield', 'card', 'growth', 'chest', 'peacock', 's30', 's14', 's7', 's3', 'under', 'budget', 'bill', 'ask', 'named', 'dressed', 'firstlog'].map((k) => [k, today])) }, { ...NO_FACTS, loggedDays: Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`) }, today)
check('max level shows 100%', maxed.isMax && maxed.pct === 100, maxed)

// Feeding: the first log of a day fills the bar, later ones leave it.
check('first log fills by its share of the level', JSON.stringify(feed({ pct: 40, levelSpan: 50, isMax: false }, false)) === '{"gain":10,"from":40,"to":60}')
check('second log of the day earns nothing', JSON.stringify(feed({ pct: 40, levelSpan: 50, isMax: false }, true)) === '{"gain":0,"from":40,"to":40}')
check('the bar stops at full', feed({ pct: 95, levelSpan: 50, isMax: false }, false).to === 100)
check('max level keeps a full bar', feed({ pct: 100, levelSpan: 0, isMax: true }, false).to === 100)
check('shape before', lookBefore('egg') === null && lookBefore('young') === 'chick' && lookBefore('peacock') === 'young')

// Daily quests: log something, then the day's challenge.
const look = CHALLENGES.find((c) => !c.needsEntry)!
const lookDay = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`).find((d) => challengeFor(d).id === look.id)!
const q = (o: Partial<Parameters<typeof dailyQuests>[0]>) => dailyQuests({ loggedToday: false, noSpendToday: false, today: NO_TODAY, marks: [], day: lookDay, ...o })
const q0 = q({})
check('two quests, none done', q0.quests.length === 2 && !q0.allDone && q0.quests.every((x) => !x.done))
check('nothing spent counts as logged', q({ noSpendToday: true }).quests[0].done)
const mark = PAGE_MARKS[look.href!]
check('both open the chest', q({ loggedToday: true, marks: [mark] }).allDone && !q({ loggedToday: true }).allDone, look)
const chest = evaluate({ ...pet, earned: { [`quest:${today}`]: today, 'quest:bad': today } }, NO_FACTS, today)
check('the chest pays once a day', chest.xp === XP_PER_CHEST && chest.chestToday && chest.fresh.length === 0, chest)

// Clothes.
check('30 clothes, 12 season outfits and 2 tower pieces, in five slots', CLOTHES.length === 44 && CLOTHES.filter((c) => c.season).length === 12 && CLOTHES.filter((c) => c.tower).length === 2 && new Set(CLOTHES.map((c) => c.slot)).size === 5)
check('two pieces per level 2-8', [2, 3, 4, 5, 6, 7, 8].every((l) => CLOTHES.filter((c) => c.level === l).length === 2))
check('one item per slot', toggleWear(['beanie', 'scarf'], 'cap').join() === 'scarf,cap')
check('tap again takes it off', toggleWear(['beanie'], 'beanie').length === 0)
check('locked pieces are not worn', evaluate({ ...pet, wearing: ['crown', 'beanie'] }, NO_FACTS, today).wearing.join() === 'beanie')
check('crown unlocks with the 100k trophy', owns(CLOTHES.find((c) => c.id === 'crown')!, 1, new Set(['chest'])))
check('lock labels', lockText(CLOTHES.find((c) => c.id === 'raincoat')!) === 'Set a budget' && lockText(CLOTHES.find((c) => c.id === 'gown')!) === 'Every goal trophy')
check('clothes between levels 2 and 4', clothesBetween(2, 4).map((c) => c.id).join() === 'cap,sundress,bandana,tutu')

// Friends.
check('a friend earns the friend achievement', evaluate(pet, { ...NO_FACTS, friendCount: 1 }, today).fresh.includes('friend'))
check('a referral unlocks the Friendship scarf', owns(CLOTHES.find((c) => c.id === 'friendscarf')!, 1, evaluate(pet, { ...NO_FACTS, referred: true }, today).earned))
check('no friends, no scarf', !evaluate(pet, NO_FACTS, today).earned.has('invite'))

// Names.
check('names are trimmed and capped', cleanName('  Mr   Fluffy  Feathers  ') === 'Mr Fluffy Feat' && cleanName('   ') === '')

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall pet checks passed')
