'use client'

// Small flat pixel sprites for the gamified screens (goal nests, bill envelopes, trail flags). They use
// the voxel pet's colour ramps and its 1px near-black outline, so a nest on Goals and the pet on Home
// read as one drawing style. Drawn as SVG rects (crisp at any size, cheap in long lists); the voxel
// canvas is kept for the pet itself, where turning matters.

import { useMemo, type CSSProperties } from 'react'
import type { EnvelopeState, NestStage } from '@/utils/pet-scene'
import { cn } from '@/lib/utils'

const OUTLINE = '#04060A'
/** Colours by letter, taken from the ramps in lib/pixel-fico/engine.ts. */
const PAL: Record<string, string> = {
  t: '#55320A', // twig deep
  w: '#86560E', // twig
  s: '#C2841B', // straw
  y: '#E3AA45', // straw light
  e: '#F1E8D6', // egg shell
  E: '#DCCDB2', // egg shade
  k: '#00A3A0', // speckle
  n: '#004C99', // navy (flap, shaft)
  b: '#0066CC', // Fico blue
  c: '#00D9CC', // cyan vane
  g: '#2ECC71', // green
  G: '#1C9A5B', // green deep
  o: '#F0A630', // envelope gold
  O: '#FFD064', // envelope light
  q: '#B5730E', // envelope shade
  r: '#D9304A', // seal red
  a: '#FF6B35', // amber (late)
  l: '#B3BFD0', // slate light (locked)
  L: '#7D8BA1', // slate
}

export type Grid = string[][]
export const blank = (w: number, h: number): Grid => Array.from({ length: h }, () => Array(w).fill('.'))
export const put = (g: Grid, x: number, y: number, c: string) => {
  x = Math.round(x)
  y = Math.round(y)
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c
}

/** Draw the grid as runs of rects, with a 1px outline around everything filled. */
export function Sprite({ grid, pal = PAL, className, style, label }: { grid: Grid; pal?: Record<string, string>; className?: string; style?: CSSProperties; label?: string }) {
  const rects = useMemo(() => {
    const h = grid.length
    const w = grid[0].length
    const at = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? grid[y][x] : '.')
    const out: { x: number; y: number; n: number; c: string }[] = []
    for (let y = -1; y <= h; y++) {
      let run: { x: number; c: string } | null = null
      for (let x = -1; x <= w + 1; x++) {
        let c = at(x, y)
        if (c === '.' && x <= w && (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.')) c = '#'
        const col = c === '.' ? null : c === '#' ? OUTLINE : pal[c]
        if (run && (!col || col !== run.c)) {
          out.push({ x: run.x, y, n: x - run.x, c: run.c })
          run = null
        }
        if (col && !run) run = { x, c: col }
      }
    }
    return { out, w: w + 2, h: h + 2 }
  }, [grid, pal])
  return (
    <svg
      viewBox={`-1 -1 ${rects.w} ${rects.h}`}
      shapeRendering="crispEdges"
      className={cn('block', className)}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects.out.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.n} height={1} fill={r.c} />
      ))}
    </svg>
  )
}

/* ---------- Goals: a nest that gets built as the goal fills ---------- */

const NW = 30
const NH = 20
/** Rows of bowl, from the bottom, at each stage. */
const NEST_ROWS = [0, 3, 5, 7, 8]

function nestGrid(stage: NestStage, reached: boolean): Grid {
  const g = blank(NW, NH)
  const cx = 14.5
  // Egg in a finished nest, drawn first so the bowl's front covers its lower half.
  if (reached) {
    for (let y = 2; y < 15; y++)
      for (let x = 8; x < 22; x++) {
        const d = ((x - cx) / 4.6) ** 2 + ((y - 8.5) / (y < 8.5 ? 5.8 : 5)) ** 2
        if (d > 1) continue
        const speck = (x * 7 + y * 5) % 11 === 0
        put(g, x, y, speck ? 'k' : x > cx + 1.5 || y > 11 ? 'E' : 'e')
      }
    // A feather for the tail fan, stuck in the side of the nest.
    for (let t = 0; t < 10; t++) put(g, 25 - t * 0.35, 11 - t, 'n')
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const r = Math.hypot(x, y * 0.8)
        if (r > 2.4) continue
        put(g, 21.7 + x, 0 + 2 + y, r < 0.9 ? 'g' : r < 1.7 ? 'b' : 'c')
      }
  }
  if (stage === 0) {
    // Just a few twigs on the ground, waiting.
    const twigs: [number, number, number][] = [
      [6, 18, 6],
      [13, 17, 7],
      [20, 18, 5],
    ]
    for (const [x0, y0, len] of twigs) for (let i = 0; i < len; i++) put(g, x0 + i, y0 - (i % 3 === 2 ? 1 : 0), i % 2 ? 'w' : 's')
    return g
  }
  const rows = NEST_ROWS[stage]
  const top = NH - rows
  for (let y = top; y < NH; y++)
    for (let x = 0; x < NW; x++) {
      // A shallow bowl: wide at the rim, narrower at the bottom.
      const d = ((x - cx) / 14) ** 2 + ((y - (NH - 9)) / 9) ** 2
      if (d > 1 || y < NH - 9) continue
      const band = (x + 2 * y) % 5
      const c = y === top ? (band < 2 ? 'y' : 's') : band === 0 ? 't' : band < 3 ? 'w' : 's'
      put(g, x, y, c)
    }
  return g
}

export function NestSprite({ pct, stage, reached, className }: { pct: number; stage: NestStage; reached: boolean; className?: string }) {
  const grid = useMemo(() => nestGrid(stage, reached), [stage, reached])
  return <Sprite grid={grid} className={className} label={reached ? 'Finished nest with an egg' : `Nest ${Math.round(pct)}% built`} />
}

/* ---------- Bills: an envelope ---------- */

const EW = 24
const EH = 18

function envelopeGrid(state: EnvelopeState): Grid {
  const g = blank(EW, EH)
  const open = state === 'paid' || state === 'received'
  const income = state === 'income' || state === 'received'
  const y0 = 4
  // A silver coin peeking out of an income envelope.
  if (income) {
    for (let y = 0; y < 9; y++)
      for (let x = 6; x < 18; x++) {
        const r = Math.hypot(x - 11.5, y - 5)
        if (r > 5) continue
        put(g, x, y, r < 2 ? 'e' : r < 3.6 ? 'l' : 'L')
      }
  }
  // Open flap points up, above the body.
  if (open) for (let x = 0; x < EW; x++) for (let y = y0 - 1; y >= y0 - 4 + Math.abs(x - 11.5) / 3.2; y--) if (g[y][x] === '.') put(g, x, y, 'q')
  for (let y = y0; y < EH; y++) for (let x = 0; x < EW; x++) put(g, x, y, y > EH - 3 || x > EW - 3 ? 'o' : 'O')
  // Closed flap: a V from the top corners down to the middle.
  if (!open) {
    for (let x = 0; x < EW; x++) {
      const yy = y0 + Math.round((11.5 - Math.abs(x - 11.5)) * 0.62)
      for (let y = y0; y < yy; y++) put(g, x, y, 'o')
      put(g, x, yy, 'n')
    }
    const seal = state === 'late' ? 'a' : income ? 'g' : 'r'
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (Math.abs(x) + Math.abs(y) < 2 || state === 'soon' || state === 'late') put(g, 11.5 + x + 0.5, y0 + 7 + y, seal)
  }
  // Late: an amber corner tab.
  if (state === 'late') for (let y = 0; y < 5; y++) for (let x = EW - 5 + y; x < EW; x++) put(g, x, EH - 5 + y, 'a')
  // Paid or received: a green check stamp.
  if (open) {
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 9; x++) {
        const r = Math.hypot(x - 4, y - 4)
        if (r <= 4.4 && r >= 3.2) put(g, 13 + x, 8 + y, 'G')
      }
    const tick: [number, number][] = [
      [15, 12],
      [16, 13],
      [17, 14],
      [18, 13],
      [19, 12],
      [20, 11],
    ]
    for (const [x, y] of tick) put(g, x, y, 'G')
  }
  return g
}

const ENVELOPE_LABEL: Record<EnvelopeState, string> = {
  later: 'Sealed envelope',
  soon: 'Sealed envelope, due soon',
  late: 'Envelope with a late tab',
  paid: 'Opened envelope, stamped paid',
  income: 'Envelope with a coin inside',
  received: 'Opened envelope, stamped received',
}

export function EnvelopeSprite({ state, className }: { state: EnvelopeState; className?: string }) {
  const grid = useMemo(() => envelopeGrid(state), [state])
  return <Sprite grid={grid} className={className} label={ENVELOPE_LABEL[state]} />
}

/* ---------- Milestones: a flag at each trail stop ---------- */

export type FlagState = 'done' | 'now' | 'ahead'

function flagGrid(state: FlagState): Grid {
  const g = blank(12, 16)
  const pole = state === 'ahead' ? 'L' : 'n'
  for (let y = 0; y < 16; y++) put(g, 2, y, pole)
  const cloth = state === 'done' ? 'g' : state === 'now' ? 'b' : 'l'
  const edge = state === 'done' ? 'G' : state === 'now' ? 'n' : 'L'
  for (let y = 1; y < 8; y++) for (let x = 3; x < 3 + Math.min(8, 9 - Math.abs(y - 4.5) * 1.6); x++) put(g, x, y, y === 7 ? edge : cloth)
  for (let x = 0; x < 6; x++) put(g, x, 15, 'w')
  return g
}

export function FlagSprite({ state, className, style }: { state: FlagState; className?: string; style?: CSSProperties }) {
  const grid = useMemo(() => flagGrid(state), [state])
  return <Sprite grid={grid} className={className} style={style} />
}

/* ---------- Home: a little fan of five feathers, lit by how much of today is left ---------- */

const FAN_LIT = { open: 5, half: 3, folded: 1 } as const

function fanGrid(fan: keyof typeof FAN_LIT): Grid {
  const g = blank(21, 12)
  const lit = FAN_LIT[fan]
  // Lit from the middle out: 1 is the centre feather, 3 adds its neighbours, 5 is the whole fan.
  const order = [2, 1, 3, 0, 4]
  for (let i = 0; i < 5; i++) {
    const on = order.indexOf(i) < lit
    const a = ((i - 2) * 30 * Math.PI) / 180
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    for (let t = 0; t < 7; t++) put(g, 10 + dx * t, 11 + dy * t, on ? 'n' : 'L')
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const r = Math.hypot(x, y)
        if (r > 2.2) continue
        put(g, 10 + dx * 8.2 + x, 11 + dy * 8.2 + y, on ? (r < 0.9 ? 'g' : r < 1.6 ? 'b' : 'c') : 'l')
      }
  }
  return g
}

export function FanSprite({ fan, className }: { fan: keyof typeof FAN_LIT; className?: string }) {
  const grid = useMemo(() => fanGrid(fan), [fan])
  return <Sprite grid={grid} className={className} />
}

/* ---------- Budgets: a seed sack that slumps as the month's spending money goes ---------- */

function sackGrid(left: number, over: boolean): Grid {
  const g = blank(22, 24)
  const l = over ? 0 : Math.max(0, Math.min(1, left))
  const top = Math.round(7 + (1 - l) * 11) // full: tall and round; empty: low and flat
  const cx = 10.5
  for (let y = top; y < 24; y++)
    for (let x = 0; x < 22; x++) {
      const t = (y - top) / Math.max(1, 23 - top)
      const half = 4 + 6.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62)
      if (Math.abs(x - cx) > half) continue
      put(g, x, y, (x + 2 * y) % 5 === 0 ? 'w' : x > cx + half - 2 ? 's' : 'y')
    }
  // Tied neck and the gathered top, so it always reads as a sack.
  for (let x = -2; x <= 2; x++) put(g, cx + x + 0.5, top - 1, 'n')
  for (let y = top - 4; y < top - 1; y++) for (let x = -2 - (top - 2 - y); x <= 2 + (top - 2 - y); x++) put(g, cx + x + 0.5, y, x === 0 ? 's' : 'y')
  // A few seeds spilling from a full sack.
  if (l >= 0.75)
    for (const [x, y] of [
      [15, top - 3],
      [17, top - 2],
      [16, top],
    ] as [number, number][])
      put(g, x, y, 'o')
  // Over the plan: an amber patch, kept calm (no shaking, no sad face).
  if (over) for (let y = 18; y < 22; y++) for (let x = 12; x < 17; x++) put(g, x, y, y === 18 || x === 12 ? 'q' : 'a')
  return g
}

export function SackSprite({ left, over, className }: { left: number; over: boolean; className?: string }) {
  const level = over ? -1 : Math.round(Math.max(0, Math.min(1, left)) * 4) // 5 looks, so the art isn't redrawn on every peso
  const grid = useMemo(() => sackGrid(level / 4, over), [level, over])
  return <Sprite grid={grid} className={className} label={over ? 'Empty seed sack with a patch: over the plan' : `Seed sack, about ${level * 25}% left`} />
}

/* ---------- Debts & loans: a bridge that gains a plank per share paid ---------- */

const PLANKS = 8

function bridgeGrid(laid: number, settled: boolean): Grid {
  const g = blank(32, 16)
  for (let y = 13; y < 16; y++) for (let x = 0; x < 32; x++) put(g, x, y, (x + y * 3) % 7 === 0 ? 'c' : 'b') // water
  for (const px of [1, 29]) for (let y = 3; y < 14; y++) for (let x = px; x < px + 2; x++) put(g, x, y, x === px ? 't' : 'w') // posts
  for (let x = 3; x < 29; x++) put(g, x, 5 + Math.round(Math.sin(((x - 3) / 26) * Math.PI) * 2), 'w') // rope rail
  for (let i = 0; i < PLANKS; i++) {
    if (i >= laid) continue
    const x0 = 3 + i * 3.25
    for (let x = Math.round(x0); x < Math.round(x0) + 3; x++) for (let y = 9; y < 11; y++) put(g, x, y, y === 9 ? 'y' : 's')
  }
  if (settled) for (let y = 0; y < 3; y++) for (let x = 31; x > 31 - (3 - y); x--) put(g, x - 1, y, 'g') // a small green flag
  return g
}

export function BridgeSprite({ pct, settled, className }: { pct: number; settled: boolean; className?: string }) {
  const laid = settled ? PLANKS : Math.min(PLANKS, Math.floor((Math.max(0, pct) / 100) * PLANKS))
  const grid = useMemo(() => bridgeGrid(laid, settled), [laid, settled])
  return <Sprite grid={grid} className={className} label={settled ? 'Finished bridge: paid off' : `Bridge with ${laid} of ${PLANKS} planks laid`} />
}

/* ---------- The streak flame for the top bar ---------- */

const FLAME = ['...a....', '...aa...', '..aaa...', '..aaoa..', '.aaooaa.', '.aoOOoa.', 'aaoOOoaa', 'aoOOOOoa', '.aoOOoa.', '..aaaa..']

export function FlameSprite({ lit, className }: { lit: boolean; className?: string }) {
  const grid = useMemo(() => FLAME.map((row) => [...row].map((c) => (c === '.' ? '.' : lit ? c : c === 'a' ? 'L' : 'l'))), [lit])
  return <Sprite grid={grid} className={className} />
}

/* ---------- Logging: the coin the pet eats ---------- */

function coinGrid(): Grid {
  const g = blank(10, 10)
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 10; x++) {
      const r = Math.hypot(x - 4.5, y - 4.5)
      if (r > 5) continue
      put(g, x, y, r > 3.9 ? (x + y > 10 ? 'q' : 'o') : 'O')
    }
  for (let y = 3; y < 7; y++) for (const x of [4, 5]) put(g, x, y, 'o')
  return g
}

export function CoinSprite({ className }: { className?: string }) {
  const grid = useMemo(coinGrid, [])
  return <Sprite grid={grid} className={className} />
}
