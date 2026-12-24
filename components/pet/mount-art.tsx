'use client'

// Mounts on screen: a small pixel animal with a saddle, side on and facing right. The body is the same
// for every mount, and each shape adds its own head piece (mane, horns, antlers, tusks, fur). A Shiny one
// is turned around the color wheel with a sparkle, like a Shiny sub pet. Rules in utils/mounts.ts.

import { useMemo } from 'react'
import { Sparkle } from '@/components/pet/sub-pet-art'
import { cn } from '@/lib/utils'
import { rideOf, type Mount, type MountShape, type Ride } from '@/utils/mounts'

const W = 28
const H = 20
const INK = '#0B1020'
const SHINY_FILTER = 'hue-rotate(150deg) saturate(1.35) brightness(1.08)'

type Grid = string[][]
const blank = (): Grid => Array.from({ length: H }, () => Array<string>(W).fill('.'))
const put = (g: Grid, x: number, y: number, c: string) => {
  if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c
}
const rect = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c)
}
const dots = (g: Grid, pts: [number, number][], c: string) => pts.forEach(([x, y]) => put(g, x, y, c))

/** The pixel grid for a shape: b body, d shade, m mane, h horn, s saddle, y trim, e eye, n nose. */
export function mountGrid(shape: MountShape): Grid {
  const g = blank()
  const low = shape === 'boar' || shape === 'ox' || shape === 'yak'
  const big = shape === 'yak' || shape === 'moose' || shape === 'ox'
  // Body: a wide oval.
  const rx = big ? 9 : 8
  for (let y = 7; y <= 14; y++)
    for (let x = 2; x <= 22; x++) {
      const nx = (x - 12) / rx
      const ny = (y - 11) / 3.6
      if (nx * nx + ny * ny <= 1) put(g, x, y, y >= 13 ? 'd' : 'b')
    }
  // Legs, shorter on the low ones, with dark hooves.
  const legTop = 14
  const legEnd = low ? 17 : 18
  for (const x of [6, 9, 15, 18]) {
    rect(g, x, legTop, x + 1, legEnd - 1, x === 9 || x === 18 ? 'd' : 'b')
    rect(g, x, legEnd, x + 1, legEnd, 'd')
  }
  // Neck and head.
  if (low) {
    rect(g, 19, 7, 22, 11, 'b')
    rect(g, 23, 8, 25, 11, 'b')
    rect(g, 24, 11, 25, 11, 'd')
    put(g, 22, 8, 'e')
    put(g, 25, 9, 'n')
  } else {
    rect(g, 18, 5, 20, 9, 'b')
    rect(g, 19, 3, 23, 6, 'b')
    rect(g, 24, 4, 25, 6, 'b')
    rect(g, 24, 6, 25, 6, 'd')
    put(g, 22, 4, 'e')
    put(g, 25, 5, shape === 'reindeer' ? 'r' : 'n')
    put(g, 19, 2, 'b')
  }
  // Tail.
  rect(g, 2, 8, 2, 11, 'm')
  put(g, 1, 11, 'm')
  // Saddle with a gold trim.
  rect(g, 9, 6, 14, 7, 's')
  rect(g, 9, 8, 14, 8, 'y')
  rect(g, 12, 9, 12, 12, 's')

  if (shape === 'pony') {
    rect(g, 17, 3, 17, 9, 'm')
    dots(g, [[18, 2], [19, 1], [20, 2], [18, 3]], 'm')
  }
  if (shape === 'goat') {
    dots(g, [[19, 1], [18, 0], [21, 2], [21, 1], [20, 0]], 'h')
    dots(g, [[24, 7], [24, 8], [25, 7]], 'm')
  }
  if (shape === 'stag' || shape === 'reindeer') {
    dots(g, [[20, 1], [20, 0], [19, 0], [21, 1], [22, 0], [18, 1], [17, 0]], 'h')
    if (shape === 'reindeer') dots(g, [[13, 5], [14, 5]], 'r')
  }
  if (shape === 'moose') {
    rect(g, 16, 0, 19, 1, 'h')
    rect(g, 21, 0, 24, 1, 'h')
    dots(g, [[20, 2], [16, 2], [24, 2]], 'h')
    dots(g, [[23, 7], [23, 8]], 'm')
  }
  if (shape === 'ram') {
    dots(g, [[19, 2], [18, 2], [17, 3], [17, 4], [17, 5], [18, 6], [19, 6], [18, 4]], 'h')
    rect(g, 4, 6, 16, 6, 'm')
  }
  if (shape === 'boar') {
    dots(g, [[25, 12], [26, 11], [26, 12]], 'h')
    dots(g, [[19, 6], [17, 6], [15, 5], [7, 6], [5, 7], [21, 6]], 'm')
    put(g, 21, 7, 'm')
  }
  if (shape === 'ox') dots(g, [[20, 6], [19, 5], [18, 5], [23, 6], [24, 5], [25, 4]], 'h')
  if (shape === 'yak') {
    for (let x = 4; x <= 20; x += 2) rect(g, x, 14, x, 15, 'm')
    rect(g, 19, 12, 22, 13, 'm')
    dots(g, [[20, 6], [19, 5], [19, 4], [24, 6], [25, 5], [25, 4]], 'h')
  }
  // A dark outline around everything, the way the other sprites have one.
  const filled = g.map((row) => row.map((c) => c !== '.'))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (filled[y][x]) continue
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled[y + dy]?.[x + dx])
      if (near) g[y][x] = 'k'
    }
  return g
}

const HORN: Partial<Record<MountShape, string>> = { reindeer: '#7A4A1E', moose: '#E8D9B0' }

function palette(m: Mount): Record<string, string> {
  const [body, shade, mane] = m.colors
  return { b: body, d: shade, m: mane, h: m.shape === 'stag' ? mane : HORN[m.shape] || '#F4E9D0', s: '#B3261E', y: '#F0C040', e: INK, n: shade, r: '#E2453A', k: INK }
}

/** A pixel mount. `hidden` draws a dark shape for one not found yet. */
export function MountSprite({ ride, hidden, flip, label, className }: { ride: Ride; hidden?: boolean; /** Face left. */ flip?: boolean; label?: string; className?: string }) {
  const paths = useMemo(() => {
    const g = mountGrid(ride.mount.shape)
    const pal = palette(ride.mount)
    const by: Record<string, string> = {}
    g.forEach((row, y) => row.forEach((c, x) => c !== '.' && (by[c] = (by[c] ?? '') + `M${x} ${y}h1v1h-1z`)))
    return Object.entries(by).map(([c, d]) => ({ c, fill: hidden ? (c === 'k' ? INK : '#2A3247') : pal[c], d }))
  }, [ride.mount, hidden])
  return (
    <span className={cn('relative inline-block', className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        shapeRendering="crispEdges"
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className="block h-full w-full"
        style={{ transform: flip ? 'scaleX(-1)' : undefined, filter: ride.shiny && !hidden ? SHINY_FILTER : undefined }}
      >
        {paths.map((p) => (
          <path key={p.c} d={p.d} fill={p.fill} />
        ))}
      </svg>
      {ride.shiny && !hidden && <Sparkle className="absolute -right-0.5 -top-0.5 size-[26%]" />}
    </span>
  )
}

/** The Stable on the Map: a little red barn door with a horseshoe over it, where mounts rest. 28 x 26. */
export function StableSprite({ className }: { className?: string }) {
  const paths = useMemo(() => {
    const w = 28
    const h = 26
    const g: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'))
    const set = (x: number, y: number, c: string) => x >= 0 && x < w && y >= 0 && y < h && (g[y][x] = c)
    // Roof: a peak of dark planks.
    for (let y = 2; y < 10; y++) for (let x = 13 - y - 1; x <= 14 + y; x++) set(x, y, y === 2 || x === 13 - y - 1 || x === 14 + y ? 'k' : (x + y) % 3 ? 'R' : 'r')
    // Walls.
    for (let y = 10; y < 26; y++) for (let x = 2; x < 26; x++) set(x, y, x === 2 || x === 25 || y === 25 ? 'k' : x % 4 === 0 ? 'r' : 'R')
    // Door with a white cross.
    for (let y = 14; y < 25; y++) for (let x = 9; x < 19; x++) set(x, y, x === 9 || x === 18 || y === 14 ? 'W' : x - 9 === y - 14 || 18 - x === y - 14 ? 'W' : 'D')
    // Horseshoe over the door.
    for (const [x, y] of [[12, 8], [12, 7], [13, 6], [14, 6], [15, 7], [15, 8]] as const) set(x, y, 'y')
    // Hay out of the loft.
    for (const [x, y] of [[11, 11], [12, 12], [13, 11], [14, 12], [15, 11], [16, 12]] as const) set(x, y, 'h')
    const pal: Record<string, string> = { k: INK, R: '#B3261E', r: '#7E1A14', W: '#F4EEE0', D: '#5A1410', y: '#F0C040', h: '#E8C25A' }
    const by: Record<string, string> = {}
    g.forEach((row, y) => row.forEach((c, x) => c !== '.' && (by[c] = (by[c] ?? '') + `M${x} ${y}h1v1h-1z`)))
    return Object.entries(by).map(([c, d]) => ({ fill: pal[c], d }))
  }, [])
  return (
    <svg viewBox="0 0 28 26" shapeRendering="crispEdges" aria-hidden="true" className={className}>
      {paths.map((p) => (
        <path key={p.fill} d={p.d} fill={p.fill} />
      ))}
    </svg>
  )
}

/**
 * The pet sitting on its mount. Wrap the pet's sprite in it, inside the pet's box: with no mount in
 * `wear` it draws the pet as it is. `left` turns the mount to face left.
 */
export function OnMount({ wear, left, children }: { wear: string[]; left?: boolean; children: React.ReactNode }) {
  const r = rideOf(wear)
  if (!r) return <>{children}</>
  return (
    <>
      <MountSprite ride={r} flip={left} className="pointer-events-none absolute -bottom-[2%] left-1/2 h-[58%] w-full -translate-x-1/2" />
      <div className="absolute inset-x-0 -top-[25%] bottom-[25%]">{children}</div>
    </>
  )
}
