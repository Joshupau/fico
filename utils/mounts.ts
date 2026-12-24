// Mounts: creatures the pet rides on the Map. Same idea as sub pets (utils/sub-pets.ts): very rare finds
// with a rarity from Common to Legendary, a still rarer Shiny look, kept in a collection (the Stable on
// the Map). A mount makes every step on the Map quicker, and gives a little HP and a block in fights.
//
// Where they come from: the four land mounts jump out with wild monsters in that land's tall grass, the
// bosses carry the rarer ones, and four monsters keep a ride with wheels (a mini, a jeep, a motorcycle and
// the Splurge Dragon's sports car). Each place rolls once a day.
//
// Fair by design (fico-fair-levels): nothing here reads an amount. A roll happens only on a day that
// counts (something logged, or "Nothing spent"), and it is seeded by the pet id, the place and the day,
// so fighting again can't change it. The fight help only counts on logged days, in solo fights, and the
// mount plus the strongest sub pet stay under what one level gives.
//
// Kept in the pet row, so no new table: `mount:<id>` and `mount:<id>:shiny` in `earned` once found,
// `mountroll:<where>:<day>` once that place rolled that day, and `ride:<id>` or `ride:<id>:shiny` in
// `wearing` for the one being ridden. `wearing` goes everywhere the pet is drawn, so friends see it too.

import { roll } from './loot'
import { SHINY_CHANCE, SUB_RARITY, type SubRarity } from './sub-pets'

export type MountRarity = SubRarity

/** What each rarity gives: steps take `speed` of the usual time; `hp` and `block` in solo fights on logged days. */
export const MOUNT_RARITY: Record<MountRarity, { speed: number; hp: number; block: number }> = {
  common: { speed: 0.88, hp: 1, block: 0 },
  uncommon: { speed: 0.82, hp: 1, block: 1 },
  rare: { speed: 0.76, hp: 2, block: 1 },
  epic: { speed: 0.7, hp: 2, block: 2 },
  legendary: { speed: 0.62, hp: 3, block: 2 },
}

/** The body the art draws, with its own head piece. */
export type MountShape = 'pony' | 'goat' | 'stag' | 'ram' | 'boar' | 'ox' | 'moose' | 'yak' | 'reindeer' | 'moto' | 'car' | 'jeep' | 'mini' | 'sleigh'

export type MountFrom = { wild: string } | { boss: string } | { foe: string }
/** Where a mount comes from: a roll after a win, or a gift on a date (`MM-dd`) to everyone who opens Fico that day. */
export type MountSource = MountFrom | { gift: string }

export interface Mount {
  id: string
  name: string
  rarity: MountRarity
  shape: MountShape
  /** Body, dark edge and mane colors. */
  colors: [string, string, string]
  /** Found with wild monsters in this land's tall grass, carried by this boss, or won from this monster. */
  from: MountSource
  /** Chance that one counted find rolls it. */
  chance: number
  about: string
}

export const MOUNTS: Mount[] = [
  { id: 'pony', name: 'Hay Pony', rarity: 'common', shape: 'pony', colors: ['#D9A066', '#7A4A1E', '#F4E3B5'], from: { wild: 'meadow' }, chance: 0.06, about: 'Trots to the Bank and back before lunch.' },
  { id: 'goat', name: 'Mango Goat', rarity: 'uncommon', shape: 'goat', colors: ['#F2E6C8', '#7A6A45', '#F0A630'], from: { wild: 'grove' }, chance: 0.04, about: 'Climbs any hill. Eats only the fallen mangoes.' },
  { id: 'stag', name: 'Lantern Stag', rarity: 'rare', shape: 'stag', colors: ['#A8744A', '#4E2E14', '#FFE08A'], from: { wild: 'lake' }, chance: 0.025, about: 'Its antlers glow over the planks at night.' },
  { id: 'ram', name: 'Cliff Ram', rarity: 'rare', shape: 'ram', colors: ['#E9E4DA', '#5B5248', '#B9AE9C'], from: { wild: 'summit' }, chance: 0.025, about: 'Never slips. Never rushes a choice either.' },
  { id: 'boar', name: 'Moss Boar', rarity: 'epic', shape: 'boar', colors: ['#6E8B4E', '#2F4220', '#B5D98A'], from: { boss: 'golem' }, chance: 0.03, about: 'Grew moss while the golem stood still.' },
  { id: 'ox', name: 'Bramble Ox', rarity: 'epic', shape: 'ox', colors: ['#8A5A3C', '#3B2416', '#E8D2A8'], from: { boss: 'ogre' }, chance: 0.03, about: 'Pulls a cart. Never fills it.' },
  { id: 'moose', name: 'Tide Moose', rarity: 'epic', shape: 'moose', colors: ['#5E7FA3', '#24384F', '#BFD6EC'], from: { boss: 'leech' }, chance: 0.03, about: 'Wades through the lake so you don\u2019t have to.' },
  { id: 'reindeer', name: 'Sleigh Reindeer', rarity: 'epic', shape: 'reindeer', colors: ['#A0643A', '#4A2A12', '#E2453A'], from: { boss: 'yeti' }, chance: 0.03, about: 'Ran from the Gift-Rush Yeti. Carries one gift each.' },
  { id: 'mini', name: 'Moth Mini', rarity: 'rare', shape: 'mini', colors: ['#F2B705', '#2A2F3A', '#BFE6FF'], from: { foe: 'moth' }, chance: 0.025, about: 'A round little car for morning errands only.' },
  { id: 'jeep', name: 'Toad Trailer', rarity: 'epic', shape: 'jeep', colors: ['#5E7F3A', '#26282E', '#BFE6FF'], from: { foe: 'toad' }, chance: 0.02, about: 'Goes off the trend road, through any mud.' },
  { id: 'moto', name: 'Fog Rider', rarity: 'epic', shape: 'moto', colors: ['#1D63B5', '#2A2F3A', '#C9D2DE'], from: { foe: 'fog' }, chance: 0.02, about: 'A little motorcycle that never skips a receipt stop.' },
  { id: 'car', name: 'Treat Cruiser', rarity: 'legendary', shape: 'car', colors: ['#C81E1E', '#24272F', '#BFE6FF'], from: { foe: 'dragon' }, chance: 0.01, about: 'The Splurge Dragon\u2019s sports car, with a rear wing. Paid for in full.' },
  { id: 'sleigh', name: 'Santa\u2019s Sleigh', rarity: 'epic', shape: 'sleigh', colors: ['#C8102E', '#E8B023', '#1E7A44'], from: { gift: '12-25' }, chance: 0, about: 'A Christmas gift for everyone who opens Fico on December 25. The sack is still full.' },
  { id: 'yak', name: 'Cloud Yak', rarity: 'legendary', shape: 'yak', colors: ['#F4F1FA', '#5C5578', '#C9B8F0'], from: { boss: 'colossus' }, chance: 0.01, about: 'Walks on the clouds above Fan Summit.' },
]
/** Rides with wheels: driven, not ridden. */
export const hasWheels = (m: Mount) => m.shape === 'moto' || m.shape === 'car' || m.shape === 'jeep' || m.shape === 'mini'
/** Rides drawn as vehicles (wheels or runners), a little smaller than the animals. */
export const isVehicle = (m: Mount) => hasWheels(m) || m.shape === 'sleigh'
export const isGift = (m: Mount): m is Mount & { from: { gift: string } } => 'gift' in m.from
export const mountById = (id: string) => MOUNTS.find((m) => m.id === id)
export const mountOfLand = (land: string) => MOUNTS.find((m) => 'wild' in m.from && m.from.wild === land)
export const mountOfBoss = (boss: string) => MOUNTS.find((m) => 'boss' in m.from && m.from.boss === boss)
export const mountOfFoe = (foe: string) => MOUNTS.find((m) => 'foe' in m.from && m.from.foe === foe)
export const mountRarityName = (r: MountRarity) => SUB_RARITY[r].name

const key = (id: string, shiny: boolean) => `mount:${id}${shiny ? ':shiny' : ''}`
export const ownsMount = (id: string, shiny: boolean, earned: Record<string, string>) => key(id, shiny) in earned

/**
 * The gift mount for this local day (`yyyy-MM-dd`), when it isn't owned yet. Just opening Fico that day is
 * enough: a gift for everyone, so it reads no amount and needs no log. `patch` goes into `earned`.
 */
export function giftMount(today: string, earned: Record<string, string>): { mount: Mount; patch: Record<string, string> } | null {
  const mount = MOUNTS.find((m) => isGift(m) && m.from.gift === today.slice(5))
  if (!mount || ownsMount(mount.id, false, earned)) return null
  return { mount, patch: { [key(mount.id, false)]: today } }
}

export interface Ride {
  mount: Mount
  shiny: boolean
}
/** Every mount found, plain and Shiny. */
export const mountsFound = (earned: Record<string, string>): Ride[] => MOUNTS.flatMap((mount) => [false, true].filter((s) => ownsMount(mount.id, s, earned)).map((shiny) => ({ mount, shiny })))

export type MountDrop = { found: Ride; patch: Record<string, string> } | { found: null; patch: Record<string, string>; why: 'no-log' | 'none' | 'rolled' | 'all-found' | 'unlucky' | 'dupe' }

/**
 * The roll after a win: `where` is `{ wild: land }` for a tall-grass fight, `{ boss: id }` or `{ foe: id }`. `seed` is
 * the pet's id. `patch` goes into `earned`.
 */
export function rollMount(where: MountFrom, today: string, earned: Record<string, string>, dayCounted: boolean, seed: string): MountDrop {
  if (!dayCounted) return { found: null, patch: {}, why: 'no-log' }
  const mount = 'wild' in where ? mountOfLand(where.wild) : 'boss' in where ? mountOfBoss(where.boss) : mountOfFoe(where.foe)
  if (!mount) return { found: null, patch: {}, why: 'none' }
  const mark = `mountroll:${'wild' in where ? `wild-${where.wild}` : 'boss' in where ? where.boss : `foe-${where.foe}`}:${today}`
  if (mark in earned) return { found: null, patch: {}, why: 'rolled' }
  const plain = ownsMount(mount.id, false, earned)
  if (plain && ownsMount(mount.id, true, earned)) return { found: null, patch: {}, why: 'all-found' }
  const used = { [mark]: today }
  if (roll(`${seed}:${mark}`) >= mount.chance) return { found: null, patch: used, why: 'unlucky' }
  const shiny = roll(`${seed}:${mark}:shiny`) < (plain ? SHINY_CHANCE.again : SHINY_CHANCE.first)
  if (!shiny && plain) return { found: null, patch: used, why: 'dupe' }
  return { found: { mount, shiny }, patch: { ...used, [key(mount.id, shiny)]: today } }
}

/** One line for after a win, or null. */
export function mountDropLine(d: MountDrop): string | null {
  if (!d.found) return null
  const { mount, shiny } = d.found
  return `${shiny ? 'Shiny! ' : ''}${hasWheels(mount) ? `The ${mount.name} (${mountRarityName(mount.rarity)}) is yours to drive!` : `A ${mount.name} (${mountRarityName(mount.rarity)}) lets you ride it!`} Find it at the Stable.`
}

// --- the one being ridden -----------------------------------------------------------------------------------

const RIDE = /^ride:([a-z]+)(:shiny)?$/

/** The mount kept in `wearing`, if it is still owned (when `earned` is given). */
export function rideOf(wearing: string[], earned?: Record<string, string>): Ride | null {
  for (const w of wearing) {
    const m = RIDE.exec(w)
    const mount = m && mountById(m[1])
    if (mount && (!earned || ownsMount(mount.id, !!m[2], earned))) return { mount, shiny: !!m[2] }
  }
  return null
}
export const rideTag = (r: Ride | null): string | null => (r ? `ride:${r.mount.id}${r.shiny ? ':shiny' : ''}` : null)
/** The `ride:` entry in `wearing` when that mount is still owned, else null. */
export const ownedRide = (wearing: string[], earned: Record<string, string>) => rideTag(rideOf(wearing, earned))

/** How long one Map step takes while riding. */
export const rideStepMs = (base: number, r: Ride | null) => Math.round(base * (r ? MOUNT_RARITY[r.mount.rarity].speed : 1))
/** Percent quicker than walking, for labels. */
export const rideSpeedPct = (r: MountRarity) => Math.round((1 / MOUNT_RARITY[r].speed - 1) * 100)
/** Extra HP and first-hit block in a solo fight on a logged day. */
export const rideHelp = (r: Ride | null) => (r ? { hp: MOUNT_RARITY[r.mount.rarity].hp, block: MOUNT_RARITY[r.mount.rarity].block } : { hp: 0, block: 0 })
