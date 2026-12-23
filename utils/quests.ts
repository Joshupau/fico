// Daily quests: three small things, then a chest. Pure, checked by scripts/test-pet.mts.
// Every one can be done by anybody on any day, whatever their money looks like: none reads an amount
// or asks to spend less, and a missed day takes nothing away.

export type QuestId = 'log' | 'bills' | 'battle'
/** Things only this device knows about today. The rest comes from saved data. */
export type QuestMark = 'none-spent' | 'saw-bills'

export interface Quest {
  id: QuestId
  text: string
  done: boolean
  href?: string
}

export function dailyQuests(input: { loggedToday: boolean; wonToday: boolean; marks: QuestMark[] }): { quests: Quest[]; allDone: boolean } {
  const { loggedToday, wonToday, marks } = input
  const quests: Quest[] = [
    { id: 'log', text: marks.includes('none-spent') && !loggedToday ? 'Nothing spent today' : 'Log something today', done: loggedToday || marks.includes('none-spent'), href: '/dashboard?add=expense' },
    { id: 'bills', text: 'Look at your next bill', done: marks.includes('saw-bills'), href: '/bills' },
    { id: 'battle', text: 'Beat a monster', done: wonToday, href: '/pet/battle' },
  ]
  return { quests, allDone: quests.every((q) => q.done) }
}
