// Loot: keepsakes and pet colors found by winning fights. Loot is only for show (the Bag, pet colors):
// it never adds HP, damage or cards, so it can never stand in for levels, and nothing here reads an
// amount. A fight can drop something only on a day that counts (something logged, or "Nothing spent"),
// and each foe rolls once a day, so fighting the same foe again and again doesn't find more.
//
// Kept in the pet's `earned` map: `loot:<id>` once found, `drop:<foe>:<day>` once that foe rolled that
// day. Boss colors are owned through `boss:<id>` (the first win), raid loot is picked by the server.

import { BOSSES } from './bosses'
import { SEASONS } from './seasons'

export type LootKind = 'keepsake' | 'color'
export type Rarity = 'common' | 'rare' | 'boss' | 'raid' | 'world'

export interface Loot {
  id: string
  name: string
  kind: LootKind
  rarity: Rarity
  /** Where it comes from: a monster or boss id, 'raid', or 'world' (the weekly world boss). */
  from: string
  /** One line for the Bag. */
  about: string
}

const SEASON_KEEPSAKE: Record<string, string> = {
  wraith: 'Spent Sparkler',
  cupid: 'Blunt Arrow',
  bloom: 'Pressed Petal',
  gull: 'Lost Ticket',
  pinata: 'Pi\u00f1ata Ribbon',
  kraken: 'Soggy Menu',
  gale: 'Empty Capsule',
  gremlin: 'Old Charger',
  elf: 'Early Tinsel',
  ghost: 'Ghost Receipt',
  fox: 'Used Voucher',
  yeti: 'Gift List',
}

export const LOOT: Loot[] = [
  { id: 'tag', name: 'Shiny Tag', kind: 'keepsake', rarity: 'common', from: 'imp', about: 'Still shiny. Still not needed.' },
  { id: 'receipt', name: 'Tiny Receipt', kind: 'keepsake', rarity: 'common', from: 'flea', about: 'A fee, written down at last.' },
  { id: 'wheel', name: 'Cart Wheel', kind: 'keepsake', rarity: 'common', from: 'crab', about: 'The cart won\u2019t roll without it.' },
  { id: 'shell', name: 'Sticky Shell', kind: 'keepsake', rarity: 'common', from: 'snail', about: 'Every subscription it carried, cancelled.' },
  { id: 'wing', name: 'Moon Wing', kind: 'keepsake', rarity: 'common', from: 'moth', about: 'Dropped at 2 AM. Nothing ordered.' },
  { id: 'horn', name: 'Hype Horn', kind: 'keepsake', rarity: 'rare', from: 'toad', about: 'Quiet now. Nobody needs one.' },
  { id: 'lens', name: 'Clear Lens', kind: 'keepsake', rarity: 'rare', from: 'fog', about: 'Every receipt looks sharp through it.' },
  { id: 'scale', name: 'Dragon Scale', kind: 'keepsake', rarity: 'rare', from: 'dragon', about: 'Warm, like a treat budget kept.' },
  { id: 'cup', name: 'Paper Cup', kind: 'keepsake', rarity: 'common', from: 'latte', about: 'Rinsed and kept. Coffee is made at home now.' },
  { id: 'flyer', name: 'Promo Flyer', kind: 'keepsake', rarity: 'common', from: 'pigeon', about: 'A sale that ended. Nothing was missed.' },
  { id: 'feather', name: 'Owl Feather', kind: 'keepsake', rarity: 'common', from: 'owl', about: 'Small, and just the right size.' },
  { id: 'stub', name: 'Tab Stub', kind: 'keepsake', rarity: 'common', from: 'beetle', about: 'The last tab, closed and paid.' },
  { id: 'card', name: 'Snapped Card', kind: 'keepsake', rarity: 'rare', from: 'eel', about: 'No more quick swipes with this one.' },
  { id: 'points', name: 'Points Coin', kind: 'keepsake', rarity: 'rare', from: 'crane', about: 'Earned without buying anything extra.' },
  { id: 'goatbell', name: 'Goat Bell', kind: 'keepsake', rarity: 'rare', from: 'goat', about: 'It rings for your own goals, not the neighbors\u2019.' },
  { id: 'envelope', name: 'Pay Envelope', kind: 'keepsake', rarity: 'rare', from: 'wyvern', about: 'Still full at the end of the month.' },
  { id: 'stone', name: 'Golem Stone', kind: 'keepsake', rarity: 'boss', from: 'golem', about: 'A red tag, turned to stone.' },
  { id: 'box', name: 'Empty Box', kind: 'keepsake', rarity: 'boss', from: 'ogre', about: 'The last box. Given away.' },
  { id: 'fang', name: 'Leech Fang', kind: 'keepsake', rarity: 'boss', from: 'leech', about: 'It can\u2019t sip from payday anymore.' },
  { id: 'tablet', name: 'Stone Tablet', kind: 'keepsake', rarity: 'boss', from: 'colossus', about: '"Pay today, or wait." Carved deep.' },
  ...BOSSES.map((b): Loot => ({ id: `crest-${b.id}`, name: `${b.name.split(' ').at(-1)} Crest`, kind: 'keepsake', rarity: 'raid', from: 'raid', about: `Beaten with friends in a raid on the ${b.name}.` })),
  // One keepsake per season boss, from its rematches.
  ...SEASONS.map((s): Loot => ({ id: `season-${s.boss.id}`, name: SEASON_KEEPSAKE[s.boss.id], kind: 'keepsake', rarity: 'boss', from: s.boss.id, about: `From ${s.name}. ${s.boss.friendLine}` })),
  { id: 'aurora', name: 'Aurora color', kind: 'color', rarity: 'raid', from: 'raid', about: 'A pet color only raids give.' },
  { id: 'sunset', name: 'Sunset color', kind: 'color', rarity: 'raid', from: 'raid', about: 'A pet color only raids give.' },
  // The weekly world boss (utils/world-boss.ts): for everyone who helped in a week it fell, on Sunday.
  { id: 'gear', name: 'Titan Gear', kind: 'keepsake', rarity: 'world', from: 'world', about: 'Every little price rise, caught by everyone at once.' },
  { id: 'hydra-tooth', name: 'Hydra Tooth', kind: 'keepsake', rarity: 'world', from: 'world', about: 'One head left. It only says "maybe tomorrow".' },
  { id: 'ink', name: 'Kraken Ink', kind: 'keepsake', rarity: 'world', from: 'world', about: 'It wrote "minimum" once. Now it writes "paid".' },
  { id: 'starlight', name: 'Starlight color', kind: 'color', rarity: 'world', from: 'world', about: 'A pet color only the world boss gives.' },
]
export const lootById = (id: string) => LOOT.find((l) => l.id === id)
export const RAID_COLORS = ['aurora', 'sunset'] as const

/** Chance that a win drops something new, when the foe still has something left to find. */
export const DROP_CHANCE = { monster: 0.35, boss: 0.5 }

export const ownsLoot = (id: string, earned: Record<string, string>) => `loot:${id}` in earned

/** A number from 0 to 1 that is the same for the same text: today's roll can't be tried again. */
export function roll(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export type DropResult =
  | { found: Loot; patch: Record<string, string> }
  | { found: null; patch: Record<string, string>; why: 'no-log' | 'rolled' | 'all-found' | 'unlucky' }

/**
 * The roll after a win against a monster or a boss rematch. `seed` is the pet's id, so friends don't all
 * find the same thing on the same day. `patch` goes into `earned` (it marks the roll as used).
 */
export function rollDrop(foe: string, today: string, earned: Record<string, string>, dayCounted: boolean, seed: string): DropResult {
  if (!dayCounted) return { found: null, patch: {}, why: 'no-log' }
  const mark = `drop:${foe}:${today}`
  if (mark in earned) return { found: null, patch: {}, why: 'rolled' }
  const left = LOOT.filter((l) => l.from === foe && !ownsLoot(l.id, earned))
  if (!left.length) return { found: null, patch: {}, why: 'all-found' }
  const r = roll(`${seed}:${mark}`)
  const chance = BOSSES.some((b) => b.id === foe) || SEASONS.some((s) => s.boss.id === foe) ? DROP_CHANCE.boss : DROP_CHANCE.monster
  if (r >= chance) return { found: null, patch: { [mark]: today }, why: 'unlucky' }
  const found = left[Math.floor((r / chance) * left.length) % left.length]
  return { found, patch: { [mark]: today, [`loot:${found.id}`]: today } }
}

/** One line for after a win. */
export function dropLine(d: DropResult, foeName: string): string | null {
  if (d.found) return `${foeName} dropped ${d.found.name}!`
  if (d.why === 'no-log') return 'Log something today and wins can drop loot.'
  return null
}
