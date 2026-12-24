'use client'

// Rooms you walk into from the Map: the Den (sub pets), the Stable (mounts) and the Tower hall. The pet
// steps in through the door, and the room's keeper talks. Tap the keeper or "Next" for the next line.
// Each room is a flat pixel picture (walls, floor and props) drawn with the shared pixel Sprite.

import { useMemo, useState, type ReactNode } from 'react'
import { OnMount } from '@/components/pet/mount-art'
import { PixelPet } from '@/components/pet/pixel-pet'
import { Sprite, blank, put, type Grid } from '@/components/pet/pixel-sprites'
import { cn } from '@/lib/utils'
import type { PetState } from '@/utils/pet'

export type RoomId = 'den' | 'stable' | 'tower'

/** Who keeps each room. */
export const KEEPERS: Record<RoomId, { name: string; title: string }> = {
  den: { name: 'Old Moss', title: 'Den keeper' },
  stable: { name: 'Hal', title: 'Stable hand' },
  tower: { name: 'Warden Pip', title: 'Tower warden' },
}

const RW = 96
const RH = 40

/** Room colors by letter. */
const ROOM_PAL: Record<string, string> = {
  // Den: earth walls, roots, moss floor, lanterns.
  a: '#5A3A22', A: '#3E2716', g: '#4E7A3A', G: '#35562A', l: '#F0C040', L: '#B5730E',
  // Stable: plank walls, hay, stall boards.
  p: '#9A6234', P: '#6E4220', h: '#E8C25A', H: '#B9922F', f: '#7A5A3A',
  // Tower: stone, torches, stairs.
  s: '#6F7A8C', S: '#4C5566', t: '#8E99AB', r: '#E2453A', o: '#FF9A3C',
  // Shared.
  d: '#1E140C', w: '#F4EEE0',
}

function roomGrid(room: RoomId): Grid {
  const g = blank(RW, RH)
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c)
  }
  const floorY = 30
  if (room === 'den') {
    for (let y = 0; y < floorY; y++) for (let x = 0; x < RW; x++) put(g, x, y, (x * 7 + y * 3) % 11 === 0 ? 'A' : 'a')
    // Roots hanging from the ceiling.
    for (const x of [14, 33, 52, 71, 88]) for (let y = 0; y < 5 + (x % 4); y++) put(g, x + (y % 3 === 2 ? 1 : 0), y, 'A')
    fill(0, floorY, RW - 1, RH - 1, 'g')
    for (let x = 0; x < RW; x += 3) put(g, x, floorY, 'G')
    // Lanterns.
    for (const x of [24, 62]) {
      fill(x, 8, x + 3, 12, 'l')
      fill(x + 1, 13, x + 2, 13, 'L')
      put(g, x + 1, 7, 'L')
    }
    // Round burrow door on the left.
    for (let y = 14; y < floorY; y++) for (let x = 1; x < 15; x++) if (((x - 8) / 7) ** 2 + ((y - floorY) / 15) ** 2 <= 1) put(g, x, y, 'd')
    // Little beds for the sub pets.
    for (const x of [70, 82]) fill(x, 27, x + 9, 29, 'L')
  }
  if (room === 'stable') {
    for (let y = 0; y < floorY; y++) for (let x = 0; x < RW; x++) put(g, x, y, x % 8 === 0 ? 'P' : 'p')
    fill(0, floorY, RW - 1, RH - 1, 'f')
    for (let x = 1; x < RW; x += 4) put(g, x, floorY + 2 + (x % 3), 'h')
    // A big open door on the left.
    fill(2, 10, 15, floorY - 1, 'd')
    for (let y = 10; y < floorY; y++) put(g, 2 + Math.round(((y - 10) / 19) * 13), y, 'w')
    // Stall boards and hay bales on the right.
    for (const x of [60, 78]) fill(x, 18, x + 1, floorY - 1, 'P')
    fill(60, 18, 95, 18, 'P')
    for (const x of [64, 82]) {
      fill(x, 24, x + 9, floorY - 1, 'h')
      fill(x, 26, x + 9, 26, 'H')
    }
    // Horseshoe on the wall.
    for (const [x, y] of [[46, 9], [46, 8], [47, 7], [48, 7], [49, 8], [49, 9]] as const) put(g, x, y, 'l')
  }
  if (room === 'tower') {
    for (let y = 0; y < floorY; y++) for (let x = 0; x < RW; x++) put(g, x, y, y % 6 === 5 || (x + (Math.floor(y / 6) % 2) * 6) % 12 === 0 ? 'S' : 's')
    fill(0, floorY, RW - 1, RH - 1, 't')
    for (let x = 0; x < RW; x += 8) fill(x, floorY, x, RH - 1, 'S')
    // Arched door on the left.
    for (let y = 12; y < floorY; y++) for (let x = 2; x < 16; x++) if (y > 17 || ((x - 8.5) / 6.5) ** 2 + ((y - 18) / 6) ** 2 <= 1) put(g, x, y, 'd')
    // Torches.
    for (const x of [28, 56]) {
      fill(x, 10, x + 1, 14, 'P')
      fill(x - 1, 7, x + 2, 9, 'o')
      fill(x, 6, x + 1, 6, 'r')
    }
    // Stairs going up on the right.
    for (let i = 0; i < 6; i++) fill(70 + i * 4, floorY - 1 - i * 3, RW - 1, floorY - 1, i % 2 ? 'S' : 't')
  }
  return g
}

/** The keepers: a small villager with the room's own hat and coat. 16 x 24. */
function keeperGrid(room: RoomId): Grid {
  const g = blank(16, 24)
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c)
  }
  // Head and face.
  fill(5, 5, 10, 10, 'k')
  put(g, 6, 7, 'e')
  put(g, 9, 7, 'e')
  fill(7, 9, 8, 9, 'm')
  // Coat, arms, legs.
  fill(4, 11, 11, 19, 'c')
  fill(2, 12, 3, 17, 'c')
  fill(12, 12, 13, 17, 'c')
  fill(2, 17, 3, 18, 'k')
  fill(12, 17, 13, 18, 'k')
  fill(5, 20, 6, 23, 'b')
  fill(9, 20, 10, 23, 'b')
  fill(4, 15, 11, 15, 'B')
  if (room === 'den') {
    // A green hood, a white beard and a lantern.
    fill(4, 2, 11, 5, 'c')
    fill(3, 4, 4, 10, 'c')
    fill(11, 4, 12, 10, 'c')
    fill(6, 10, 9, 13, 'w')
    fill(13, 18, 15, 21, 'l')
  }
  if (room === 'stable') {
    // A wide straw hat and a pitchfork.
    fill(1, 3, 14, 4, 'h')
    fill(4, 0, 11, 3, 'h')
    fill(4, 2, 11, 2, 'H')
    for (let y = 2; y < 23; y++) put(g, 15, y, 'H')
    for (const x of [13, 15]) fill(x, 0, x, 2, 't')
    put(g, 14, 2, 't')
  }
  if (room === 'tower') {
    // A round helmet with a plume, and a big key.
    fill(4, 2, 11, 5, 't')
    fill(5, 1, 10, 1, 't')
    fill(7, 0, 8, 0, 'r')
    fill(5, 5, 10, 5, 'S')
    fill(14, 10, 15, 13, 'l')
    for (let y = 14; y < 20; y++) put(g, 14, y, 'l')
    put(g, 15, 18, 'l')
  }
  return g
}

/** The room fills its box and is cut at the sides or the top, never stretched, so the floor stays. */
function RoomArt({ grid }: { grid: Grid }) {
  const paths = useMemo(() => {
    const by: Record<string, string> = {}
    grid.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        const c = row[x]
        let n = 1
        while (row[x + n] === c) n++
        if (c !== '.') by[c] = (by[c] ?? '') + `M${x} ${y}h${n}v1h-${n}z`
        x += n
      }
    })
    return Object.entries(by)
  }, [grid])
  return (
    <svg viewBox={`0 0 ${RW} ${RH}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true" className="absolute inset-0 h-full w-full">
      {paths.map(([c, d]) => (
        <path key={c} d={d} fill={ROOM_PAL[c]} />
      ))}
    </svg>
  )
}

const KEEPER_PAL: Record<RoomId, Record<string, string>> = {
  den: { k: '#F2C9A0', e: '#04060A', m: '#B5654A', c: '#4E7A3A', B: '#35562A', b: '#5A3A22', w: '#F4EEE0', l: '#F0C040' },
  stable: { k: '#D9A374', e: '#04060A', m: '#9A4A32', c: '#2F6BB3', B: '#1F4A80', b: '#6E4220', h: '#E8C25A', H: '#9A6234', t: '#B3BFD0' },
  tower: { k: '#F2C9A0', e: '#04060A', m: '#B5654A', c: '#2B3F8F', B: '#F0C040', b: '#3B3F4A', t: '#B3BFD0', S: '#6F7A8C', r: '#E2453A', l: '#F0C040' },
}

export function KeeperSprite({ room, className }: { room: RoomId; className?: string }) {
  const grid = useMemo(() => keeperGrid(room), [room])
  return <Sprite grid={grid} pal={KEEPER_PAL[room]} className={cn('game-bob', className)} />
}

/**
 * The room at the top of a page: the pet walks in, the keeper stands on the right and says `lines`, one
 * at a time. `extra` is drawn on the far side of the room (the tower puts the next foe on its stairs).
 */
export function RoomScene({ room, state, lines, extra, className }: { room: RoomId; state: PetState; lines: string[]; extra?: ReactNode; className?: string }) {
  const grid = useMemo(() => roomGrid(room), [room])
  const [at, setAt] = useState(0)
  const keeper = KEEPERS[room]
  const line = lines.length ? lines[at % lines.length] : ''
  const next = () => setAt((n) => n + 1)
  return (
    <section aria-label={`${keeper.name}, ${keeper.title}`} className={className}>
      <div className="relative mx-auto h-44 max-w-xl overflow-hidden border-2 border-(--ink) bg-[#1B2A41] sm:h-52">
        <RoomArt grid={grid} />
        {extra}
        <div className="room-enter absolute bottom-[6%] left-[16%] h-24 w-20 sm:h-28 sm:w-24">
          <OnMount wear={state.drawn}>
            <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={-Math.PI / 2 + 0.5} className="h-full w-full" />
          </OnMount>
        </div>
        <button type="button" onClick={next} aria-label={`Talk to ${keeper.name}`} className="absolute bottom-[6%] left-[50%] h-24 w-16 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-28 sm:w-[4.7rem]">
          <KeeperSprite room={room} className="h-full w-full" />
        </button>
      </div>
      <div className="game-window mx-auto mt-2 flex max-w-xl items-start gap-3 p-3" aria-live="polite">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {keeper.name} · {keeper.title}
          </p>
          <p className="mt-1 text-sm leading-snug text-foreground">{line}</p>
        </div>
        {lines.length > 1 && (
          <button type="button" onClick={next} className="inline-flex h-11 shrink-0 items-center gap-1 border-2 border-(--ink) bg-secondary px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Next <span aria-hidden="true" className="game-blink">▼{'\uFE0E'}</span>
          </button>
        )}
      </div>
    </section>
  )
}
