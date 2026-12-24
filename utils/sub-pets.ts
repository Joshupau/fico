// Sub pets: small companions that follow the main pet. Every monster and boss has one, and a win can very
// rarely bring it home. Each sub pet has a rarity, from Common to Legendary, and a still rarer Shiny look.
//
// Fair by design (fico-fair-levels): nothing here reads an amount. A win can find a sub pet only on a day
// that counts (something logged, or "Nothing spent"), and each foe rolls once a day, so fighting the same
// foe again and again finds nothing more. The roll is seeded by the pet id, foe and day, so trying again
// can't change it. A sub pet's help in fights is a few HP on logged days, always less than one level.
//
// Kept in the pet row, so no new table: `sub:<id>` and `sub:<id>:shiny` in `earned` once found (the day),
// `subroll:<foe>:<day>` once that foe rolled that day, and `buddy:<id>` or `buddy:<id>:shiny` in
// `wearing` for the one that follows the pet. `wearing` goes everywhere the pet is drawn (map, friends,
// raids), so friends see the follower too.
//
// Other game modes can give sub pets as rewards: `rollSubPet` with their own `mark` and `odds`, or
// `grantSubPet` for a sure one.

import { roll } from './loot'

export type SubRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export const SUB_RARITY: Record<SubRarity, { name: string; /** Extra HP in fights on logged days. */ hp: number; fill: string; ink: string }> = {
  common: { name: 'Common', hp: 1, fill: '#8A97AD', ink: '#3B4659' },
  uncommon: { name: 'Uncommon', hp: 2, fill: '#3DB56B', ink: '#1F6B3C' },
  rare: { name: 'Rare', hp: 3, fill: '#2F8FE0', ink: '#0B4F9E' },
  epic: { name: 'Epic', hp: 4, fill: '#9B5CF0', ink: '#4F1F9E' },
  legendary: { name: 'Legendary', hp: 5, fill: '#F0A630', ink: '#8A5200' },
}
export const RARITY_ORDER: SubRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

export interface SubPet {
  id: string
  name: string
  /** The monster or boss it comes from. */
  from: string
  rarity: SubRarity
  /** Chance that one counted win finds it. Bosses give better odds than monsters of the same rarity. */
  chance: number
  about: string
}

/** Monsters first, commonest first, then the four land bosses. */
export const SUB_PETS: SubPet[] = [
  { id: 'impy', name: 'Impy', from: 'imp', rarity: 'common', chance: 0.06, about: 'Waits a whole day before it wants anything.' },
  { id: 'nibs', name: 'Nibs', from: 'flea', rarity: 'common', chance: 0.06, about: 'Only nibbles snacks now. Never fees.' },
  { id: 'pinch', name: 'Pinch', from: 'crab', rarity: 'common', chance: 0.06, about: 'Carries one thing at a time, and pays for it.' },
  { id: 'shelly', name: 'Shelly', from: 'snail', rarity: 'uncommon', chance: 0.04, about: 'Reads every renewal notice, slowly.' },
  { id: 'dusk', name: 'Dusk', from: 'moth', rarity: 'uncommon', chance: 0.04, about: 'Sleeps at night. Shops in the morning.' },
  { id: 'foam', name: 'Foam', from: 'latte', rarity: 'uncommon', chance: 0.04, about: 'Brews at home and hums while it waits.' },
  { id: 'coo', name: 'Coo', from: 'pigeon', rarity: 'uncommon', chance: 0.04, about: 'Carries letters, never promo codes.' },
  { id: 'croak', name: 'Croak', from: 'toad', rarity: 'rare', chance: 0.025, about: 'Croaks once when a trend isn\u2019t worth it.' },
  { id: 'wisp', name: 'Wisp', from: 'fog', rarity: 'rare', chance: 0.025, about: 'Remembers every receipt you forgot.' },
  { id: 'hoot', name: 'Hoot', from: 'owl', rarity: 'rare', chance: 0.025, about: 'Always picks the small size, and is happy.' },
  { id: 'click', name: 'Click', from: 'beetle', rarity: 'rare', chance: 0.025, about: 'Closes every tab it finds.' },
  { id: 'zip', name: 'Zip', from: 'eel', rarity: 'rare', chance: 0.025, about: 'Fast, but sleeps on every swipe.' },
  { id: 'ember', name: 'Ember', from: 'dragon', rarity: 'epic', chance: 0.015, about: 'A tiny flame that guards a treat budget.' },
  { id: 'reed', name: 'Reed', from: 'crane', rarity: 'epic', chance: 0.015, about: 'Stands on one leg and keeps its points.' },
  { id: 'kid', name: 'Kid', from: 'goat', rarity: 'epic', chance: 0.015, about: 'Climbs its own small hill, proudly.' },
  { id: 'scale', name: 'Scale', from: 'wyvern', rarity: 'legendary', chance: 0.008, about: 'Guards the savings envelope every payday.' },
  { id: 'pebble', name: 'Pebble', from: 'golem', rarity: 'epic', chance: 0.03, about: 'Heavy enough to hold down a price tag.' },
  { id: 'boxy', name: 'Boxy', from: 'ogre', rarity: 'epic', chance: 0.03, about: 'An empty box that stays empty.' },
  { id: 'sip', name: 'Sip', from: 'leech', rarity: 'epic', chance: 0.03, about: 'Only sips water. Payday is safe.' },
  { id: 'rune', name: 'Rune', from: 'colossus', rarity: 'legendary', chance: 0.01, about: 'A stone friend that carries the old rules.' },
]
export const subPetById = (id: string) => SUB_PETS.find((s) => s.id === id)
export const subPetOf = (foe: string) => SUB_PETS.find((s) => s.from === foe)

/** Share of finds that come Shiny, and the share once the plain one is already found. */
export const SHINY_CHANCE = { first: 0.05, again: 0.25 }
/** Most a reward can scale the odds up, so no mode can hand them out like candy. */
export const MAX_ODDS = 3

const key = (id: string, shiny: boolean) => `sub:${id}${shiny ? ':shiny' : ''}`
export const ownsSubPet = (id: string, shiny: boolean, earned: Record<string, string>) => key(id, shiny) in earned

export interface Found {
  pet: SubPet
  shiny: boolean
}
/** Every sub pet found, plain and Shiny, rarest first. */
export function subPetsFound(earned: Record<string, string>): Found[] {
  const out: Found[] = []
  for (const pet of SUB_PETS) for (const shiny of [false, true]) if (ownsSubPet(pet.id, shiny, earned)) out.push({ pet, shiny })
  return out.sort((a, b) => RARITY_ORDER.indexOf(b.pet.rarity) - RARITY_ORDER.indexOf(a.pet.rarity) || +b.shiny - +a.shiny)
}

export type SubDrop =
  | { found: Found; patch: Record<string, string> }
  | { found: null; patch: Record<string, string>; why: 'no-log' | 'rolled' | 'none' | 'all-found' | 'unlucky' | 'dupe' }

/**
 * The roll after a win. `foe` picks the sub pet, `seed` is the pet's id. `mark` is the once-a-day key
 * (by default one roll per foe per day); a mode with its own reward passes its own, such as
 * `subroll:tower-12:<day>`. `odds` scales the chance, up to MAX_ODDS. `patch` goes into `earned`.
 */
export function rollSubPet(foe: string, today: string, earned: Record<string, string>, dayCounted: boolean, seed: string, opts: { mark?: string; odds?: number } = {}): SubDrop {
  if (!dayCounted) return { found: null, patch: {}, why: 'no-log' }
  const pet = subPetOf(foe)
  if (!pet) return { found: null, patch: {}, why: 'none' }
  const mark = opts.mark ?? `subroll:${foe}:${today}`
  if (mark in earned) return { found: null, patch: {}, why: 'rolled' }
  const plain = ownsSubPet(pet.id, false, earned)
  if (plain && ownsSubPet(pet.id, true, earned)) return { found: null, patch: {}, why: 'all-found' }
  const used = { [mark]: today }
  const chance = pet.chance * Math.min(MAX_ODDS, Math.max(0, opts.odds ?? 1))
  if (roll(`${seed}:${mark}`) >= chance) return { found: null, patch: used, why: 'unlucky' }
  const shiny = roll(`${seed}:${mark}:shiny`) < (plain ? SHINY_CHANCE.again : SHINY_CHANCE.first)
  // The plain one again: nothing new this time.
  if (!shiny && plain) return { found: null, patch: used, why: 'dupe' }
  return { found: { pet, shiny }, patch: { ...used, [key(pet.id, shiny)]: today } }
}

/** A sure sub pet, for a mode's reward. Empty patch when it is already owned. */
export function grantSubPet(id: string, shiny: boolean, today: string, earned: Record<string, string>): Record<string, string> {
  return subPetById(id) && !ownsSubPet(id, shiny, earned) ? { [key(id, shiny)]: today } : {}
}

/** One line for after a win, or null. */
export function subDropLine(d: SubDrop, foeName: string): string | null {
  if (!d.found) return null
  const { pet, shiny } = d.found
  return `${shiny ? 'Shiny! ' : ''}${pet.name} (${SUB_RARITY[pet.rarity].name}) left ${foeName} and wants to follow you!`
}

// --- the one that follows the pet ------------------------------------------------------------------------

const BUDDY = /^buddy:([a-z]+)(:shiny)?$/

/** The follower kept in `wearing`, if it is still owned. */
export function buddyOf(wearing: string[], earned?: Record<string, string>): Found | null {
  for (const w of wearing) {
    const m = BUDDY.exec(w)
    const pet = m && subPetById(m[1])
    if (pet && (!earned || ownsSubPet(pet.id, !!m[2], earned))) return { pet, shiny: !!m[2] }
  }
  return null
}
/** The `wearing` entry for a follower. */
export const buddyTag = (b: Found | null): string[] => (b ? [`buddy:${b.pet.id}${b.shiny ? ':shiny' : ''}`] : [])
/** `wearing` with this follower (or none) in place of the old one. */
export const withBuddy = (wearing: string[], b: Found | null): string[] => [...wearing.filter((w) => !w.startsWith('buddy:')), ...buddyTag(b)]

/** Extra HP the follower gives in a solo fight on a logged day. Always under one level's worth. */
export const buddyHp = (b: Found | null) => (b ? SUB_RARITY[b.pet.rarity].hp : 0)
