// The sub pet's trail: it walks one step behind the pet, on the tile the pet just left, like a follower
// in a classic pixel RPG. Pure rules, checked by scripts/test-trail.mts; the hook in
// components/pet/sub-pet-art.tsx (useTrail) keeps one per pet on the Map, in the rooms and for friends.

import { STEP, type Dir } from './world'

export interface At {
  x: number
  y: number
  dir: Dir
}
export interface Trail {
  x: number
  y: number
  /** Which way the sprite looks: the last left or right step, since a side view can't face up or down. */
  face: 'left' | 'right'
}

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }
const faceOf = (dx: number, keep: Trail['face']): Trail['face'] => (dx > 0 ? 'right' : dx < 0 ? 'left' : keep)

/**
 * Where the follower stands when it can't trail a step (first drawn, a new land, a jump): the tile behind
 * the pet, else any free tile next to it, else the pet's own tile.
 */
export function behind(at: At, canStand: (x: number, y: number) => boolean): Trail {
  const order: Dir[] = [OPPOSITE[at.dir], ...(['left', 'right', 'down', 'up'] as Dir[]).filter((d) => d !== OPPOSITE[at.dir])]
  for (const d of order) {
    const x = at.x + STEP[d][0]
    const y = at.y + STEP[d][1]
    if (canStand(x, y)) return { x, y, face: faceOf(at.x - x, 'right') }
  }
  return { x: at.x, y: at.y, face: 'right' }
}

/**
 * The follower after the pet moved from `from` to `to`. A step (or two, when updates bunch up) puts it on
 * the tile the pet left, turned the way it walks. Only turning leaves it where it is. Anything farther,
 * or no earlier spot, puts it behind the pet.
 */
export function follow(prev: Trail | null, from: At | null, to: At, canStand: (x: number, y: number) => boolean): Trail {
  if (!prev || !from) return behind(to, canStand)
  const moved = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  if (moved === 0) return prev
  if (moved > 2) return behind(to, canStand)
  return { x: from.x, y: from.y, face: faceOf(from.x - prev.x, faceOf(to.x - from.x, prev.face)) }
}
