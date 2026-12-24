// Guides for the game side of Fico: a short first-time tour of the Map, one guide for each place or
// feature, and "where to go next" directions worked out from the pet. The three keepers speak them:
// Old Moss (Den), Hal (Stable) and Warden Pip (Tower). Only words and targets live here; the screens are
// in components/pet/guide.tsx. Checked by scripts/test-guides.mts.

import { MONSTERS, monsterById, monsterState } from './battle'
import { BOSSES, bossState } from './bosses'
import { seasonFor } from './seasons'
import { THINGS, isOpen, landInfo, landOf, type Thing } from './world'

export type GuideVoice = 'den' | 'stable' | 'tower'
export type GuideId = 'map' | 'day' | 'battle' | 'bosses' | 'daily' | 'wild' | 'den' | 'stable' | 'tower' | 'worldboss' | 'raids' | 'season' | 'talents' | 'friends'

export interface Guide {
  id: GuideId
  title: string
  /** One line under the title in the list. */
  line: string
  who: GuideVoice
  /** Short pages, read one tap at a time. */
  pages: string[]
  /** Something on the Map to take the pet to ("Show me"), by its Thing id. */
  thing?: string
  /** Or a page to open instead. */
  href?: string
  hrefLabel?: string
}

/** The first visit to the Map. Old Moss talks; Skip ends it at any page. */
export const TOUR: string[] = [
  'Welcome to the Map! I\u2019m Old Moss. Walk with the arrows, or tap the ground to walk there.',
  'Walk up to a house, a monster or a sign, then press the big button to open it or fight.',
  'Log something each day. It counts your day, makes your pet stronger and wakes the monster of the day.',
  'Beat the monsters one by one. When a land\u2019s last monster falls, its boss wakes up.',
  'Lost? The box at the bottom always says where to go next. Places, then Guide, has a guide for everything.',
]

export const GUIDES: Guide[] = [
  {
    id: 'map',
    title: 'Getting around',
    line: 'Walking, the big button, and finding things.',
    who: 'den',
    pages: [
      'Walk with the arrows, the arrow keys, or tap where you want to go.',
      'The big button does whatever is in front of you: open a house, fight, or read a sign.',
      'Places, then Here, shows a map of this land with its boss and monsters. Tap Go to stand right next to one.',
      'Each land opens at a level: Mango Grove at 3, Lantern Lake at 6, Fan Summit at 9.',
    ],
  },
  {
    id: 'day',
    title: 'Your day',
    line: 'Why logging each day matters.',
    who: 'den',
    pages: [
      'Log something, or mark that you spent nothing. That counts the day.',
      'A counted day gives XP, keeps your streak, and gives your pet 8 more HP in fights that day.',
      'Home has two daily quests: log something, and a small challenge. Open the chest for XP and a talent point.',
      'Higher level means stronger. Money never makes your pet stronger, so just log honestly.',
    ],
    href: '/dashboard?add=expense',
    hrefLabel: 'Log something',
  },
  {
    id: 'battle',
    title: 'Battles',
    line: 'Cards, weak spots and reading the foe.',
    who: 'tower',
    pages: [
      'Monsters are beaten in order. The next one says \u201CIt wants to battle!\u201D when you walk up.',
      'Play Save, Plan or Calm cards. Each monster is weak to one kind and tough against another.',
      'The foe shows what it will do next. Brace before a heavy hit to take much less.',
      'Wins give XP on a counted day. Battle page, then Show on map, takes you to any monster.',
    ],
    href: '/pet/battle',
    hrefLabel: 'Open Battle',
  },
  {
    id: 'bosses',
    title: 'Bosses',
    line: 'Where they sleep and how to wake them.',
    who: 'tower',
    pages: [
      'Every land has a boss. It sleeps until you beat that land\u2019s last monster.',
      'Places, then Here, marks the boss on the land map. Tap Go to stand right in front of it.',
      'Bosses get angry at half HP. The first win gives 40 XP and a new pet color.',
      'Beat one again any time for loot. When you\u2019re online, others can join with Fight together.',
    ],
  },
  {
    id: 'daily',
    title: 'Monster of the day',
    line: 'A new foe in town every day.',
    who: 'den',
    pages: [
      'A new monster stands in Nest Meadow\u2019s town every day, matched to your level, with a twist.',
      'It sleeps until you log something today. The first win of the day gives 20 XP.',
    ],
    thing: 'daily',
  },
  {
    id: 'wild',
    title: 'Tall grass',
    line: 'Rematches, loot and rare finds.',
    who: 'stable',
    pages: [
      'Monsters you already beat can jump out of the tall grass in their land.',
      'On a counted day each fight can drop loot, a rare sub pet, or a wild mount for that land.',
    ],
  },
  {
    id: 'den',
    title: 'Den and sub pets',
    line: 'Rare companions that follow you.',
    who: 'den',
    pages: [
      'Monsters and bosses very rarely drop a sub pet, from Common to Legendary. A few come Shiny.',
      'They rest in my Den in town. Pick one to follow you and it adds a little HP in fights on logged days.',
    ],
    thing: 'den',
  },
  {
    id: 'stable',
    title: 'Stable and mounts',
    line: 'Ride faster, block a little.',
    who: 'stable',
    pages: [
      'Mounts drop from wild fights, bosses and a few monsters. Rarer ones are faster.',
      'One mount is a gift: open Fico on December 25 and Santa\u2019s Sleigh is yours to keep.',
      'Saddle one up in my Stable, just east of town. You walk the Map faster and get a little HP and block.',
    ],
    thing: 'stable',
  },
  {
    id: 'tower',
    title: 'Endless tower',
    line: 'Climb floor after floor.',
    who: 'tower',
    pages: [
      'My tower stands in the bottom left of town. You get 3 tries on each day you log.',
      'A try climbs up to 10 floors. Every 5th floor has a guardian, and HP carries over between floors.',
      'Floors 5, 10, 15, 25, 35 and 45 give a reward: a sub pet, a mount, colors, a helm and a banner.',
    ],
    thing: 'tower',
  },
  {
    id: 'worldboss',
    title: 'World boss',
    line: 'One huge boss for every player each week.',
    who: 'tower',
    pages: [
      'The Lair in town holds one boss for every Fico player, Monday to Sunday.',
      'Each day you log is one attack. On Sunday everyone who hit it gets XP, and more if it fell.',
    ],
    thing: 'lair',
  },
  {
    id: 'raids',
    title: 'Camp and raids',
    line: 'Beat a boss with friends over 3 days.',
    who: 'tower',
    pages: [
      'At the Camp you start a raid with up to 4 friends. It lasts 3 days.',
      'Each of you fights one round a day on a day you log. Your loot bag is kept there too.',
    ],
    thing: 'camp',
  },
  {
    id: 'season',
    title: 'Season Gate',
    line: 'A new land, boss and outfit each month.',
    who: 'den',
    pages: [
      'The Season Gate in town opens a new land every month.',
      'Beat its boss to win an outfit that is only out that month.',
    ],
    thing: 'season',
  },
  {
    id: 'talents',
    title: 'Talent tree',
    line: 'Perks for the tracker from daily chests.',
    who: 'den',
    pages: ['Each daily quest chest gives a talent point. Spend them on perks for logging, budgets, bills and goals.'],
    href: '/talents',
    hrefLabel: 'Open talents',
  },
  {
    id: 'friends',
    title: 'Friends',
    line: 'Battles, scarves and plans together.',
    who: 'stable',
    pages: [
      'Add friends to see their pets and battle them. Friends only see your pet, never your money.',
      'Invite a friend to win the Friendship scarf. Level decides who is stronger.',
    ],
    href: '/pet/friends',
    hrefLabel: 'Open Friends',
  },
]

export const guideById = (id: GuideId) => GUIDES.find((g) => g.id === id)!

/** A Map Thing a guide or a direction points to: monsters, bosses, the daily spot, the gate and places. */
export const thingById = (id: string): Thing | null =>
  THINGS.find((t) => t.id === id && t.kind !== 'sign' && t.kind !== 'trophy') ?? null

export interface NextStep {
  line: string
  /** Take the pet beside this Map Thing. */
  thing?: string
  /** Or open this page. */
  href?: string
  label: string
}

export interface StepFacts {
  name: string
  level: number
  beaten: string[]
  bosses: string[]
  dayCounted: boolean
  dailyToday: boolean
}

/** What to do next, in order: count the day, the monster of the day, an awake boss, the next monster, the season boss, the tower. */
export function nextStep(s: StepFacts, now = new Date()): NextStep {
  const name = s.name || 'Fico'
  if (!s.dayCounted) return { line: `Log something today. It counts the day, makes ${name} stronger and wakes the monster of the day.`, href: '/dashboard?add=expense', label: 'Log something' }
  if (!s.dailyToday) return { line: 'The monster of the day is awake in town. Beat it for 20 XP.', thing: 'daily', label: 'Show me the way' }
  const bossSet = new Set(s.bosses.map((x) => `boss:${x}`))
  const awake = BOSSES.find((b) => isOpen(b.land, s.level) && bossState(b, s.beaten, bossSet) === 'awake')
  if (awake) return { line: `The ${awake.name} is awake in ${landInfo(awake.land).name}. Go beat it!`, thing: awake.id, label: 'Show me the boss' }
  const next = MONSTERS.find((m) => monsterState(m.id, s.beaten) === 'next')
  if (next) {
    const land = landInfo(landOf(next.id))
    if (isOpen(land.id, s.level)) return { line: `Next up: ${next.name} in ${land.name}.`, thing: next.id, label: 'Show me the way' }
    return { line: `${monsterById(next.id)!.name} waits in ${land.name}, which opens at level ${land.from}. Log each day to level up. The tower is good practice.`, thing: 'tower', label: 'Go to the tower' }
  }
  const season = seasonFor(now)
  if (!s.bosses.includes(season.boss.id)) return { line: `Through the Season Gate, the ${season.boss.name} waits in ${season.name}. Its outfit is only out this month.`, thing: 'season', label: 'Show me the gate' }
  return { line: `${name} has beaten everything this month! Climb the tower or hit the world boss.`, thing: 'tower', label: 'Go to the tower' }
}
