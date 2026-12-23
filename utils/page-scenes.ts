// Gamified Fico, the other pages: the Wishlist shop, the Investments garden, the Categories index and
// the Trail map. Pure rules, checked by scripts/test-page-scenes.mts. Like utils/pet-scene.ts, every
// value here is also written as text beside the art.

// --- Wishlist: a shop -------------------------------------------------------------------------------

export type Ware = 'phone' | 'laptop' | 'shoe' | 'shirt' | 'bag' | 'watch' | 'plane' | 'game' | 'camera' | 'headphones' | 'book' | 'house' | 'car' | 'gift'

/** Which thing stands on the shelf, from the words in its name. Anything unknown is a wrapped gift. */
const WARES: [Ware, RegExp][] = [
  ['headphones', /\b(headphones?|headset|earphones?|earbuds?|airpods?|speakers?)\b/],
  ['laptop', /\b(laptop|macbook|computer|pc|monitor|keyboard|tablet|ipad|tv|television)\b/],
  ['phone', /\b(phone|iphone|cellphone|smartphone|android|samsung|xiaomi|galaxy|pixel)\b/],
  ['camera', /\b(camera|gopro|lens|drone)\b/],
  ['game', /\b(game|games|gaming|console|playstation|ps[45]|xbox|nintendo|switch|controller|steam)\b/],
  ['watch', /\b(watch|smartwatch|relo|garmin)\b/],
  ['shoe', /\b(shoes?|sneakers?|sapatos|boots?|sandals?|tsinelas|slippers?|heels|nike|adidas)\b/],
  ['bag', /\b(bag|backpack|purse|luggage|suitcase|maleta|wallet)\b/],
  ['shirt', /\b(shirt|t-?shirt|clothes|damit|jacket|hoodie|dress|pants|jeans|shorts|uniform|polo)\b/],
  ['plane', /\b(trip|flight|travel|vacation|holiday|biyahe|bakasyon|ticket|tickets|plane|tour|hotel)\b/],
  ['book', /\b(books?|libro|course|class|tuition|kindle)\b/],
  ['car', /\b(car|kotse|motor|motorcycle|scooter|bike|bicycle|bisikleta|vehicle|van)\b/],
  ['house', /\b(house|bahay|condo|rent|bed|sofa|couch|table|chair|desk|fridge|ref|aircon|fan|kitchen|furniture|washing|mattress|lamp)\b/],
]
export function wareFor(name: string): Ware {
  const n = name.toLowerCase()
  return WARES.find(([, re]) => re.test(n))?.[0] ?? 'gift'
}

/**
 * How one price compares with what is safe to spend until payday. `usable` null: no answer yet.
 * Each item is judged on its own, so two that both fit may not fit together.
 */
export function affordable(price: number, usable: number | null): { fits: boolean; pct: number; short: number } | null {
  if (usable === null || !(price > 0)) return null
  const have = Math.max(0, usable)
  return { fits: have >= price, pct: Math.min(100, (have / price) * 100), short: Math.max(0, price - have) }
}

// --- Investments: a garden --------------------------------------------------------------------------

/** From a small drooping plant (well under what was put in) to one in full bloom. */
export type Growth = 'droop' | 'sprout' | 'leafy' | 'bush' | 'bloom' | 'picked'
export function growthFor(gainPct: number, sold: boolean): Growth {
  if (sold) return 'picked'
  const g = Number(gainPct) || 0
  if (g <= -10) return 'droop'
  if (g < 1) return 'sprout'
  if (g < 10) return 'leafy'
  if (g < 25) return 'bush'
  return 'bloom'
}
export const GROWTH_NAME: Record<Growth, string> = {
  droop: 'Needs time',
  sprout: 'Sprout',
  leafy: 'Growing',
  bush: 'Growing well',
  bloom: 'In bloom',
  picked: 'Picked',
}

/** Gain with returns counted, as a share of what was put in. */
export const gainPctOf = (principal: number, value: number, returns: number) => (principal > 0 ? ((value - principal + returns) / principal) * 100 : 0)

// --- Categories: an index ---------------------------------------------------------------------------

/** Three digits, like the numbered entries of an index. */
export const entryNo = (i: number) => `No. ${String(i + 1).padStart(3, '0')}`

export interface IndexEntry {
  id: string
  parentId?: string | null
  transactionCount?: number
}
/** Ids with an entry filled in: used at least once, or a main category with a used one under it. */
export function filledEntries(list: IndexEntry[]): Set<string> {
  const out = new Set<string>()
  for (const c of list) {
    if (!c.transactionCount) continue
    out.add(c.id)
    if (c.parentId) out.add(c.parentId)
  }
  return new Set(list.filter((c) => out.has(c.id)).map((c) => c.id))
}

// --- Trail: a town map ------------------------------------------------------------------------------

export type Land = 'meadow' | 'grove' | 'lake' | 'summit'
/** The four lands of the trail, split where the pet grows up. */
export const LANDS: { id: Land; name: string; from: number; to: number }[] = [
  { id: 'meadow', name: 'Nest Meadow', from: 1, to: 2 },
  { id: 'grove', name: 'Mango Grove', from: 3, to: 5 },
  { id: 'lake', name: 'Lantern Lake', from: 6, to: 8 },
  { id: 'summit', name: 'Fan Summit', from: 9, to: 12 },
]
export const landAt = (level: number) => LANDS.find((l) => level >= l.from && level <= l.to) ?? LANDS[LANDS.length - 1]
