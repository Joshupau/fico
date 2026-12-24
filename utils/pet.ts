// Gamified Fico: a pet that levels up from what you already do in the app. Pure rules, no I/O, so
// scripts/test-pet.mts can check them. Design source: Joshupau/Skills-Mods showcase/fico-gamified.html.
//
// Two rules from the user hold everywhere (2026-12-23): strength comes from levels, never from having
// more money, and faked entries must not pay off. So:
// - XP and battle cards never read an amount, and trophies for money milestones give a badge and
//   clothes only: no XP, no cards.
// - a day pays the same once, however many entries it has, and "nothing spent" pays the same as an
//   entry, so there is never a reason to make one up.
// - a day counts by when the entry was made. A late entry can fill a day up to LATE_DAYS back.
//
// XP is worked out again on every read, never stored as a number:
// - each day with a real log (or "nothing spent") after the pet arrived: +10
// - small achievements (name your pet, set a budget, streaks, days logged...): +20 to +200
// - card battles (utils/battle.ts): +25 for each monster beaten, +10 for the first win of a logged day
// - the daily quest chest (utils/quests.ts): +15 once a logged day
// Achievements and trophies are remembered once earned (the `earned` map on the pets row), so
// deleting a budget or spending from a goal never takes XP, a level or clothes away. Missing a day
// only resets the streak.

import { NO_PERKS, perksOf, shieldDays, talentById, talentPoints, takenTalents } from './talents'

export type Look = 'egg' | 'chick' | 'young' | 'peacock'
export type Slot = 'head' | 'face' | 'neck' | 'body' | 'back'

/** XP needed to reach each level (index 0 = level 1). */
export const LEVELS = [0, 50, 120, 210, 320, 450, 600, 770, 960, 1170, 1400, 1650]
export const MAX_LEVEL = LEVELS.length
export const XP_PER_DAY = 10
/**
 * Until this day trophies paid +100 XP, and wins and chests paid on days without a log. What was earned
 * under those rules is kept, so nobody drops a level.
 */
export const OLD_RULES_UNTIL = '2026-12-24'
const OLD_XP_PER_TROPHY = 100
/** How many days late an entry can be and still count for the day it is dated. */
export const LATE_DAYS = 3
/** "Nothing spent" days that count in any seven, so most of a week is still real logging. */
export const NO_SPEND_PER_WEEK = 4
/** Once per monster, and once a day for the first win. */
export const XP_PER_MONSTER = 25
export const XP_PER_WIN_DAY = 10
/** The chest behind the day's quests, once a day. */
export const XP_PER_CHEST = 15
/** A boss beaten for the first time (utils/bosses.ts). */
export const XP_PER_BOSS = 40
/** First win over the monster of the day (utils/daily-foe.ts), once a day, on a counted day only. */
export const XP_PER_DAILY = 20
/** The weekly world boss (utils/world-boss.ts): a week helped, and more when it fell. Paid on its Sunday. */
export const XP_PER_WORLD_WEEK = 20
export const XP_PER_WORLD_WIN = 20
export const NAME_MAX = 14

export const lookFor = (level: number): Look => (level >= 9 ? 'peacock' : level >= 6 ? 'young' : level >= 3 ? 'chick' : 'egg')
/** The shape before this one, or null for the egg. */
export const lookBefore = (look: Look): Look | null => ({ egg: null, chick: 'egg', young: 'chick', peacock: 'young' } as const)[look]
export const LOOK_NAME: Record<Look, string> = { egg: 'Egg', chick: 'Chick', young: 'Young peacock', peacock: 'Peacock' }

export const SLOTS: Record<Slot, string> = { head: 'Head', face: 'Face', neck: 'Neck', body: 'Body', back: 'Back' }

export interface Clothing {
  id: string
  name: string
  em: string
  slot: Slot
  start?: boolean
  level?: number
  ach?: AchievementId
  trophy?: TrophyId
  /** A season boss (utils/seasons.ts) gives it with its first win, and the month it is fought in. */
  season?: { boss: string; month: string }
  /** Given on this floor of the endless tower (utils/tower.ts TOWER_REWARDS). */
  tower?: number
}

/** Every piece, and what unlocks it. Two pieces per level from 2 to 8. Ids match pixel-fico's dress(). */
export const CLOTHES: Clothing[] = [
  { id: 'beanie', name: 'Beanie', em: '🧶', slot: 'head', start: true },
  { id: 'scarf', name: 'Scarf', em: '🧣', slot: 'neck', start: true },
  { id: 'glasses', name: 'Glasses', em: '👓', slot: 'face', level: 2 },
  { id: 'hairbow', name: 'Hair bow', em: '🎀', slot: 'head', level: 2 },
  { id: 'cap', name: 'Cap', em: '🧢', slot: 'head', level: 3 },
  { id: 'sundress', name: 'Sundress', em: '👗', slot: 'body', level: 3 },
  { id: 'bandana', name: 'Bandana', em: '🩵', slot: 'neck', level: 4 },
  { id: 'tutu', name: 'Tutu', em: '🩰', slot: 'body', level: 4 },
  { id: 'headphones', name: 'Headphones', em: '🎧', slot: 'head', level: 5 },
  { id: 'party', name: 'Party hat', em: '🥳', slot: 'head', level: 5 },
  { id: 'flowers', name: 'Flower crown', em: '🌸', slot: 'head', level: 6 },
  { id: 'pearls', name: 'Pearls', em: '📿', slot: 'neck', level: 6 },
  { id: 'backpack', name: 'Backpack', em: '🎒', slot: 'back', level: 7 },
  { id: 'barong', name: 'Barong', em: '👔', slot: 'body', level: 7 },
  { id: 'shades', name: 'Shades', em: '🕶️', slot: 'face', level: 8 },
  { id: 'lei', name: 'Flower lei', em: '🌺', slot: 'neck', level: 8 },
  { id: 'hearts', name: 'Heart shades', em: '😍', slot: 'face', level: 9 },
  { id: 'tophat', name: 'Top hat', em: '🎩', slot: 'head', level: 10 },
  { id: 'wizard', name: 'Wizard hat', em: '🪄', slot: 'head', level: 11 },
  { id: 'bowtie', name: 'Bow tie', em: '🤵', slot: 'neck', ach: 's3' },
  { id: 'medal', name: 'Medal', em: '🏅', slot: 'neck', ach: 's7' },
  { id: 'cape', name: 'Cape', em: '🦸', slot: 'back', ach: 's14' },
  { id: 'santa', name: 'Santa hat', em: '🎅', slot: 'head', ach: 's30' },
  { id: 'raincoat', name: 'Raincoat', em: '☔', slot: 'body', ach: 'budget' },
  { id: 'sweater', name: 'Holiday sweater', em: '🎄', slot: 'body', ach: 'under' },
  { id: 'monocle', name: 'Monocle', em: '🧐', slot: 'face', trophy: 'growth' },
  { id: 'crown', name: 'Crown', em: '👑', slot: 'head', trophy: 'chest' },
  { id: 'wings', name: 'Angel wings', em: '😇', slot: 'back', trophy: 'shield' },
  { id: 'gown', name: 'Ball gown', em: '💃', slot: 'body', trophy: 'peacock' },
  { id: 'friendscarf', name: 'Friendship scarf', em: '🤝', slot: 'neck', ach: 'invite' },
  // From the endless tower's reward floors.
  { id: 'helm', name: 'Knight helm', em: '⛑️', slot: 'head', tower: 25 },
  { id: 'banner', name: 'Tower banner', em: '🚩', slot: 'back', tower: 45 },
  // One per monthly season, from that season's boss.
  { id: 'sparkles', name: 'Sparkle specs', em: '🎆', slot: 'face', season: { boss: 'wraith', month: 'January' } },
  { id: 'locket', name: 'Heart locket', em: '💝', slot: 'neck', season: { boss: 'cupid', month: 'February' } },
  { id: 'blossompin', name: 'Blossom pin', em: '💮', slot: 'head', season: { boss: 'bloom', month: 'March' } },
  { id: 'strawhat', name: 'Straw hat', em: '👒', slot: 'head', season: { boss: 'gull', month: 'April' } },
  { id: 'banderitas', name: 'Fiesta flags', em: '🎏', slot: 'neck', season: { boss: 'pinata', month: 'May' } },
  { id: 'froghood', name: 'Frog hood', em: '🐸', slot: 'head', season: { boss: 'kraken', month: 'June' } },
  { id: 'kite', name: 'Kite', em: '🪁', slot: 'back', season: { boss: 'gale', month: 'July' } },
  { id: 'visor', name: 'Arcade visor', em: '🥽', slot: 'face', season: { boss: 'gremlin', month: 'August' } },
  { id: 'parol', name: 'Star lantern', em: '⭐', slot: 'back', season: { boss: 'elf', month: 'September' } },
  { id: 'batwings', name: 'Bat wings', em: '🦇', slot: 'back', season: { boss: 'ghost', month: 'October' } },
  { id: 'leafcrown', name: 'Leaf crown', em: '🍂', slot: 'head', season: { boss: 'fox', month: 'November' } },
  { id: 'antlers', name: 'Reindeer antlers', em: '🦌', slot: 'head', season: { boss: 'yeti', month: 'December' } },
]

/** Pet colors, all free. A choice is kept in `wearing` as "color:rose"; blue is the default and is not stored. */
export const PET_COLORS = [
  { id: 'blue', name: 'Blue', body: '#0066CC', accent: '#00D9CC' },
  { id: 'ruby', name: 'Ruby', body: '#CF2F45', accent: '#FFC94A' },
  { id: 'rose', name: 'Rose', body: '#E8649A', accent: '#F7E6EC' },
  { id: 'mint', name: 'Mint', body: '#27A567', accent: '#CBE84F' },
  { id: 'violet', name: 'Violet', body: '#7F4BD8', accent: '#F593CC' },
  { id: 'gold', name: 'Gold', body: '#E8A321', accent: '#2CBFC4' },
  { id: 'snow', name: 'Snow', body: '#D3DDE8', accent: '#74C4F2' },
  { id: 'storm', name: 'Storm', body: '#66738C', accent: '#FFD12E' },
  // Found, not free: a boss's color comes with its first win (utils/bosses.ts), raid colors from raids.
  { id: 'clay', name: 'Clay', body: '#B8613A', accent: '#F2D3A0', from: 'boss:golem' },
  { id: 'moss', name: 'Moss', body: '#4F7A2E', accent: '#E3B341', from: 'boss:ogre' },
  { id: 'abyss', name: 'Abyss', body: '#163B6E', accent: '#5CF2D6', from: 'boss:leech' },
  { id: 'onyx', name: 'Onyx', body: '#2A2533', accent: '#E04B5A', from: 'boss:colossus' },
  { id: 'aurora', name: 'Aurora', body: '#2BB3A0', accent: '#C78BFF', from: 'loot:aurora' },
  { id: 'sunset', name: 'Sunset', body: '#F0703C', accent: '#FFD36B', from: 'loot:sunset' },
  { id: 'starlight', name: 'Starlight', body: '#22205C', accent: '#FFE27A', from: 'loot:starlight' },
  { id: 'granite', name: 'Granite', body: '#7C8794', accent: '#E9C46A', from: 'tower:15' },
  { id: 'beacon', name: 'Beacon', body: '#0F5E63', accent: '#FFB347', from: 'tower:35' },
] as const
export type PetColor = (typeof PET_COLORS)[number]['id']

/** Free colors, or a found one whose boss win or loot is in `earned`. */
export const ownsColor = (id: string, earned: Record<string, string>) => {
  const c = PET_COLORS.find((x) => x.id === id)
  return !!c && (!('from' in c) || c.from in earned)
}
/** How to find a color that isn't owned yet, for its lock label. */
export const colorLock = (id: string): string | null => {
  const c = PET_COLORS.find((x) => x.id === id)
  if (!c || !('from' in c)) return null
  if (c.from.startsWith('tower:')) return `Tower floor ${c.from.slice(6)}`
  return c.from.startsWith('boss:') ? 'Beat a boss' : c.id === 'starlight' ? 'Beat a world boss' : 'Win a raid'
}

export const colorOf = (wearing: string[]): PetColor => PET_COLORS.find((c) => wearing.includes(`color:${c.id}`))?.id ?? 'blue'
/** The `wearing` list to save for these clothes in this color, keeping the sub pet that follows (utils/sub-pets.ts). */
export const outfit = (clothes: string[], color: PetColor, buddy: string | null = null, ride: string | null = null): string[] => [
  ...clothes.filter((id) => !id.startsWith('color:') && !id.startsWith('buddy:') && !id.startsWith('ride:')),
  ...(color === 'blue' ? [] : [`color:${color}`]),
  ...(buddy ? [buddy] : []),
  ...(ride ? [ride] : []),
]
/** The `buddy:` entry in `wearing` when that sub pet is still owned (`sub:<id>` in earned), else null. */
const ownedBuddy = (wearing: string[], earned: Record<string, string>) =>
  wearing.find((w) => w.startsWith('buddy:') && `sub:${w.slice(6)}` in earned) ?? null
/** The `ride:` entry in `wearing` when that mount is still owned (`mount:<id>` in earned), else null. */
const ownedRide = (wearing: string[], earned: Record<string, string>) =>
  wearing.find((w) => w.startsWith('ride:') && `mount:${w.slice(5)}` in earned) ?? null

export type AchievementId = 'named' | 'dressed' | 'firstlog' | 'budget' | 'bill' | 'ask' | 'under' | 's3' | 's7' | 's14' | 's30' | 'd10' | 'd25' | 'd50' | 'd100' | 'friend' | 'invite'

export interface Achievement {
  id: AchievementId
  em: string
  name: string
  /** Shorter name for wardrobe lock labels. */
  short?: string
  xp: number
  how: string
  streak?: number
  /** Days logged in all, with no need for a row. */
  days?: number
  /** Where to go to earn it. */
  href?: string
}

/** Small things, most of them doable while Fico is still an egg. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'named', em: '✏️', name: 'Name your pet', xp: 30, how: 'Tap the bubble above your pet' },
  { id: 'dressed', em: '👕', name: 'First outfit', xp: 20, how: 'Put on any piece of clothing', href: '/pet/dress' },
  { id: 'firstlog', em: '📝', name: 'First day logged', xp: 30, how: 'Log a day\u2019s spending' },
  { id: 'budget', em: '📊', name: 'Set a monthly budget', short: 'Set a budget', xp: 40, how: 'Pick a limit for one category', href: '/budgets' },
  { id: 'bill', em: '🔔', name: 'Add a bill reminder', xp: 30, how: 'Never miss a due date', href: '/bills' },
  { id: 'ask', em: '💬', name: 'Ask Fico a question', xp: 20, how: 'Try the chat once', href: '/chat' },
  { id: 'under', em: '🎯', name: 'Under budget for a week', short: 'Week under budget', xp: 50, how: 'Seven days inside your budget' },
  { id: 's3', em: '🔥', name: '3-day streak', xp: 30, how: 'Log 3 days in a row', streak: 3 },
  { id: 's7', em: '🔥', name: '7-day streak', xp: 60, how: 'Log 7 days in a row', streak: 7 },
  { id: 's14', em: '🔥', name: '14-day streak', xp: 100, how: 'Log 14 days in a row', streak: 14 },
  { id: 's30', em: '🔥', name: '30-day streak', xp: 200, how: 'Log 30 days in a row', streak: 30 },
  { id: 'd10', em: '📒', name: '10 days logged', xp: 40, how: 'Any 10 days, no need for a row', days: 10 },
  { id: 'd25', em: '📚', name: '25 days logged', xp: 80, how: 'Any 25 days, no need for a row', days: 25 },
  { id: 'd50', em: '📅', name: '50 days logged', xp: 120, how: 'Any 50 days, no need for a row', days: 50 },
  { id: 'd100', em: '💯', name: '100 days logged', xp: 200, how: 'Any 100 days, no need for a row', days: 100 },
  { id: 'friend', em: '👋', name: 'Add a friend', xp: 30, how: 'Share your friend code', href: '/pet/friends' },
  // Both people get it: the one who shared the link and the one who joined with it.
  { id: 'invite', em: '🤝', name: 'Invite a friend', short: 'Invite a friend', xp: 100, how: 'A friend joins Fico with your link', href: '/pet/friends' },
]

export type TrophyId = 'coin' | 'wallet' | 'piggy' | 'shield' | 'card' | 'growth' | 'chest' | 'peacock'

export interface Trophy {
  id: TrophyId
  name: string
  how: string
  /** Pop-up title and message when it is earned. */
  title: string
  message: string
}

/** Real money milestones. They give a badge and sometimes clothes, never XP or cards. The id is also the pixel piece drawn on the shelf. */
export const TROPHIES: Trophy[] = [
  { id: 'coin', name: 'First income', how: 'Log your first income', title: 'First income logged!', message: 'Fico can now show where your money comes from.' },
  { id: 'wallet', name: 'Three wallets', how: 'Set up 3 wallets', title: 'Three wallets set up', message: 'Cash, bank and e-wallet are all in one place now.' },
  { id: 'piggy', name: 'Goal reached', how: 'Finish a savings goal', title: 'A goal is fully saved!', message: 'You reached a savings goal. That takes patience.' },
  { id: 'shield', name: 'Safety net', how: 'Fill your emergency fund', title: 'Safety net filled', message: 'Your emergency fund reached its target. You\u2019re covered if income stops.' },
  { id: 'card', name: 'Debt cleared', how: 'Pay off a debt', title: 'A debt is paid off!', message: 'No more payments or interest on it.' },
  { id: 'growth', name: 'New high', how: 'Reach a net-worth high', title: 'Net worth at a new high', message: 'What you own minus what you owe is higher than ever.' },
  { id: 'chest', name: '₱100k saved', how: 'Save ₱100,000 in total', title: '₱100,000 saved', message: 'Across your goals, you\u2019ve set aside six figures.' },
  { id: 'peacock', name: 'Every goal', how: 'Finish every goal', title: 'Every goal finished!', message: 'All your savings goals are complete. Fico is proud of you.' },
]

/** What each level adds besides clothes, for the level map. */
export const GROW: Record<number, [string, string]> = {
  1: ['🥚', 'Your egg arrives'],
  3: ['🐣', 'Hatches into a chick'],
  6: ['🪶', 'Grows tail feathers'],
  9: ['🦚', 'Opens the full fan'],
  12: ['✨', 'Gold name'],
}

export const NAME_IDEAS = ['Pip', 'Mango', 'Piso', 'Kiko']

/** What the app knows right now, read from tables the user already fills in. */
export interface PetFacts {
  /** Local days (yyyy-MM-dd) with a transaction entered (see logDays) since the pet arrived. */
  loggedDays: string[]
  /**
   * The same from all history. Streaks come from these, so a run that began before the pet arrived
   * still counts.
   */
  activeDays: string[]
  hasIncome: boolean
  walletCount: number
  hasBudget: boolean
  /** A budget has run for 7+ days and none is over its limit. */
  budgetWeekClean: boolean
  hasBillReminder: boolean
  askedChat: boolean
  goalReached: boolean
  safetyNetFilled: boolean
  debtCleared: boolean
  netWorthHigh: boolean
  savedTotal: number
  allGoalsDone: boolean
  /** Accepted friends (server only; 0 offline). */
  friendCount: number
  /** Someone joined with my invite link, or I joined with theirs. */
  referred: boolean
  /** A savings goal is set up (opens the Saver branch of the talent tree). */
  hasGoal: boolean
  /** What was entered today, for the day's challenge (utils/quests.ts). Never an amount. */
  today: TodayFacts
}

export interface TodayFacts {
  /** An entry made today has a note. */
  noted: boolean
  /** An entry was made before noon. */
  early: boolean
  /** Income and expenses made today, and how many of them have no category. */
  entries: number
  uncategorized: number
}
export const NO_TODAY: TodayFacts = { noted: false, early: false, entries: 0, uncategorized: 0 }

export const NO_FACTS: PetFacts = {
  loggedDays: [],
  activeDays: [],
  hasIncome: false,
  walletCount: 0,
  hasBudget: false,
  budgetWeekClean: false,
  hasBillReminder: false,
  askedChat: false,
  goalReached: false,
  safetyNetFilled: false,
  debtCleared: false,
  netWorthHigh: false,
  savedTotal: 0,
  allGoalsDone: false,
  friendCount: 0,
  referred: false,
  hasGoal: false,
  today: NO_TODAY,
}

export interface PetRow {
  id: string
  name: string
  wearing: string[]
  /** Achievement and trophy ids, each with the day it was earned. */
  earned: Record<string, string>
  /** Highest level already celebrated, so each level-up pop-up shows once. */
  levelSeen: number
  createdAt: string
}

const DAY_MS = 86_400_000
const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY_MS)

/**
 * The days a list of entries counts for: the day each was made, plus the day it is dated when that is at
 * most LATE_DAYS earlier. Older dates don't fill old days, so a streak can't be typed in afterwards.
 */
export function logDays(entries: { made: string; dated: string | null }[]): string[] {
  const out = new Set<string>()
  for (const { made, dated } of entries) {
    out.add(made)
    if (!dated) continue
    const late = dayNum(made) - dayNum(dated)
    if (late > 0 && late <= LATE_DAYS) out.add(dated)
  }
  return [...out]
}

const NO_SPEND = /^none:(\d{4}-\d\d-\d\d)$/
/** "Nothing spent" days that count, oldest first: at most NO_SPEND_PER_WEEK in any seven. */
export function noSpendDays(earned: Record<string, string>, perWeek = NO_SPEND_PER_WEEK + perksOf(earned).restDays): string[] {
  const kept: string[] = []
  for (const day of Object.keys(earned).flatMap((k) => NO_SPEND.exec(k)?.[1] ?? []).sort()) {
    if (kept.filter((d) => dayNum(day) - dayNum(d) < 7).length < perWeek) kept.push(day)
  }
  return kept
}
/** Whether "nothing spent" can still be said for this day. */
export const canSayNoSpend = (earned: Record<string, string>, today: string) => noSpendDays({ ...earned, [`none:${today}`]: today }).includes(today)

/**
 * Current streak (alive until today ends, so it counts from yesterday when today isn't logged yet) and
 * best run. `rest` days (nothing spent) keep a run going without adding to it.
 */
export function streaks(days: string[], today: string, rest: string[] = []): { streak: number; best: number } {
  const set = new Set(days.map(dayNum))
  const kept = new Set(rest.map(dayNum))
  const nums = [...set].sort((a, b) => a - b)
  let best = 0
  let run = 0
  for (let i = 0; i < nums.length; i++) {
    let from = nums[i] - 1
    while (!set.has(from) && kept.has(from)) from--
    run = i > 0 && nums[i - 1] === from ? run + 1 : 1
    best = Math.max(best, run)
  }
  let at = dayNum(today)
  if (!set.has(at) && !kept.has(at)) at -= 1
  let streak = 0
  while (set.has(at) || kept.has(at)) {
    if (set.has(at)) streak++
    at--
  }
  return { streak, best }
}

export const levelFor = (xp: number) => LEVELS.filter((t) => xp >= t).length

/** Achievements and trophies the facts satisfy right now. */
export function satisfied(pet: Pick<PetRow, 'name' | 'wearing'>, facts: PetFacts, best: number, today: string): Set<string> {
  const out = new Set<string>()
  if (pet.name.trim()) out.add('named')
  if (pet.wearing.some((id) => !id.startsWith('color:') && !id.startsWith('buddy:') && !id.startsWith('ride:'))) out.add('dressed')
  if (facts.loggedDays.length > 0) out.add('firstlog')
  if (facts.hasBudget) out.add('budget')
  if (facts.hasBillReminder) out.add('bill')
  if (facts.askedChat) out.add('ask')
  // Staying inside a budget only means something in a week that was logged.
  if (facts.budgetWeekClean && facts.loggedDays.filter((d) => dayNum(today) - dayNum(d) < 7).length >= 3) out.add('under')
  if (facts.friendCount > 0) out.add('friend')
  if (facts.referred) out.add('invite')
  const days = new Set(facts.loggedDays).size
  for (const a of ACHIEVEMENTS) if ((a.streak && best >= a.streak) || (a.days && days >= a.days)) out.add(a.id)
  if (facts.hasIncome) out.add('coin')
  if (facts.walletCount >= 3) out.add('wallet')
  if (facts.goalReached) out.add('piggy')
  if (facts.safetyNetFilled) out.add('shield')
  if (facts.debtCleared) out.add('card')
  if (facts.netWorthHigh) out.add('growth')
  if (facts.savedTotal >= 100_000) out.add('chest')
  if (facts.allGoalsDone) out.add('peacock')
  return out
}

export interface PetState {
  name: string
  xp: number
  level: number
  look: Look
  /** XP into this level and needed for the next (0 at max level). */
  intoLevel: number
  levelSpan: number
  pct: number
  isMax: boolean
  streak: number
  best: number
  days: number
  /** Today already gave its XP: something is logged, or nothing was spent. */
  dayCounted: boolean
  /** "Nothing spent" days that count. */
  noSpend: string[]
  earned: Set<string>
  /** Earned now but not saved on the pets row yet: save them, then celebrate. */
  fresh: string[]
  /** Clothes only. */
  wearing: string[]
  color: PetColor
  /** The sub pet that follows, as its `buddy:` entry (utils/sub-pets.ts buddyOf reads it), or null. */
  buddy: string | null
  /** The mount being ridden, as its `ride:` entry (utils/mounts.ts rideOf reads it), or null. */
  ride: string | null
  /** What to draw: the clothes, the color, the follower and the mount. Pass this to PixelPet's `wear`. */
  drawn: string[]
  /** Ids of the monsters beaten so far (utils/battle.ts). */
  beaten: string[]
  /** Bosses beaten (utils/bosses.ts). */
  bosses: string[]
  /** Pet colors that can be picked: the free ones and the ones found. */
  colors: string[]
  /** Loot found (utils/loot.ts), by id. */
  loot: string[]
  /** The day's first battle win already counted. */
  wonToday: boolean
  /** Today's quest chest is open. */
  chestToday: boolean
  /** Today's monster of the day is beaten (utils/daily-foe.ts). */
  dailyToday: boolean
  /** Monster of the day wins on counted days, all time. */
  dailyWins: number
  trophyCount: number
  achievementCount: number
  /** Talent tree points (utils/talents.ts). */
  talent: { total: number; spent: number; free: number }
  /** Every taken perk added up. */
  perks: typeof NO_PERKS
  /** Days the streak shield covered. */
  shielded: string[]
}

const TROPHY_IDS = new Set<string>(TROPHIES.map((t) => t.id))
const ACH_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id as string, a]))

export function evaluate(pet: PetRow, facts: PetFacts, today: string): PetState {
  const perks = perksOf(pet.earned)
  const noSpend = noSpendDays(pet.earned)
  const shieldFrom = pet.earned['talent:s5']
  const shielded = perks.shield && shieldFrom ? shieldDays([...facts.loggedDays, ...facts.activeDays, ...noSpend], today, shieldFrom) : []
  const { streak, best } = streaks([...facts.loggedDays, ...facts.activeDays], today, [...noSpend, ...shielded])
  const now = satisfied(pet, facts, best, today)
  const earned = new Set<string>([...Object.keys(pet.earned).filter((k) => TROPHY_IDS.has(k) || ACH_BY_ID.has(k)), ...now])
  // Season outfits are owned through the season boss's first win, tower outfits through their floor.
  const withBosses = new Set([...earned, ...Object.keys(pet.earned).filter((k) => k.startsWith('boss:') || k.startsWith('tower:'))])
  const fresh = [...now].filter((k) => !(k in pet.earned))
  const days = new Set(facts.loggedDays).size
  const real = new Set([...facts.loggedDays, ...noSpend])
  let xp = real.size * XP_PER_DAY
  // Battles: a monster beaten for the first time, and the first win of each logged day.
  const beaten = Object.keys(pet.earned).filter((k) => k.startsWith('beat:')).map((k) => k.slice(5))
  xp += beaten.length * XP_PER_MONSTER
  const bosses = Object.keys(pet.earned).filter((k) => k.startsWith('boss:')).map((k) => k.slice(5))
  xp += bosses.length * XP_PER_BOSS
  for (const k of Object.keys(pet.earned)) if (/^world:\d{4}-\d\d-\d\d$/.test(k)) xp += XP_PER_WORLD_WEEK
  for (const k of Object.keys(pet.earned)) if (/^worldwin:\d{4}-\d\d-\d\d$/.test(k)) xp += XP_PER_WORLD_WIN
  for (const k of Object.keys(pet.earned)) {
    const [, what, day] = /^(win|quest):(\d{4}-\d\d-\d\d)$/.exec(k) ?? []
    // Won first and logged later the same day still counts, because this looks again every time.
    if (day && (real.has(day) || day < OLD_RULES_UNTIL)) xp += what === 'win' ? XP_PER_WIN_DAY : XP_PER_CHEST + chestBonus(pet.earned, day)
  }
  // The monster of the day pays only on a day that really counted, so a faked or empty day earns nothing.
  const dailyWins = Object.keys(pet.earned).filter((k) => /^daily:\d{4}-\d\d-\d\d$/.test(k) && real.has(k.slice(6)))
  xp += dailyWins.length * XP_PER_DAILY
  let trophyCount = 0
  let achievementCount = 0
  for (const k of earned) {
    if (TROPHY_IDS.has(k)) {
      if (pet.earned[k] < OLD_RULES_UNTIL) xp += OLD_XP_PER_TROPHY
      trophyCount++
    } else {
      xp += ACH_BY_ID.get(k)!.xp
      achievementCount++
    }
  }
  const level = levelFor(xp)
  const isMax = level === MAX_LEVEL
  const lo = LEVELS[level - 1]
  const hi = isMax ? lo : LEVELS[level]
  // Only pieces still owned (a removed piece id from an older version is dropped).
  const wearing = pet.wearing.filter((id) => CLOTHES.some((c) => c.id === id && owns(c, level, withBosses)))
  const worn = colorOf(pet.wearing)
  const color = ownsColor(worn, pet.earned) ? worn : 'blue'
  const buddy = ownedBuddy(pet.wearing, pet.earned)
  const ride = ownedRide(pet.wearing, pet.earned)
  return {
    name: pet.name.trim(),
    xp,
    level,
    look: lookFor(level),
    intoLevel: xp - lo,
    levelSpan: hi - lo,
    pct: isMax ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100),
    isMax,
    streak,
    best,
    days,
    dayCounted: real.has(today),
    noSpend,
    earned: withBosses,
    fresh,
    wearing,
    color,
    buddy,
    ride,
    drawn: outfit(wearing, color, buddy, ride),
    beaten,
    bosses,
    colors: PET_COLORS.filter((c) => ownsColor(c.id, pet.earned)).map((c) => c.id),
    loot: Object.keys(pet.earned).filter((k) => k.startsWith('loot:')).map((k) => k.slice(5)),
    wonToday: `win:${today}` in pet.earned,
    chestToday: `quest:${today}` in pet.earned,
    dailyToday: `daily:${today}` in pet.earned,
    dailyWins: dailyWins.length,
    trophyCount,
    achievementCount,
    talent: talentPoints(pet.earned, real),
    perks,
    shielded,
  }
}

/** Extra chest XP from talents taken on or before that day, so a new perk never pays for old chests. */
export function chestBonus(earned: Record<string, string>, day: string): number {
  return takenTalents(earned).reduce((s, id) => s + (earned[`talent:${id}`] <= day ? talentById(id)!.perk.chestXp ?? 0 : 0), 0)
}

/** What saving a transaction does to the EXP bar: only the day's first log earns XP. A bar that fills stops at 100. */
export function feed(state: Pick<PetState, 'pct' | 'levelSpan' | 'isMax'>, loggedToday: boolean): { gain: number; from: number; to: number } {
  if (loggedToday) return { gain: 0, from: state.pct, to: state.pct }
  const to = state.isMax ? 100 : Math.min(100, state.pct + Math.round((XP_PER_DAY / state.levelSpan) * 100))
  return { gain: XP_PER_DAY, from: state.pct, to }
}

export const owns = (c: Clothing, level: number, earned: Set<string>) =>
  !!(c.start || (c.level && level >= c.level) || (c.ach && earned.has(c.ach)) || (c.trophy && earned.has(c.trophy)) || (c.season && earned.has(`boss:${c.season.boss}`)) || (c.tower && earned.has(`tower:${c.tower}`)))

export function lockText(c: Clothing): string {
  if (c.level) return `Level ${c.level}`
  if (c.season) return `${c.season.month} boss`
  if (c.tower) return `Tower floor ${c.tower}`
  if (c.ach) {
    const a = ACH_BY_ID.get(c.ach)!
    return a.short ?? a.name
  }
  return `${TROPHIES.find((t) => t.id === c.trophy)!.name} trophy`
}

/** Put a piece on (taking off whatever was in its slot) or take it off. */
export function toggleWear(wearing: string[], id: string): string[] {
  const c = CLOTHES.find((x) => x.id === id)
  if (!c) return wearing
  if (wearing.includes(id)) return wearing.filter((w) => w !== id)
  const sameSlot = new Set(CLOTHES.filter((x) => x.slot === c.slot).map((x) => x.id))
  return [...wearing.filter((w) => !sameSlot.has(w)), id]
}

/** Clothes that unlock when going from one level to a higher one. */
export const clothesBetween = (from: number, to: number) => CLOTHES.filter((c) => c.level && c.level > from && c.level <= to)

/** Trims, squeezes spaces and caps the length. Empty means "not valid". */
export const cleanName = (raw: string) => raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)

export const achievementById = (id: string) => ACH_BY_ID.get(id)
export const trophyById = (id: string) => TROPHIES.find((t) => t.id === id)
export const isTrophy = (id: string) => TROPHY_IDS.has(id)
