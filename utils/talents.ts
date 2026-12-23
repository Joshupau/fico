// The tracker's talent tree. Pure rules, no I/O, checked by scripts/test-talents.mts.
//
// Points come from finishing the day's quests (utils/quests.ts) on a day with a real log, so the tree
// grows with the habit of tracking, one point a day, and never with money: nothing here reads an
// amount. Four branches, one per tracking habit. Logging is open from the start; the others open once
// that part of the tracker is in use (a budget, a bill reminder, a savings goal).
//
// Spent points are kept on the pet as `talent:<node>` in pets.earned, so no new table is needed and a
// point once spent stays spent. Every perk is small and plays out in the daily loop or the battles:
// more chest XP, a streak shield, a swap of the day's challenge, more HP on logged days, a first-hit
// guard, and a look at the foe's next moves.

export type BranchId = 'scribe' | 'planner' | 'keeper' | 'saver'

export interface Perk {
  /** Added to the daily chest's XP. */
  chestXp?: number
  /** Added to the pet's HP in battle on a logged day. */
  fedHp?: number
  /** Taken off the foe's first hit in every battle. */
  guard?: number
  /** More "nothing spent" days in any seven. */
  restDays?: number
  /** One missed day a week keeps the streak going. */
  shield?: boolean
  /** Swap the day's challenge once. */
  reroll?: boolean
  /** See tomorrow's challenge today. */
  preview?: boolean
  /** In battle, see the foe's next two moves instead of one. */
  reveal?: boolean
}

export interface TalentNode {
  id: string
  branch: BranchId
  name: string
  text: string
  cost: number
  /** The node before it in its branch, or none for the first. */
  after?: string
  perk: Perk
  /** The last node of a branch gives a title too. */
  title?: string
}

export interface Branch {
  id: BranchId
  name: string
  habit: string
  /** Shown while the branch is shut. */
  lock: string
  href: string
  color: string
}

export const BRANCHES: Branch[] = [
  { id: 'scribe', name: 'Scribe', habit: 'Logging', lock: '', href: '/dashboard?add=expense', color: '#2CBFC4' },
  { id: 'planner', name: 'Planner', habit: 'Budgets', lock: 'Set a budget to open', href: '/budgets', color: '#9B6BFF' },
  { id: 'keeper', name: 'Keeper', habit: 'Bills', lock: 'Add a bill reminder to open', href: '/bills', color: '#E8A321' },
  { id: 'saver', name: 'Saver', habit: 'Goals', lock: 'Start a savings goal to open', href: '/goals', color: '#3FBF6F' },
]

/** Node ids: a letter for the branch and the step, s1 to s5, p1 to p5, k1 to k5, v1 to v5. */
const PREFIX: Record<BranchId, string> = { scribe: 's', planner: 'p', keeper: 'k', saver: 'v' }
const chain = (branch: BranchId, nodes: Omit<TalentNode, 'branch' | 'after' | 'id'>[]): TalentNode[] =>
  nodes.map((n, i) => ({ ...n, id: `${PREFIX[branch]}${i + 1}`, branch, after: i ? `${PREFIX[branch]}${i}` : undefined }))

export const TALENTS: TalentNode[] = [
  ...chain('scribe', [
    { name: 'Ink Pot', text: 'Daily chest +3 XP', cost: 1, perk: { chestXp: 3 } },
    { name: 'Scout\u2019s Eye', text: 'See tomorrow\u2019s challenge', cost: 1, perk: { preview: true } },
    { name: 'Second Draft', text: 'Swap today\u2019s challenge once a day', cost: 1, perk: { reroll: true } },
    { name: 'Steady Hand', text: 'Daily chest +3 XP', cost: 1, perk: { chestXp: 3 } },
    { name: 'Ledger Knight', text: 'Streak shield: one missed day a week keeps your streak', cost: 2, perk: { shield: true }, title: 'Ledger Knight' },
  ]),
  ...chain('planner', [
    { name: 'Envelope Armor', text: '+3 HP in battle on days you log', cost: 1, perk: { fedHp: 3 } },
    { name: 'Rest Day', text: 'One more \u201cNothing spent\u201d day a week', cost: 1, perk: { restDays: 1 } },
    { name: 'Battle Plan', text: 'See the foe\u2019s next two moves', cost: 1, perk: { reveal: true } },
    { name: 'Iron Envelope', text: '+3 HP in battle on days you log', cost: 1, perk: { fedHp: 3 } },
    { name: 'Budget Sage', text: 'Blocks 6 of the first hit in every battle', cost: 2, perk: { guard: 6 }, title: 'Budget Sage' },
  ]),
  ...chain('keeper', [
    { name: 'Bell Ringer', text: 'Daily chest +2 XP', cost: 1, perk: { chestXp: 2 } },
    { name: 'Due Date Sense', text: '+2 HP in battle on days you log', cost: 1, perk: { fedHp: 2 } },
    { name: 'Calm Ledger', text: 'Blocks 3 of the first hit in every battle', cost: 1, perk: { guard: 3 } },
    { name: 'Watchtower', text: 'Daily chest +3 XP', cost: 1, perk: { chestXp: 3 } },
    { name: 'Bill Warden', text: '+3 HP in battle on days you log', cost: 2, perk: { fedHp: 3 }, title: 'Bill Warden' },
  ]),
  ...chain('saver', [
    { name: 'Coin Purse', text: 'Daily chest +2 XP', cost: 1, perk: { chestXp: 2 } },
    { name: 'Nest Egg', text: '+2 HP in battle on days you log', cost: 1, perk: { fedHp: 2 } },
    { name: 'Patience', text: 'Blocks 3 of the first hit in every battle', cost: 1, perk: { guard: 3 } },
    { name: 'Compound', text: 'Daily chest +3 XP', cost: 1, perk: { chestXp: 3 } },
    { name: 'Vault Keeper', text: 'Daily chest +5 XP', cost: 2, perk: { chestXp: 5 }, title: 'Vault Keeper' },
  ]),
]
export const talentById = (id: string) => TALENTS.find((t) => t.id === id)
export const TOTAL_COST = TALENTS.reduce((s, t) => s + t.cost, 0)

/** Points to try the tree on day one. */
export const START_POINTS = 2
const QUEST = /^quest:(\d{4}-\d\d-\d\d)$/
const TALENT = /^talent:(\w+)$/

/** Spent nodes, from the pet's earned map. Unknown ids (a node from an older version) are left out. */
export const takenTalents = (earned: Record<string, string>): string[] =>
  Object.keys(earned).flatMap((k) => {
    const id = TALENT.exec(k)?.[1]
    return id && talentById(id) ? [id] : []
  })

/** One point for each day the quests were finished on a day with a real log, plus the starting points. */
export function talentPoints(earned: Record<string, string>, realDays: Set<string>): { total: number; spent: number; free: number } {
  const days = Object.keys(earned).filter((k) => {
    const d = QUEST.exec(k)?.[1]
    return !!d && realDays.has(d)
  }).length
  const total = START_POINTS + days
  const spent = takenTalents(earned).reduce((s, id) => s + talentById(id)!.cost, 0)
  return { total, spent, free: Math.max(0, total - spent) }
}

export interface Habits {
  hasBudget: boolean
  hasBill: boolean
  hasGoal: boolean
}
export const branchOpen = (b: BranchId, h: Habits) => b === 'scribe' || (b === 'planner' ? h.hasBudget : b === 'keeper' ? h.hasBill : h.hasGoal)

export type NodeState = 'taken' | 'ready' | 'locked'
/** Taken; ready to take now (branch open, the node before taken, enough points); or not yet. */
export function nodeState(id: string, earned: Record<string, string>, free: number, habits: Habits): NodeState {
  const n = talentById(id)
  if (!n) return 'locked'
  if (`talent:${id}` in earned) return 'taken'
  if (!branchOpen(n.branch, habits)) return 'locked'
  if (n.after && !(`talent:${n.after}` in earned)) return 'locked'
  return free >= n.cost ? 'ready' : 'locked'
}

/** What taking a node adds to the earned map, or null when it can't be taken. */
export function takeTalent(id: string, earned: Record<string, string>, realDays: Set<string>, habits: Habits, today: string): Record<string, string> | null {
  const { free } = talentPoints(earned, realDays)
  return nodeState(id, earned, free, habits) === 'ready' ? { [`talent:${id}`]: today } : null
}

/** Every taken perk added up. */
export function perksOf(earned: Record<string, string>): Required<Perk> & { titles: string[] } {
  const out = { chestXp: 0, fedHp: 0, guard: 0, restDays: 0, shield: false, reroll: false, preview: false, reveal: false, titles: [] as string[] }
  for (const id of takenTalents(earned)) {
    const { perk, title } = talentById(id)!
    out.chestXp += perk.chestXp ?? 0
    out.fedHp += perk.fedHp ?? 0
    out.guard += perk.guard ?? 0
    out.restDays += perk.restDays ?? 0
    out.shield ||= !!perk.shield
    out.reroll ||= !!perk.reroll
    out.preview ||= !!perk.preview
    out.reveal ||= !!perk.reveal
    if (title) out.titles.push(title)
  }
  return out
}
export const NO_PERKS = perksOf({})

const DAY_MS = 86_400_000
const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY_MS)
const dayStr = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10)

/**
 * Days the streak shield covers: a single missed day between two covered days (or the day before today,
 * while today is still open), at most one in any seven, and only from the day the shield was taken.
 */
export function shieldDays(covered: string[], today: string, since: string): string[] {
  const set = new Set(covered.map(dayNum))
  const t = dayNum(today)
  const from = dayNum(since)
  const out: number[] = []
  for (let d = from; d < t; d++) {
    if (set.has(d) || !set.has(d - 1)) continue
    const nextOk = set.has(d + 1) || d + 1 === t
    if (!nextOk) continue
    if (out.some((s) => d - s < 7)) continue
    out.push(d)
  }
  return out.map(dayStr)
}
