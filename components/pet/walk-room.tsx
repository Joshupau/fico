'use client'

// A room you walk into from the Map (the Den or the Stable): walk with the arrows, the keyboard or a tap,
// walk up to the keeper to talk, and walk up to the beds or stalls to open the collection. Walking back
// onto the door goes back to the Map. Rules in utils/rooms.ts; the keepers are drawn in room-scene.tsx.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { isRiding } from '@/components/pet/mount-art'
import { PixelPet } from '@/components/pet/pixel-pet'
import { KEEPERS, KeeperSprite } from '@/components/pet/room-scene'
import { TrailFollower, useTrail } from '@/components/pet/sub-pet-art'
import { StepDust, useStepTiming } from '@/components/pet/walker'
import { TextBox } from '@/components/pet/text-box'
import { Pad } from '@/ionic-pages/WorldPage'
import { playSound } from '@/lib/sound'
import { rideOf, rideStepMs } from '@/utils/mounts'
import type { PetState } from '@/utils/pet'
import { DOOR, KEEPER_AT, ROOM_H, ROOM_START, ROOM_THINGS, ROOM_W, roomFacing, roomPath, roomCanStand, roomStep, roomTile, type RoomSpot, type WalkRoomId } from '@/utils/rooms'
import type { Dir } from '@/utils/world'

const STEP_MS = 170
const TURN: Record<Dir, number> = { down: 0, right: -Math.PI / 2, left: Math.PI / 2, up: Math.PI }
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }

// --- art: 8 pixels a tile ------------------------------------------------------------------------------------

const PX = 8
const PAL: Record<string, string> = {
  // Den: earth, roots, moss, lanterns, wood.
  a: '#6A4428', A: '#4A2E19', b: '#583820', g: '#5C8A3E', G: '#466F2E', j: '#76A24E', l: '#FFD25E', L: '#B5730E', c: '#C98A4B', C: '#9A6234',
  m: '#E2453A', M: '#F4EEE0', r: '#B5654A', R: '#8A4A2E',
  // Stable: planks, hay, beams.
  p: '#A86C3A', P: '#7A4A22', q: '#8E5A2E', h: '#E8C25A', H: '#B9922F', f: '#9A6B40', F: '#6E4826', n: '#3B2616',
  d: '#1E140C', w: '#F4EEE0', k: '#0B1020', s: '#9FD3F0', S: '#D8F0FF', i: '#5A6A80',
}
const hash = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 97

function roomArt(room: WalkRoomId): string[][] {
  const W = ROOM_W * PX
  const H = ROOM_H * PX
  const g = Array.from({ length: H }, () => Array<string>(W).fill('.'))
  const put = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y][x] = c)
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c)
  }
  const oval = (cx: number, cy: number, rx: number, ry: number, fn: (d: number) => string | null) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        if (d <= 1) { const c = fn(d); if (c) put(x, y, c) }
      }
  }
  const den = room === 'den'
  const wallFoot = 2 * PX
  // Walls and floor.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = roomTile(Math.floor(x / PX), Math.floor(y / PX))
      const n = hash(x >> 1, y >> 1)
      if (t === '#') {
        const back = y < wallFoot && x >= PX && x < W - PX
        if (den) put(x, y, back ? (y % 5 === 4 ? 'b' : n < 12 ? 'A' : 'a') : n < 30 ? 'b' : 'A')
        else put(x, y, back ? ((x - 8) % 6 === 0 ? 'P' : n < 8 ? 'q' : 'p') : (y % 6 === 0 ? 'n' : 'P'))
      } else if (den) put(x, y, n < 14 ? 'G' : n > 88 ? 'j' : 'g')
      else {
        // Floor planks: 4px boards with a dark seam, joints staggered row by row, a nail at each joint.
        const row = Math.floor(y / 4)
        const joint = (x + row * 11) % 24
        put(x, y, y % 4 === 3 ? 'F' : joint === 0 ? 'F' : joint === 1 && y % 4 === 1 ? 'n' : n < 10 ? 'q' : 'f')
      }
    }
  // Where the back wall meets the floor.
  fill(PX, wallFoot - 1, W - PX - 1, wallFoot - 1, den ? 'A' : 'n')
  // Door.
  fill(DOOR.x * PX + 1, DOOR.y * PX, DOOR.x * PX + PX - 2, DOOR.y * PX + PX - 1, 'd')
  fill(DOOR.x * PX, DOOR.y * PX, DOOR.x * PX, DOOR.y * PX + PX - 1, den ? 'C' : 'n')
  fill(DOOR.x * PX + PX - 1, DOOR.y * PX, DOOR.x * PX + PX - 1, DOOR.y * PX + PX - 1, den ? 'C' : 'n')
  fill(DOOR.x * PX + 1, DOOR.y * PX - 1, DOOR.x * PX + PX - 2, DOOR.y * PX - 1, den ? 'L' : 'h')
  const keeper = ROOM_THINGS.find((t) => t.id === 'keeper')!
  const beds = ROOM_THINGS.find((t) => t.id === 'collection')!
  const kx0 = keeper.x * PX, kx1 = (keeper.x + keeper.w) * PX - 1, ky = (keeper.y + 1) * PX
  const bx0 = beds.x * PX, bx1 = (beds.x + beds.w) * PX - 1, byy = beds.y * PX
  if (den) {
    // Roots down the back wall, and two lanterns.
    for (const x of [10, 25, 47, 61]) for (let y = 0; y < 5 + (x % 4); y++) put(x + (y % 4 === 3 ? 1 : 0), y, 'A')
    for (const x of [22, 50]) {
      put(x + 1, 3, 'L'); put(x + 2, 3, 'L')
      fill(x, 4, x + 3, 8, 'l'); fill(x, 4, x + 3, 4, 'L'); fill(x, 8, x + 3, 8, 'L')
      put(x + 1, 6, 'M')
    }
    // A shelf of jars between the counter and the beds.
    fill(34, 9, 41, 9, 'C')
    for (const [x, c] of [[35, 'm'], [37, 'l'], [39, 'j']] as const) { fill(x, 6, x + 1, 8, c); put(x, 5, 'C'); put(x + 1, 5, 'C') }
    // A round woven rug in the middle.
    oval(36, 54, 16, 10, (d) => (d > 0.82 ? 'R' : d > 0.6 ? 'r' : d > 0.35 ? 'c' : d > 0.15 ? 'r' : 'c'))
    // Mushrooms and flowers in the corners.
    for (const [x, y] of [[10, 74], [13, 77], [60, 72], [63, 76], [59, 36]] as const) { fill(x - 1, y, x + 1, y, 'm'); put(x, y - 1, 'm'); put(x - 1, y, 'M'); fill(x, y + 1, x, y + 2, 'M') }
    for (const [x, y] of [[18, 80], [54, 80], [62, 50], [10, 52]] as const) { put(x, y, 'l'); put(x + 1, y + 1, 'j') }
    // The counter: a wooden top with a darker front, and a little book on it.
    fill(kx0 + 1, ky, kx1 - 1, ky + 1, 'c'); fill(kx0 + 1, ky + 2, kx1 - 1, ky + PX - 2, 'C'); fill(kx0 + 1, ky + PX - 1, kx1 - 1, ky + PX - 1, 'A')
    for (let x = kx0 + 4; x < kx1 - 2; x += 6) fill(x, ky + 3, x, ky + PX - 2, 'L')
    fill(kx1 - 7, ky - 2, kx1 - 3, ky - 1, 'm'); fill(kx1 - 7, ky - 2, kx1 - 7, ky - 1, 'M')
    // Beds: three round cushions, and a low rail in front of them.
    for (let i = 0; i < beds.w; i++) oval(bx0 + i * PX + 3.5, byy + 5, 4, 2.6, (d) => (d > 0.55 ? 'C' : d > 0.25 ? 'c' : 'r'))
    fill(bx0, byy + PX + 3, bx1, byy + PX + 4, 'C')
    for (let x = bx0; x <= bx1; x += 4) fill(x, byy + PX + 2, x + 1, byy + PX + 7, 'L')
  } else {
    // A cross beam, a window, a horseshoe and a coil of rope on the back wall.
    fill(PX, 3, W - PX - 1, 4, 'P')
    fill(26, 6, 35, 13, 'k'); fill(27, 7, 34, 12, 's'); fill(30, 7, 31, 12, 'k'); fill(27, 9, 34, 9, 'k'); put(28, 8, 'S'); put(33, 11, 'S')
    for (const [x, y] of [[44, 9], [44, 8], [45, 7], [46, 7], [47, 8], [47, 9]] as const) put(x, y, 'l')
    oval(56, 10, 3, 3, (d) => (d > 0.45 ? 'H' : null)); put(56, 6, 'H')
    // The counter: a plank on two barrels, with a bucket.
    for (const x of [kx0 + 1, kx1 - 6]) { fill(x, ky + 1, x + 5, ky + PX - 1, 'P'); fill(x, ky + 3, x + 5, ky + 3, 'i'); fill(x, ky + 6, x + 5, ky + 6, 'i') }
    fill(kx0, ky - 1, kx1, ky, 'p'); fill(kx0, ky + 1, kx1, ky + 1, 'n')
    fill(kx0 + 9, ky - 4, kx0 + 13, ky - 2, 'i'); fill(kx0 + 10, ky - 4, kx0 + 12, ky - 4, 's')
    // Stalls: hay inside, boards between them, and a low gate in front.
    fill(bx0, byy + 3, bx1, byy + PX - 1, 'h')
    for (let x = bx0; x <= bx1; x++) if (hash(x, 3) < 30) put(x, byy + 3 + (x % 3), 'H')
    for (let i = 0; i <= beds.w; i++) { const x = Math.min(bx1, bx0 + i * PX); fill(x, byy - 6, x, byy + PX + 6, 'P') }
    fill(bx0, byy - 6, bx1, byy - 6, 'P')
    fill(bx0, byy + PX + 2, bx1, byy + PX + 3, 'P'); fill(bx0, byy + PX + 6, bx1, byy + PX + 6, 'P')
    for (let i = 0; i < beds.w; i++) for (let t = 0; t < 4; t++) put(bx0 + i * PX + 2 + t, byy + PX + 2 + t, 'P')
    // Hay bales in a corner and loose straw.
    fill(9, 66, 20, 77, 'h'); fill(9, 71, 20, 71, 'H'); fill(14, 66, 14, 77, 'H'); fill(9, 77, 20, 77, 'H')
    for (const [x, y] of [[52, 60], [58, 78], [30, 74], [40, 48], [22, 44], [62, 40]] as const) { put(x, y, 'h'); put(x + 1, y, 'H'); put(x + 2, y - 1, 'h') }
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
        <path key={c} d={d} fill={PAL[c]} />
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
  const keeperAt = KEEPER_AT
  const beds = ROOM_THINGS.find((t) => t.id === 'collection')!
  const trail = useTrail(spot, roomCanStand, room)
  const timing = useStepTiming(spot.x, spot.y, stepMs)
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
      className="relative isolate min-h-40 flex-1 cursor-pointer touch-manipulation overflow-hidden border-2 border-(--ink) bg-[#1B1410]"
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
          <TrailFollower wear={state.drawn} trail={trail} tile={tile} stepMs={stepMs} />
          <StepDust x={spot.x} y={spot.y} tile={tile} dir={spot.dir} big={isRiding(state.drawn)} />
          <div className="world-slide absolute" style={{ zIndex: spot.y * 2 + 3, width: tile, height: tile, transform: `translate(${spot.x * tile}px, ${spot.y * tile}px)`, ...timing }}>
            <div className="absolute bottom-0" style={isRiding(state.drawn) ? { left: -tile, width: tile * 3, height: tile * 3 } : { left: -tile / 6, width: tile * 1.33, height: tile * 1.66 }}>
              <PixelPet ride piece={state.look} wear={state.drawn} spin={false} facing={TURN[spot.dir]} step={`${room}:${spot.x},${spot.y}`} stepMs={stepMs} className="h-full w-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

