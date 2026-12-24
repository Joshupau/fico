// The four big lands of the Map, built from a few simple strokes (fields of trees, ponds, tall grass, roads)
// so they stay easy to change. Each land is 60 by 42 tiles, ten times the old 18 by 14, split into nine
// areas of about 20 by 14. The old map of each land is kept as is in its top left area, so every saved
// spot, building, monster and boss is where it always was. Checked by scripts/test-world.mts.

import type { Land } from './page-scenes'

export const LAND_W = 60
export const LAND_H = 42
/** Where the walk into each land starts, for checking that every bit of it can be reached. */
export const WAY_IN: Record<Land, [number, number]> = { meadow: [5, 5], grove: [1, 4], lake: [1, 4], summit: [1, 7] }

/** A named part of a land. The pet finds it by walking into it. */
export interface Area {
  id: string
  land: Land
  name: string
  x: number
  y: number
  w: number
  h: number
  /** Said by the sign that stands in it (utils/world.ts THINGS). The first areas keep their old sign. */
  sign: string
}

/** Columns and rows of the nine areas. */
const COLS = [0, 20, 40, 60]
const ROWS = [0, 14, 28, 42]
const cell = (c: number, r: number) => ({ x: COLS[c], y: ROWS[r], w: COLS[c + 1] - COLS[c], h: ROWS[r + 1] - ROWS[r] })
const area = (land: Land, id: string, c: number, r: number, name: string, sign: string): Area => ({ id, land, name, ...cell(c, r), sign })

export const AREAS: Area[] = [
  area('meadow', 'town', 0, 0, 'Nest Town', ''),
  area('meadow', 'fields', 1, 0, 'Sunny Fields', 'Sunny Fields. The flowers here open a little more every day you log.'),
  area('meadow', 'hill', 2, 0, 'Windmill Hill', 'Windmill Hill. Mango Grove is just past the hill, to the east.'),
  area('meadow', 'brook', 0, 1, 'Pebble Brook', 'Pebble Brook. Cross on the planks, the pebbles are slippery.'),
  area('meadow', 'green', 1, 1, 'Picnic Green', 'Picnic Green. A good spot to sit and check what you spent today.'),
  area('meadow', 'bramble', 2, 1, 'Bramble Patch', 'Bramble Patch. Something sweet and expensive hides in the tall grass.'),
  area('meadow', 'orchard', 0, 2, 'Old Orchard', 'Old Orchard. Every tree here was planted one small coin at a time.'),
  area('meadow', 'pond', 1, 2, 'Duck Pond', 'Duck Pond. Stay on the planks!'),
  area('meadow', 'pasture', 2, 2, 'Far Pasture', 'Far Pasture. The edge of Nest Meadow. Listen for cooing about a sale.'),

  area('grove', 'core', 0, 0, 'Statue Grove', ''),
  area('grove', 'canopy', 1, 0, 'Canopy Walk', 'Canopy Walk. The mangoes up here ripen slowly, like savings.'),
  area('grove', 'glade', 2, 0, 'Firefly Glade', 'Firefly Glade. The way to Lantern Lake is east of here.'),
  area('grove', 'log', 0, 1, 'Fallen Log', 'Fallen Log. A big tree fell here and nobody bought a new one.'),
  area('grove', 'hollow', 1, 1, 'Mossy Hollow', 'Mossy Hollow. Something here keeps asking for just a little more.'),
  area('grove', 'thicket', 2, 1, 'Thorn Thicket', 'Thorn Thicket. Mind the thorns, and the tall grass.'),
  area('grove', 'spring', 0, 2, 'Hidden Spring', 'Hidden Spring. Clear water, and a quiet place to plan.'),
  area('grove', 'ruins', 1, 2, 'Old Ruins', 'Old Ruins. Someone built a big house here and ran out of money.'),
  area('grove', 'deep', 2, 2, 'Deep Woods', 'Deep Woods. Something here runs up a tab everywhere it goes.'),

  area('lake', 'shore', 0, 0, 'Lantern Shore', ''),
  area('lake', 'reeds', 1, 0, 'Reed Marsh', 'Reed Marsh. The reeds whisper about things everyone else bought.'),
  area('lake', 'point', 2, 0, 'Lighthouse Point', 'Lighthouse Point. Fan Summit is up the path to the east.'),
  area('lake', 'lilies', 0, 1, 'Lily Pads', 'Lily Pads. Hop from pad to pad, never two at once.'),
  area('lake', 'dock', 1, 1, 'Fisher\u2019s Dock', 'Fisher\u2019s Dock. Something long and quick swims under the planks.'),
  area('lake', 'cove', 2, 1, 'Quiet Cove', 'Quiet Cove. The water is still. So is your spending, today.'),
  area('lake', 'isles', 0, 2, 'Twin Isles', 'Twin Isles. Two small islands, one bridge between them.'),
  area('lake', 'falls', 1, 2, 'Silver Falls', 'Silver Falls. A bird here spends more to earn a little back.'),
  area('lake', 'mist', 2, 2, 'Misty Bank', 'Misty Bank. The far edge of the lake.'),

  area('summit', 'peak', 0, 0, 'Fan Peak', ''),
  area('summit', 'steps', 1, 0, 'Cloud Steps', 'Cloud Steps. One step at a time, like a savings plan.'),
  area('summit', 'ledge', 2, 0, 'Eagle Ledge', 'Eagle Ledge. You can see all four lands from here.'),
  area('summit', 'springs', 0, 1, 'Hot Springs', 'Hot Springs. Warm water, and no one selling anything.'),
  area('summit', 'pass', 1, 1, 'Echo Pass', 'Echo Pass. Shout a goal and hear it come back.'),
  area('summit', 'cliffs', 2, 1, 'Goat Cliffs', 'Goat Cliffs. A goat here climbs wherever the neighbors climb.'),
  area('summit', 'cave', 0, 2, 'Frost Cave', 'Frost Cave. Cold and quiet. A good place to freeze a spending urge.'),
  area('summit', 'field', 1, 2, 'Snowfield', 'Snowfield. Your steps are the only ones here.'),
  area('summit', 'crown', 2, 2, 'Sky Crown', 'Sky Crown. The top of the world. Something spends a whole payday up here.'),
]
export const areaAt = (land: string, x: number, y: number) => AREAS.find((a) => a.land === land && x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) ?? null
export const areasOf = (land: string) => AREAS.filter((a) => a.land === land)

// --- drawing the ground ---------------------------------------------------------------------------------

type Grid = string[][]
const SOLID = 'T^~'
/** A small seeded random, so a land is the same on every phone. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Pen {
  g: Grid
  r: () => number
  wall: string
}
const inside = (x: number, y: number) => x > 0 && y > 0 && x < LAND_W - 1 && y < LAND_H - 1
const set = (p: Pen, x: number, y: number, c: string) => {
  if (inside(x, y)) p.g[y][x] = c
}
/** Fill a box, now and then (`odds` 0 to 1). */
const fill = (p: Pen, x0: number, y0: number, x1: number, y1: number, c: string, odds = 1) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (p.r() < odds) set(p, x, y, c)
}
/** An oval. */
const oval = (p: Pen, cx: number, cy: number, rx: number, ry: number, c: string) => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(p, x, y, c)
}
/** A road through the corners given, one straight line after another. Over water it is planks. */
function road(p: Pen, pts: [number, number][]) {
  const paint = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < LAND_W && y < LAND_H) p.g[y][x] = p.g[y][x] === '~' || p.g[y][x] === '=' ? '=' : ':'
  }
  for (let i = 1; i < pts.length; i++) {
    let [x, y] = pts[i - 1]
    const [tx, ty] = pts[i]
    while (x !== tx) paint(x, y), (x += Math.sign(tx - x))
    while (y !== ty) paint(x, y), (y += Math.sign(ty - y))
    paint(x, y)
  }
}

/**
 * A land: the ground strokes, then the old map in the top left, then the roads, which are the only strokes
 * that touch the old map (where they leave it). The way out east is put on last.
 */
function build(old: string[], wall: string, seed: number, from: [number, number], draw: (p: Pen) => void, roads: [number, number][][], exit?: number): string[] {
  const g: Grid = Array.from({ length: LAND_H }, (_, y) => Array.from({ length: LAND_W }, (_, x) => (x === 0 || y === 0 || x === LAND_W - 1 || y === LAND_H - 1 ? wall : '.')))
  const p: Pen = { g, r: seeded(seed), wall }
  // Hedges between the areas, with gaps the roads go through. They make each area feel like a place.
  for (const x of COLS.slice(1, -1)) fill(p, x - 1, 1, x, LAND_H - 2, wall, 0.55)
  for (const y of ROWS.slice(1, -1)) fill(p, 1, y - 1, LAND_W - 2, y, wall, 0.55)
  draw(p)
  // The old map, untouched except that its way east is now a road.
  old.forEach((row, y) => [...row].forEach((c, x) => (g[y][x] = c === '>' ? ':' : c)))
  for (const r of roads) road(p, r)
  if (exit !== undefined) g[exit][LAND_W - 1] = '>'
  // Ground that can't be reached from the way in becomes wall, so no corner is walled in.
  const seen = new Set<number>()
  const todo = [from]
  while (todo.length) {
    const [x, y] = todo.pop()!
    if (x < 0 || y < 0 || x >= LAND_W || y >= LAND_H || seen.has(y * LAND_W + x) || SOLID.includes(g[y][x])) continue
    seen.add(y * LAND_W + x)
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
  }
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) if (!seen.has(y * LAND_W + x) && !SOLID.includes(g[y][x])) g[y][x] = wall
  return g.map((r) => r.join(''))
}

/** Scatter some flowers and a few trees over an area, for life. */
const dress = (p: Pen, c: number, r: number, trees = 0.04, flowers = 0.04) => {
  const a = cell(c, r)
  fill(p, a.x + 1, a.y + 1, a.x + a.w - 3, a.y + a.h - 3, p.wall, trees)
  fill(p, a.x + 1, a.y + 1, a.x + a.w - 3, a.y + a.h - 3, '*', flowers)
}

const ALL: [number, number][] = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]

export function bigLands(old: Record<Land, string[]>): Record<Land, string[]> {
  const meadow = build(
    old.meadow,
    'T',
    11,
    WAY_IN.meadow,
    (p) => {
      for (const [c, r] of ALL) dress(p, c, r)
      fill(p, 21, 1, 37, 12, '*', 0.22) // Sunny Fields
      oval(p, 46, 3, 3, 2, 'T') // Windmill Hill
      oval(p, 56, 11, 2, 2, 'T')
      fill(p, 11, 15, 12, 26, '~') // Pebble Brook
      oval(p, 29, 22, 6, 4, 'T') // Picnic Green: a ring of trees round the lawn
      oval(p, 29, 22, 4.6, 2.8, '.')
      fill(p, 26, 21, 32, 23, '*', 0.3)
      fill(p, 42, 15, 57, 26, 'w', 0.85) // Bramble Patch
      for (let x = 3; x < 18; x += 3) fill(p, x, 30, x, 39, 'T', 0.8) // Old Orchard
      oval(p, 29, 33, 7, 3.5, '~') // Duck Pond
      fill(p, 42, 30, 57, 35, 'w', 0.7) // Far Pasture
      fill(p, 42, 36, 57, 39, '*', 0.25)
      // Kept clear just east of town, by the Den, for the Stable.
      fill(p, 18, 1, 23, 3, '.')
    },
    [
      [[17, 4], [27, 4], [27, 7], [LAND_W - 1, 7]],
      [[7, 12], [7, 20], [27, 20], [27, 7]],
      [[7, 20], [7, 37], [29, 37], [29, 27], [27, 27], [27, 20]],
      [[50, 7], [50, 38], [29, 38], [29, 37]],
      [[27, 20], [50, 20]],
      [[15, 12], [15, 16], [12, 16]],
    ],
    7
  )
  const grove = build(
    old.grove,
    'T',
    23,
    WAY_IN.grove,
    (p) => {
      for (const [c, r] of ALL) dress(p, c, r, 0.12, 0.03)
      fill(p, 21, 1, 38, 2, 'T', 0.7) // Canopy Walk
      fill(p, 21, 11, 38, 12, 'T', 0.7)
      fill(p, 42, 2, 56, 11, '*', 0.18) // Firefly Glade
      fill(p, 2, 21, 17, 22, 'T') // Fallen Log
      fill(p, 2, 23, 9, 26, 'w', 0.8)
      oval(p, 30, 22, 7, 4, 'w') // Mossy Hollow
      oval(p, 30, 22, 3, 1.5, 'T')
      fill(p, 41, 15, 58, 26, 'T', 0.28) // Thorn Thicket
      fill(p, 45, 20, 56, 25, 'w', 0.8)
      oval(p, 12, 35, 5, 3.5, '~') // Hidden Spring
      for (const [x, y] of [[22, 33], [26, 33], [30, 33], [34, 33], [22, 37], [34, 37]]) fill(p, x, y, x + 1, y + 1, 'T') // Old Ruins
      fill(p, 41, 29, 58, 40, 'T', 0.3) // Deep Woods
      fill(p, 44, 34, 56, 39, 'w', 0.75)
    },
    [
      [[17, 9], [24, 9], [24, 6], [LAND_W - 1, 6]],
      [[24, 9], [24, 18], [37, 18], [37, 6]],
      [[3, 12], [3, 19], [24, 19], [24, 18]],
      [[12, 19], [12, 30], [5, 30], [5, 39], [28, 39], [28, 35], [37, 35]],
      [[37, 18], [48, 18], [48, 32], [37, 32], [37, 18]],
      [[48, 6], [48, 18]],
      [[28, 35], [28, 30], [12, 30]],
    ],
    6
  )
  const lake = build(
    old.lake,
    'T',
    37,
    WAY_IN.lake,
    (p) => {
      for (const [c, r] of ALL) dress(p, c, r, 0.04, 0.03)
      oval(p, 30, 7, 8, 3.5, '~') // Reed Marsh
      fill(p, 21, 2, 38, 12, 'w', 0.2)
      oval(p, 50, 10, 6, 2.5, '~') // Lighthouse Point
      for (let i = 0; i < 6; i++) oval(p, 4 + i * 2.6, 20 + (i % 2) * 3, 1.5, 1.2, '~') // Lily Pads
      oval(p, 30, 19, 8, 3.5, '~') // Fisher's Dock
      oval(p, 50, 18, 6, 3.5, '~') // Quiet Cove
      fill(p, 2, 29, 17, 40, '~') // Twin Isles
      oval(p, 6, 35, 3, 3, '.')
      oval(p, 13, 35, 3, 3, '.')
      fill(p, 30, 29, 31, 40, '~') // Silver Falls
      fill(p, 22, 35, 28, 39, 'w', 0.6)
      fill(p, 41, 29, 58, 36, 'w', 0.5) // Misty Bank
      oval(p, 50, 39, 7, 1.5, '~')
    },
    [
      [[17, 7], [21, 7], [21, 4], [LAND_W - 1, 4]],
      [[21, 7], [21, 22], [40, 22], [40, 4]],
      [[30, 4], [30, 22]],
      [[9, 12], [9, 26], [21, 26], [21, 22]],
      [[2, 26], [9, 26]],
      [[9, 26], [9, 35], [21, 35], [21, 26]],
      [[21, 33], [40, 33], [40, 22], [56, 22]],
      [[40, 33], [56, 33]],
      [[56, 4], [56, 33]],
    ],
    4
  )
  const summit = build(
    old.summit,
    '^',
    41,
    WAY_IN.summit,
    (p) => {
      for (const [c, r] of ALL) dress(p, c, r, 0.1, 0)
      for (let i = 0; i < 6; i++) fill(p, 21 + i * 3, 10 - i, 22 + i * 3, 12, '^', 0.8) // Cloud Steps
      oval(p, 50, 6, 6, 3, '^') // Eagle Ledge
      oval(p, 50, 6, 3, 1.2, '.')
      oval(p, 9, 21, 4, 2.5, '~') // Hot Springs
      fill(p, 21, 15, 38, 16, '^', 0.85) // Echo Pass
      fill(p, 21, 25, 38, 26, '^', 0.85)
      fill(p, 41, 15, 58, 26, '^', 0.3) // Goat Cliffs
      fill(p, 45, 19, 55, 24, 'w', 0.7)
      oval(p, 10, 35, 7, 5, '^') // Frost Cave
      oval(p, 10, 35, 4, 3, '.')
      fill(p, 21, 29, 38, 40, 'w', 0.3) // Snowfield
      oval(p, 50, 35, 7, 5, '^') // Sky Crown
      oval(p, 50, 35, 4.5, 3, '.')
    },
    [
      [[17, 7], [30, 7]],
      [[9, 12], [9, 20], [30, 20], [30, 5], [44, 5]],
      [[30, 20], [48, 20], [48, 30], [30, 30], [30, 20]],
      [[9, 20], [9, 29], [10, 29], [10, 35]],
      [[10, 29], [30, 29]],
      [[30, 30], [30, 38], [50, 38], [50, 35]],
      [[40, 5], [40, 12], [50, 12], [50, 6]],
    ]
  )
  return { meadow, grove, lake, summit }
}
