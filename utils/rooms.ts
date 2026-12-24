// Rooms you walk into from the Map: the Den (sub pets) and the Stable (mounts). Each is a small walled room
// with a door at the bottom, a keeper to talk to, and the collection (beds or stalls) that opens the list.
// Pure rules (tiles, walking, what the pet faces), checked by scripts/test-rooms.mts.

import { STEP, type Dir } from './world'

export type WalkRoomId = 'den' | 'stable'

export const ROOM_W = 9
export const ROOM_H = 11

/* # wall, . floor, D the door out (walk onto it to leave). */
const TILES = [
  '#########',
  '#########',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '#.......#',
  '####D####',
]

export interface RoomThing {
  id: 'keeper' | 'collection'
  x: number
  y: number
  w: number
  h: number
}

/**
 * The keeper stands behind a counter (two rows: the keeper, then the counter in front), and the beds or
 * stalls sit behind a low rail, so the pet talks from a step away and never stands on top of either.
 */
export const ROOM_THINGS: RoomThing[] = [
  { id: 'keeper', x: 1, y: 2, w: 3, h: 2 },
  { id: 'collection', x: 5, y: 2, w: 3, h: 2 },
]
/** Where the keeper is drawn, inside its area. */
export const KEEPER_AT = { x: 2, y: 2 }
export const DOOR = { x: 4, y: 10 }

export interface RoomSpot {
  x: number
  y: number
  dir: Dir
}
/** Just inside the door, facing in. */
export const ROOM_START: RoomSpot = { x: DOOR.x, y: DOOR.y - 1, dir: 'up' }

export const roomTile = (x: number, y: number) => TILES[y]?.[x] ?? '#'
export const roomThingAt = (x: number, y: number) => ROOM_THINGS.find((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) ?? null
export const roomCanStand = (x: number, y: number) => (roomTile(x, y) === '.' || roomTile(x, y) === 'D') && !roomThingAt(x, y)

export type RoomMove = { type: 'walk' | 'bump'; to: RoomSpot } | { type: 'leave'; to: RoomSpot }

/** One step. Walking onto the door leaves the room; turning toward a wall or thing only turns the pet. */
export function roomStep(at: RoomSpot, dir: Dir): RoomMove {
  const x = at.x + STEP[dir][0]
  const y = at.y + STEP[dir][1]
  if (!roomCanStand(x, y)) return { type: 'bump', to: { ...at, dir } }
  if (roomTile(x, y) === 'D') return { type: 'leave', to: { x, y, dir } }
  return { type: 'walk', to: { x, y, dir } }
}

/** What the pet is looking at, or the door when it stands next to it facing down. */
export function roomFacing(at: RoomSpot): RoomThing['id'] | 'door' | null {
  const x = at.x + STEP[at.dir][0]
  const y = at.y + STEP[at.dir][1]
  if (roomTile(x, y) === 'D') return 'door'
  return roomThingAt(x, y)?.id ?? null
}

/** Steps to a floor tile, or up to a thing and turned toward it. Never walks out of the door. Null when there is no way. */
export function roomPath(at: RoomSpot, x: number, y: number): Dir[] | null {
  const goal = roomThingAt(x, y)
  if (!goal && (!roomCanStand(x, y) || roomTile(x, y) === 'D')) return null
  const key = (a: number, b: number) => b * ROOM_W + a
  const from = new Map<number, { prev: number; dir: Dir } | null>([[key(at.x, at.y), null]])
  const queue: [number, number][] = [[at.x, at.y]]
  const dirs = Object.keys(STEP) as Dir[]
  while (queue.length) {
    const [cx, cy] = queue.shift()!
    const last = goal ? dirs.find((d) => roomThingAt(cx + STEP[d][0], cy + STEP[d][1]) === goal) : undefined
    if (goal ? last : cx === x && cy === y) {
      const out: Dir[] = last ? [last] : []
      for (let k = key(cx, cy), p = from.get(k); p; k = p.prev, p = from.get(k)) out.unshift(p.dir)
      return out
    }
    for (const d of dirs) {
      const nx = cx + STEP[d][0]
      const ny = cy + STEP[d][1]
      if (!roomCanStand(nx, ny) || roomTile(nx, ny) === 'D' || from.has(key(nx, ny))) continue
      from.set(key(nx, ny), { prev: key(cx, cy), dir: d })
      queue.push([nx, ny])
    }
  }
  return null
}
