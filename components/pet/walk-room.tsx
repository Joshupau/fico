'use client'

// A room you walk into from the Map (the Den or the Stable): walk with the arrows, the keyboard or a tap,
// walk up to the keeper to talk, and walk up to the beds or stalls to open the collection. Walking back
// onto the door goes back to the Map. Rules in utils/rooms.ts; the keepers are drawn in room-scene.tsx.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { OnMount } from '@/components/pet/mount-art'
import { PixelPet } from '@/components/pet/pixel-pet'
import { KEEPERS, KeeperSprite } from '@/components/pet/room-scene'
import { Follower } from '@/components/pet/sub-pet-art'
import { TextBox } from '@/components/pet/text-box'
import { Pad } from '@/ionic-pages/WorldPage'
import { playSound } from '@/lib/sound'
import { rideOf, rideStepMs } from '@/utils/mounts'
import type { PetState } from '@/utils/pet'
import { DOOR, ROOM_H, ROOM_START, ROOM_THINGS, ROOM_W, roomFacing, roomPath, roomStep, roomTile, type RoomSpot, type WalkRoomId } from '@/utils/rooms'
import type { Dir } from '@/utils/world'

const STEP_MS = 170
const TURN: Record<Dir, number> = { down: 0, right: -Math.PI / 2, left: Math.PI / 2, up: Math.PI }
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }

// --- art: 8 pixels a tile ------------------------------------------------------------------------------------

const PX = 8
const PAL: Record<string, string> = {
  a: '#5A3A22', A: '#3E2716', g: '#4E7A3A', G: '#35562A', l: '#F0C040', L: '#B5730E', c: '#C98A4B',
  p: '#9A6234', P: '#6E4220', h: '#E8C25A', H: '#B9922F', f: '#7A5A3A', F: '#5E4429',
  d: '#1E140C', w: '#F4EEE0', k: '#0B1020',
}

function roomArt(room: WalkRoomId): string[][] {
  const W = ROOM_W * PX
  const H = ROOM_H * PX
  const g = Array.from({ length: H }, () => Array<string>(W).fill('.'))
  const put = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y][x] = c)
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c)
  }
  const den = room === 'den'
  for (let ty = 0; ty < ROOM_H; ty++)
    for (let tx = 0; tx < ROOM_W; tx++) {
      const t = roomTile(tx, ty)
      const x0 = tx * PX
      const y0 = ty * PX
      for (let y = 0; y < PX; y++)
        for (let x = 0; x < PX; x++) {
          const gx = x0 + x
          const gy = y0 + y
          if (t === '#') {
            const back = ty < 2 && tx > 0 && tx < ROOM_W - 1
            if (den) put(gx, gy, back ? ((gx * 7 + gy * 3) % 11 === 0 ? 'A' : 'a') : 'A')
            else put(gx, gy, back ? (gx % 8 === 0 ? 'P' : 'p') : 'P')
          } else if (den) put(gx, gy, (gx * 5 + gy * 3) % 13 === 0 ? 'G' : 'g')
          else put(gx, gy, (gx * 3 + gy * 7) % 17 === 0 ? 'h' : gy % 8 === 7 ? 'F' : 'f')
        }
    }
  // The wall's foot, a dark line where the back wall meets the floor.
  fill(PX, 2 * PX - 1, (ROOM_W - 1) * PX - 1, 2 * PX - 1, den ? 'A' : 'P')
  // Door: a dark way out with a light step.
  fill(DOOR.x * PX + 1, DOOR.y * PX, DOOR.x * PX + PX - 2, DOOR.y * PX + PX - 1, 'd')
  fill(DOOR.x * PX + 1, DOOR.y * PX, DOOR.x * PX + PX - 2, DOOR.y * PX, den ? 'L' : 'h')
  if (den) {
    // Roots and two lanterns on the back wall.
    for (const x of [10, 26, 41, 55, 64]) for (let y = 0; y < 4 + (x % 5); y++) put(x + (y % 3 === 2 ? 1 : 0), y, 'A')
    for (const x of [27, 60]) {
      fill(x, 5, x + 3, 9, 'l')
      fill(x + 1, 10, x + 2, 10, 'L')
      put(x + 1, 4, 'L')
    }
    // Three round beds: the collection.
    const c = ROOM_THINGS.find((t) => t.id === 'collection')!
    for (let i = 0; i < c.w; i++) {
      const cx = (c.x + i) * PX + 4
      const cy = c.y * PX + 5
      for (let y = -3; y <= 2; y++) for (let x = -4; x <= 3; x++) if ((x + 0.5) ** 2 / 16 + (y + 0.5) ** 2 / 9 <= 1) put(cx + x, cy + y, (x + 0.5) ** 2 / 16 + (y + 0.5) ** 2 / 9 > 0.5 ? 'L' : 'c')
    }
  } else {
    // A horseshoe and a window on the back wall.
    for (const [x, y] of [[27, 8], [27, 7], [28, 6], [29, 6], [30, 7], [30, 8]] as const) put(x, y, 'l')
    fill(46, 3, 57, 9, 'k')
    fill(47, 4, 56, 8, '#')
    // Stalls: boards between them and hay on the floor.
    const c = ROOM_THINGS.find((t) => t.id === 'collection')!
    fill(c.x * PX, c.y * PX + 5, (c.x + c.w) * PX - 1, c.y * PX + 7, 'h')
    for (let i = 0; i <= c.w; i++) fill((c.x + i) * PX - (i === c.w ? 1 : 0), c.y * PX - 6, (c.x + i) * PX - (i === c.w ? 1 : 0), c.y * PX + 7, 'P')
    fill(c.x * PX, c.y * PX - 6, (c.x + c.w) * PX - 1, c.y * PX - 6, 'P')
  }
  return g
}

function RoomArt({ room }: { room: WalkRoomId }) {
  const paths = useMemo(() => {
    const g = roomArt(room)
    const by: Record<string, string> = {}
    g.forEach((row, y) => {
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
  }, [room])
  return (
    <svg viewBox={`0 0 ${ROOM_W * PX} ${ROOM_H * PX}`} shapeRendering="crispEdges" aria-hidden="true" className="absolute inset-0 h-full w-full">
      {paths.map(([c, d]) => (
        <path key={c} d={d} fill={c === '#' ? '#9FD3F0' : PAL[c]} />
      ))}
    </svg>
  )
}

// --- the room ------------------------------------------------------------------------------------------------

export interface WalkRoomProps {
  room: WalkRoomId
  state: PetState
  /** The room's name, for the top bar. */
  title: string
  /** What the keeper says, one page at a time. */
  lines: string[]
  /** The beds or stalls: their name, what the text box says there, and the button label. */
  collection: { name: string; line: string; open: string }
  /** Up to three found creatures, drawn resting on the beds or in the stalls. */
  residents?: ReactNode[]
  /** The collection list, shown over the room when opened. */
  children: ReactNode
}

export function WalkRoom({ room, state, title, lines, collection, residents = [], children }: WalkRoomProps) {
  const history = useHistory()
  const { pathname } = useLocation()
  const here = useRef(pathname)
  const keeper = KEEPERS[room]
  const name = state.name || 'Fico'
  const [spot, setSpot] = useState<RoomSpot>(ROOM_START)
  const [open, setOpen] = useState(false)
  const [talk, setTalk] = useState(0)
  const at = useRef(spot)
  const held = useRef<Dir | null>(null)
  const route = useRef<Dir[]>([])
  const timer = useRef(0)
  const stepMs = rideStepMs(STEP_MS, rideOf(state.drawn))
  const pace = useRef(stepMs)
  pace.current = stepMs

  const leave = useCallback(() => {
    playSound('back')
    held.current = null
    route.current = []
    if (history.length > 1) history.goBack()
    else history.replace('/pet/world')
  }, [history])

  const go = useCallback(
    (dir: Dir) => {
      const move = roomStep(at.current, dir)
      if (move.type === 'leave') return leave()
      const turned = at.current.dir !== dir
      at.current = move.to
      setSpot(move.to)
      if (move.type === 'walk') playSound('step')
      else if (turned) playSound('bump')
      timer.current = window.setTimeout(() => {
        timer.current = 0
        const next = held.current ?? route.current.shift()
        if (next) go(next)
      }, pace.current)
    },
    [leave]
  )
  const press = useCallback(
    (dir: Dir) => {
      if (open) return
      held.current = dir
      route.current = []
      if (!timer.current) go(dir)
    },
    [go, open]
  )
  const release = useCallback((dir?: Dir) => {
    if (!dir || held.current === dir) held.current = null
  }, [])
  const walkTo = (x: number, y: number) => {
    if (open) return
    const path = roomPath(at.current, x, y)
    if (!path) return playSound('bump')
    held.current = null
    route.current = path
    if (!timer.current && path.length) go(route.current.shift()!)
  }

  const facing = roomFacing(spot)
  const act = useCallback(() => {
    if (facing === 'keeper') {
      playSound('select')
      setTalk((n) => n + 1)
    } else if (facing === 'collection') {
      playSound('open')
      setOpen(true)
    } else if (facing === 'door') leave()
  }, [facing, leave])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (pathname !== here.current) return
      if (e.key === 'Escape' && open) return setOpen(false)
      if (open) return
      const dir = KEYS[e.key]
      if (dir) {
        e.preventDefault()
        if (!e.repeat) press(dir)
      } else if (e.key === 'Enter' || e.key === ' ') {
        if ((e.target as HTMLElement)?.closest?.('button, a, input')) return
        e.preventDefault()
        act()
      }
    }
    const up = (e: KeyboardEvent) => KEYS[e.key] && release(KEYS[e.key])
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [press, release, act, open, pathname])
  useEffect(() => () => clearTimeout(timer.current), [])

  const idle = `Walk up to ${keeper.name} to talk, or to the ${collection.name.toLowerCase()} to see who is here.`
  const box =
    facing === 'keeper'
      ? { speaker: keeper.name, line: lines[talk % Math.max(1, lines.length)] ?? '' }
      : facing === 'collection'
        ? { speaker: collection.name, line: collection.line }
        : facing === 'door'
          ? { speaker: 'Door', line: 'The way back to the Map.' }
          : { speaker: title, line: idle }
  const label = facing === 'keeper' ? (talk ? 'Keep talking' : `Talk to ${keeper.name}`) : facing === 'collection' ? collection.open : facing === 'door' ? 'Back to the Map' : 'Nothing here'

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <button type="button" onClick={leave} className="game-outline h-11 shrink-0 bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <span aria-hidden="true">◀{'\uFE0E'} </span>Map
        </button>
        <h1 className="min-w-0 flex-1 truncate font-heading text-lg leading-tight text-foreground sm:text-xl">{title}</h1>
        <button type="button" onClick={() => setOpen(true)} className="h-11 shrink-0 border-2 border-(--ink) bg-card px-3 text-xs font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {collection.name}
        </button>
      </div>

      <Board room={room} spot={spot} stepMs={stepMs} state={state} residents={residents} onTile={walkTo} label={`${title}. ${name} is inside with ${keeper.name}.`} />

      <TextBox key={`${box.speaker}:${box.line}`} speaker={box.speaker} pages={[box.line]} className="mt-3 min-h-[6.75rem] shrink-0" />

      <div className="mt-3 flex shrink-0 items-center justify-between gap-4">
        <Pad onPress={press} onRelease={release} />
        <div className="grid min-w-0 flex-1 justify-items-center gap-2">
          <button type="button" onClick={act} disabled={!facing} className="h-14 w-full max-w-60 truncate bg-primary px-3 text-base font-semibold text-primary-foreground disabled:opacity-40">
            {label}
          </button>
          <p className="text-center text-xs text-muted-foreground max-lg:hidden">Arrow keys to walk, Enter to talk or open</p>
          <p className="text-center text-xs text-muted-foreground lg:hidden">Or tap the floor to walk there</p>
        </div>
      </div>

      {open && (
        <section aria-label={collection.name} className="absolute inset-0 z-10 flex flex-col border-2 border-(--ink) bg-background">
          <div className="flex shrink-0 items-center gap-2 border-b-2 border-(--ink) p-2">
            <h2 className="min-w-0 flex-1 truncate px-1 font-heading text-lg text-foreground">{collection.name}</h2>
            <button type="button" autoFocus onClick={() => setOpen(false)} className="h-11 shrink-0 border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">{children}</div>
        </section>
      )}
    </div>
  )
}

function Board({ room, spot, stepMs, state, residents, onTile, label }: { room: WalkRoomId; spot: RoomSpot; stepMs: number; state: PetState; residents: ReactNode[]; onTile: (x: number, y: number) => void; label: string }) {
  const view = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = view.current!
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // The whole room always fits: the tile size follows the room's box.
  const tile = size ? Math.max(16, Math.floor(Math.min(size.w / ROOM_W, size.h / ROOM_H))) : 0
  const W = tile * ROOM_W
  const H = tile * ROOM_H
  const ox = size ? Math.floor((size.w - W) / 2) : 0
  const oy = size ? Math.floor((size.h - H) / 2) : 0
  const keeperAt = ROOM_THINGS.find((t) => t.id === 'keeper')!
  const beds = ROOM_THINGS.find((t) => t.id === 'collection')!
  return (
    <div
      ref={view}
      role="img"
      aria-label={label}
      onClick={(e) => {
        if (!tile) return
        const r = e.currentTarget.getBoundingClientRect()
        onTile(Math.floor((e.clientX - r.left - e.currentTarget.clientLeft - ox) / tile), Math.floor((e.clientY - r.top - e.currentTarget.clientTop - oy) / tile))
      }}
      className="relative min-h-40 flex-1 cursor-pointer touch-manipulation overflow-hidden border-2 border-(--ink) bg-[#1B1410]"
    >
      {size && (
        <div className="absolute" style={{ left: ox, top: oy, width: W, height: H }}>
          <RoomArt room={room} />
          {residents.slice(0, beds.w).map((r, i) => (
            <div key={i} className="pointer-events-none absolute flex items-end justify-center" style={{ left: (beds.x + i) * tile, top: (beds.y - 0.45) * tile, width: tile, height: tile * 1.2, zIndex: beds.y * 2 + 2 }}>
              {r}
            </div>
          ))}
          <div className="pointer-events-none absolute" style={{ left: keeperAt.x * tile + tile * 0.1, top: (keeperAt.y - 0.6) * tile, width: tile * 0.8, height: tile * 1.5, zIndex: keeperAt.y * 2 + 2 }}>
            <KeeperSprite room={room} className="h-full w-full" />
          </div>
          <div className="world-slide absolute" style={{ zIndex: spot.y * 2 + 3, width: tile, height: tile, transform: `translate(${spot.x * tile}px, ${spot.y * tile}px)`, transitionDuration: `${stepMs}ms` }}>
            <div key={`${spot.x},${spot.y}`} className="world-hop absolute bottom-0" style={{ left: -tile / 6, width: tile * 1.33, height: tile * 1.66 }}>
              <OnMount wear={state.drawn} left={spot.dir === 'left'}>
                <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={TURN[spot.dir]} className="h-full w-full" />
              </OnMount>
              <Follower wear={state.drawn} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

