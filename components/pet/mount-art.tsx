'use client'

// Mounts on screen, in the pet's own voxel style (lib/pixel-fico/engine.ts mount()): the mount alone for
// the Stable list, and the pet sitting in the saddle wherever it rides (the Map and the rooms), drawn as
// one model so the two turn and shade together. Rules in utils/mounts.ts.

import { useMemo } from 'react'
import { PixelPet } from '@/components/pet/pixel-pet'
import { Sparkle } from '@/components/pet/sub-pet-art'
import { cn } from '@/lib/utils'
import { rideOf, rideTag, type Ride } from '@/utils/mounts'

const INK = '#0B1020'
/** A mount on its own, turned three-quarters. `hidden` draws a dark shape for one not found yet. */
export function MountSprite({ ride, hidden, flip, label, className }: { ride: Ride; hidden?: boolean; /** Face left. */ flip?: boolean; label?: string; className?: string }) {
  return (
    <span className={cn('relative inline-block', className)}>
      <PixelPet piece="mount" wear={[rideTag(ride)!]} locked={hidden} spin={false} facing={flip ? Math.PI / 2 - 0.5 : -Math.PI / 2 + 0.5} label={label} className="h-full w-full" />
      {ride.shiny && !hidden && <Sparkle className="absolute -right-0.5 -top-0.5 size-[26%]" />}
    </span>
  )
}

/** Whether the pet in `wear` is riding, so its box can be made bigger to fit the mount. */
export const isRiding = (wear: string[]) => !!rideOf(wear)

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

