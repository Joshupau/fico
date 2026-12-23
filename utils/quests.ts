// The daily loop: log something, clear the day's challenge, open the chest. Pure, checked by
// scripts/test-pet.mts. Two quests only, so a day takes a minute or two.
//
// Every challenge is about the tracker and can be done by anybody on any day, whatever their money
// looks like: none reads an amount or asks to spend less, none rewards making more entries, and a
// missed day takes nothing away. The chest pays XP and one talent point (utils/talents.ts).

import type { TodayFacts } from './pet'

export type QuestId = 'log' | 'challenge'
/** Things only this device knows about today: pages looked at, and a swapped challenge. */
export type QuestMark = 'saw-bills' | 'saw-budgets' | 'saw-stats' | 'saw-goals' | 'saw-transactions' | 'saw-wishlist' | 'reroll'

/** Pages that tick a "look at" challenge when they are opened. */
export const PAGE_MARKS: Record<string, QuestMark> = {
  '/bills': 'saw-bills',
  '/budgets': 'saw-budgets',
  '/statistics': 'saw-stats',
  '/goals': 'saw-goals',
  '/transactions': 'saw-transactions',
  '/wishlist': 'saw-wishlist',
}

export interface Challenge {
  id: string
  /** Short, game-like name. */
  name: string
  text: string
  href?: string
  /** Needs something logged today, so a "nothing spent" day gets another one. */
  needsEntry?: boolean
  done: (today: TodayFacts, marks: QuestMark[]) => boolean
}

export const CHALLENGES: Challenge[] = [
  { id: 'note', needsEntry: true, name: 'Scribe\u2019s Mark', text: 'Add a note to something you log today', href: '/dashboard?add=expense', done: (t) => t.noted },
  { id: 'early', needsEntry: true, name: 'Early Bird', text: 'Log something before noon', href: '/dashboard?add=expense', done: (t) => t.early },
  { id: 'sorted', needsEntry: true, name: 'Sorting Hat', text: 'Give every entry today a category', href: '/transactions', done: (t) => t.entries > 0 && t.uncategorized === 0 },
  { id: 'bills', name: 'Bell Check', text: 'Look at your next bill', href: '/bills', done: (_, m) => m.includes('saw-bills') },
  { id: 'budgets', name: 'Envelope Patrol', text: 'Check how your budgets are doing', href: '/budgets', done: (_, m) => m.includes('saw-budgets') },
  { id: 'stats', name: 'Map Reader', text: 'Find your top category in Insights', href: '/statistics', done: (_, m) => m.includes('saw-stats') },
  { id: 'review', name: 'Look Back', text: 'Read through your recent entries', href: '/transactions', done: (_, m) => m.includes('saw-transactions') },
  { id: 'goals', name: 'Nest Watch', text: 'Visit your savings goals', href: '/goals', done: (_, m) => m.includes('saw-goals') },
  { id: 'wishlist', name: 'Wish Keeper', text: 'Look over your wishlist before you buy', href: '/wishlist', done: (_, m) => m.includes('saw-wishlist') },
]

const DAY_MS = 86_400_000
const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY_MS)

/** The day's challenge: the same for everyone on a day, never the same two days in a row. A swap picks the next one. */
export function challengeFor(day: string, swapped = false, noEntry = false): Challenge {
  // A step that shares no factor with the list length walks through every challenge before repeating.
  let i = dayNum(day) * 4 + (swapped ? 1 : 0)
  const at = (k: number) => CHALLENGES[((k % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length]
  while (noEntry && at(i).needsEntry) i++
  return at(i)
}

export interface Quest {
  id: QuestId
  name?: string
  text: string
  done: boolean
  href?: string
}

export function dailyQuests(input: { loggedToday: boolean; noSpendToday: boolean; today: TodayFacts; marks: QuestMark[]; day: string }): { quests: Quest[]; allDone: boolean; challenge: Challenge } {
  const { loggedToday, noSpendToday, today, marks, day } = input
  const challenge = challengeFor(day, marks.includes('reroll'), noSpendToday && !loggedToday)
  const quests: Quest[] = [
    { id: 'log', text: noSpendToday && !loggedToday ? 'Nothing spent today' : 'Log something today', done: loggedToday || noSpendToday, href: '/dashboard?add=expense' },
    { id: 'challenge', name: challenge.name, text: challenge.text, done: challenge.done(today, marks), href: challenge.href },
  ]
  return { quests, allDone: quests.every((q) => q.done), challenge }
}
