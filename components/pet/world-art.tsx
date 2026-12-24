'use client'

// Ground and buildings of the walkable world. The ground is drawn once per land on a small canvas (16 px a
// tile) and scaled up; buildings are sprites, so they can show how the money page behind them is doing.

import { useEffect, useMemo, useRef } from 'react'
import { Sprite, blank, put } from '@/components/pet/pixel-sprites'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { cn } from '@/lib/utils'
import { seasonFor, type MapLand, type Season } from '@/utils/seasons'
import { isChristmasTime } from '@/utils/holiday'
import { TILES, sizeOf, type PlaceId, type Spot } from '@/utils/world'
import { AREAS } from '@/utils/world-map'

const T = 16
type Ground = Season['ground']
const GROUND: Record<Exclude<MapLand, 'season'>, Ground> = {
  meadow: { base: '#8FD69B', blade: '#73C284', path: '#F1DFB4', edge: '#D3B679', tall: '#4FA765', tallDark: '#2F7F49', leaf: ['#1F7A43', '#3DB56B', '#8FE0A3'] },
  grove: { base: '#77C27E', blade: '#5EAB67', path: '#EBD3A0', edge: '#C29B5C', tall: '#3D9150', tallDark: '#236B38', leaf: ['#1B6438', '#2F9A55', '#F0A630'] },
  lake: { base: '#A5D9A0', blade: '#86C284', path: '#F1E3BD', edge: '#CDB47C', tall: '#4FA765', tallDark: '#2F7F49', leaf: ['#16605A', '#2A9384', '#7FD8C4'] },
  summit: { base: '#D3DBE7', blade: '#B9C4D5', path: '#F4F7FB', edge: '#A3B0C4', tall: '#8FA6BE', tallDark: '#5F7892', leaf: ['#3B4C68', '#5B6E8C', '#8A99B0'] },
}

function drawGround(ctx: CanvasRenderingContext2D, land: MapLand) {
  const season = seasonFor()
  const g = land === 'season' ? season.ground : GROUND[land]
  const rows = TILES[land]
  const box = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  const at = (x: number, y: number) => rows[y]?.[x] ?? 'T'
  const isPath = (c: string) => c === ':' || c === '<' || c === '>'
  const { w: MAP_W, h: MAP_H } = sizeOf(land)
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      const c = at(x, y)
      const px = x * T
      const py = y * T
      const s = (x * 7 + y * 13) % 5
      box(px, py, T, T, g.base)
      if (g.snow && (c === '.' || c === '*' || c === 'T' || c === 'o')) {
        box(px + 3 + s * 2, py + 5, 2, 1, g.blade)
        box(px + 10 - s, py + 12, 2, 1, '#FFFFFF')
      } else if (c === '.' || c === '*' || c === 'T' || c === 'o') {
        box(px + 2 + s * 2, py + 4, 2, 1, g.blade)
        box(px + 9 - s, py + 11, 3, 1, g.blade)
      }
      if (isPath(c)) {
        box(px, py, T, T, g.path)
        // An edge only where the path meets something else.
        if (!isPath(at(x, y - 1)) && at(x, y - 1) !== '=') box(px, py, T, 2, g.edge)
        if (!isPath(at(x, y + 1)) && at(x, y + 1) !== '=') box(px, py + T - 2, T, 2, g.edge)
        if (!isPath(at(x - 1, y)) && at(x - 1, y) !== '=' && x > 0) box(px, py, 2, T, g.edge)
        if (!isPath(at(x + 1, y)) && at(x + 1, y) !== '=' && x < MAP_W - 1) box(px + T - 2, py, 2, T, g.edge)
        box(px + 4 + s, py + 6, 2, 1, g.edge)
        if (c !== ':') {
          // An arrow on the way out.
          const d = c === '>' ? 1 : -1
          for (let i = 0; i < 4; i++) box(px + 8 + d * (3 - i) - (d < 0 ? 1 : 0), py + 7 - i, 1, 2 + i * 2, '#1B2A41')
        }
      } else if (c === '*') {
        for (const [fx, fy, col] of [[3, 4, '#FF8C8F'], [10, 7, '#FFD064'], [5, 11, '#FFFFFF']] as const) {
          box(px + fx - 1, py + fy, 3, 1, col)
          box(px + fx, py + fy - 1, 1, 3, col)
          box(px + fx, py + fy, 1, 1, '#B5730E')
        }
      } else if (c === 'w') {
        box(px, py + 1, T, T - 1, g.tall)
        for (let i = 0; i < 4; i++)
          for (const oy of [2, 9]) {
            box(px + i * 4 + 1, py + oy, 1, 5, g.tallDark)
            box(px + i * 4 + 3, py + oy + 2, 1, 4, g.base)
          }
      } else if (c === '~') {
        box(px, py, T, T, '#5BB5D6')
        box(px + 2 + s, py + 4, 5, 1, '#A6E2EC')
        box(px + 8 - s, py + 11, 4, 1, '#A6E2EC')
        if (at(x, y - 1) !== '~' && at(x, y - 1) !== '=') box(px, py, T, 2, '#2F7FA8')
      } else if (c === '=') {
        box(px, py, T, T, '#C98B45')
        for (let i = 0; i < 4; i++) box(px, py + i * 4 + 3, T, 1, '#8A5423')
        box(px + 1, py, 1, T, '#8A5423')
        box(px + T - 2, py, 1, T, '#8A5423')
      } else if (c === 'o') {
        drawDeco(box, px, py, season.deco)
      } else if (c === 'T' && g.pine) {
        // A pine with snow on its tiers.
        const [dark, mid, light] = g.leaf
        box(px + 7, py + 12, 2, 4, '#6E3A12')
        for (let yy = 0; yy < 13; yy++) {
          const half = Math.min(7, Math.floor(((yy % 5) + 1 + Math.floor(yy / 5) * 1.6) * 0.95))
          for (let xx = 8 - half; xx < 8 + half; xx++) box(px + xx, py + yy, 1, 1, xx === 8 - half || xx === 7 + half ? '#0E2A1C' : yy % 5 === 0 ? light : xx > 8 ? dark : mid)
        }
      } else if (c === 'T') {
        const [dark, mid, light] = g.leaf
        box(px + 6, py + 11, 4, 5, '#6E3A12')
        for (let yy = 0; yy < 13; yy++)
          for (let xx = 0; xx < 16; xx++) {
            const r = Math.hypot((xx - 7.5) / 7.8, (yy - 6) / 6.6)
            if (r > 1) continue
            box(px + xx, py + yy, 1, 1, r > 0.86 ? '#0E2A1C' : r > 0.55 && xx + yy > 13 ? dark : (xx * 5 + yy * 3) % 11 === 0 ? light : mid)
          }
      } else if (c === '^') {
        for (let yy = 0; yy < T; yy++)
          for (let xx = 0; xx < T; xx++) {
            const h = Math.abs(xx - 7.5)
            if (yy < h * 1.1 - 1) continue
            box(px + xx, py + yy, 1, 1, yy < h * 1.1 + 0.4 ? '#1B2A41' : yy < 5 ? '#FFFFFF' : xx < 8 ? '#A9B7CC' : '#7486A2')
          }
      }
    }
  if (isChristmasTime() && land !== 'season' && !g.snow) frost(box, at, MAP_W, MAP_H)
}

/** The Christmas look on the everyday lands: snow on the grass and on top of the round trees. */
function frost(box: Box, at: (x: number, y: number) => string, w: number, h: number) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = at(x, y)
      const px = x * T
      const py = y * T
      const s = (x * 5 + y * 11) % 4
      if (c === '.' || c === '*') {
        box(px + 1 + s * 3, py + 2 + s, 2, 1, '#FFFFFF')
        box(px + 11 - s * 2, py + 9 + (s % 2) * 3, 2, 1, '#FFFFFF')
        box(px + 6 + s, py + 13, 1, 1, '#E3ECF7')
      } else if (c === 'T') {
        // A cap on the crown's top rows, inside its outline.
        for (let yy = 1; yy < 5; yy++) {
          const half = Math.floor(Math.sqrt(Math.max(0, 1 - ((yy - 6) / 6.6) ** 2)) * 7.8 * 0.84)
          for (let xx = Math.ceil(7.5 - half); xx <= Math.floor(7.5 + half); xx++)
            if (yy < 4 || (xx + s) % 3 !== 0) box(px + xx, py + yy, 1, 1, yy === 4 ? '#D8E4F2' : '#FFFFFF')
        }
      }
    }
}

type Box = (x: number, y: number, w: number, h: number, c: string) => void
/** What stands on an `o` tile of the season land, in a 16 px tile. */
function drawDeco(box: Box, px: number, py: number, deco: Season['deco']) {
  const rows = DECO[deco]
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && box(px + x, py + y, 1, 1, PAL[c])))
}
// 16 x 16 pictures; letters are PAL colors below.
const DECO: Record<Season['deco'], string[]> = {
  snowman: ['................', '......kkkk......', '......kkkk......', '.....kkkkkk.....', '......xxxx......', '.....xkxxkx.....', '.....xxooxx.....', '......xxxx......', '....rrrrrrrr....', '.....xxxxxx.....', '....xxxkxxxx....', '...xxxxxxxxxx...', '...xxxxkxxxxx...', '...xxxxxxxxxx...', '....xxxxxxxx....', '................'],
  firework: ['.......y........', '...y...y...y....', '....y..y..y.....', '.....y.y.y......', '..yyyyyxyyyyy...', '.....y.y.y......', '....y..y..y.....', '...y...y...y....', '.......y........', '.......o........', '.......o........', '.......o........', '......ooo.......', '......PPP.......', '......PPP.......', '................'],
  heart: ['................', '...RRR....RRR...', '..RrrrR..RrrrR..', '.RrxrrrRRrrrrrR.', '.RrxrrrrrrrrrrR.', '.RrrrrrrrrrrrrR.', '..RrrrrrrrrrrR..', '...RrrrrrrrrR...', '....RrrrrrrR....', '.....RrrrrR.....', '......RrrR......', '.......RR.......', '.......dd.......', '.......dd.......', '......dddd......', '................'],
  blossom: ['....IIII..III...', '..IIxIIIIIxIII..', '.IIIIIIxIIIIIII.', '.IIxIIIIIIIIxII.', '..IIIIIIxIIIII..', '...IIIIIIIII....', '......dd........', '......dd...d....', '......ddddd.....', '......dd........', '......dd........', '......dd........', '......dd........', '.....dddd.......', '....dddddd......', '................'],
  palm: ['...vvv....vvv...', '..v...vvvv...v..', '.v...vvVVvv...v.', '....v..VV..v....', '...v...pp...v...', '.......pp.......', '......pp.yy.....', '......pp.yy.....', '.......pp.......', '.......pp.......', '.......pp.......', '......pp........', '......pp........', '......pp........', '.....pppp.......', '................'],
  lantern: ['.......k........', '.......k........', '......kkk.......', '.....rrrrr......', '....rryyyrr.....', '....ryyyyyr.....', '....ryyxyyr.....', '....ryyyyyr.....', '....rryyyrr.....', '.....rrrrr......', '......kkk.......', '.......o........', '......o.o.......', '.......o........', '................', '................'],
  puddle: ['................', '................', '...vv...........', '..vVVv..........', '..vvvv..........', '...vv...........', '................', '.....gggggg.....', '...gggbbggggg...', '..ggbbggggbbgg..', '..gggggggggggg..', '...gggbbbgggg...', '.....gggggg.....', '................', '................', '................'],
  pinwheel: ['................', '.....rr...bb....', '.....rrr.bbb....', '......rrbbb.....', '...yyyyykvvvv...', '....yyykkvvv....', '.....yyb.rr.....', '....yyy..rrr....', '....yy....rr....', '.......dd.......', '.......dd.......', '.......dd.......', '.......dd.......', '.......dd.......', '......dddd......', '................'],
  arcade: ['...BBBBBBBBBB...', '...BbbbbbbbbB...', '...BkkkkkkkkB...', '...BkgggvgkkB...', '...BkgkkkgkkB...', '...BkkvkkkkkB...', '...BkkkkkkkkB...', '...BBBBBBBBBB...', '...BbbbbbbbbB...', '...BbkbbbrbbB...', '...BbkkbbrrbB...', '...BbbbbbbbbB...', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BB......BB...', '................'],
  parol: ['.......y........', '......yry.......', '......yry.......', '..yyyyyryyyyy...', '...yrrrxrrry....', '....yrrxrry.....', '.....yrrrry.....', '....yrryyrry....', '...yry....yry...', '...yy......yy...', '.......o........', '.......o........', '.......o........', '.......o........', '......ooo.......', '................'],
  pumpkin: ['................', '.......vv.......', '.......v........', '....ooooooo.....', '...oyoooooyo....', '..ooyoooooyoo...', '..okkoooookko...', '..ookoooookoo...', '..ooooooooooo...', '..ookkkkkkkoo...', '..oookkkkkooo...', '...ooooooooo....', '....ooooooo.....', '................', '................', '................'],
  stall: ['..rrxxrrxxrrxx..', '.rrxxrrxxrrxxrr.', '.RRWWRRWWRRWWRR.', '..p..........p..', '..p..........p..', '..p..........p..', '..p.yy.oo.gg.p..', '..pwwwwwwwwwwp..', '..pWWWWWWWWWWp..', '..pwwwwwwwwwwp..', '..pwwwwwwwwwwp..', '..pwwwwwwwwwwp..', '..pWWWWWWWWWWp..', '..pp........pp..', '................', '................'],
}

export function GroundLayer({ land }: { land: MapLand }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawGround(ctx, land)
  }, [land])
  const { w, h } = sizeOf(land)
  return <canvas ref={ref} width={w * T} height={h * T} aria-hidden="true" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
}

/** Pixels a tile on the mini map. */
const M = 4
/**
 * The whole land, small, for the Places list. Areas not walked into yet stay under a dark cloud, so there
 * is something left to find. Tapping an area walks the pet to its sign.
 */
/** A monster or boss marked on the mini map. `hidden` draws only its dark shape (not met, or asleep). */
export interface Mark {
  id: string
  x: number
  y: number
  boss?: boolean
  hidden?: boolean
  done?: boolean
  label: string
}

export function MiniMap({ spot, found, onArea, marks = [], onMark }: { spot: Spot; found: string[]; onArea: (area: string) => void; marks?: Mark[]; onMark?: (id: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { w, h } = sizeOf(spot.land)
  const areas = AREAS.filter((a) => a.land === spot.land)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const g = spot.land === 'season' ? seasonFor().ground : GROUND[spot.land]
    const color: Record<string, string> = { T: g.leaf[0], '^': '#7486A2', '~': '#5BB5D6', '=': '#C98B45', ':': g.path, '<': g.path, '>': g.path, w: g.tall, '*': g.base, '.': g.base, o: g.leaf[1] }
    TILES[spot.land].forEach((row, y) =>
      [...row].forEach((c, x) => {
        ctx.fillStyle = color[c] ?? g.base
        ctx.fillRect(x * M, y * M, M, M)
      })
    )
    ctx.fillStyle = 'rgba(11, 16, 32, 0.78)'
    for (const a of AREAS) if (a.land === spot.land && !found.includes(`${a.land}-${a.id}`)) ctx.fillRect(a.x * M, a.y * M, a.w * M, a.h * M)
  }, [spot.land, found])
  return (
    <div className="relative w-full border-2 border-(--ink) bg-[#1B2A41]" style={{ aspectRatio: `${w} / ${h}` }}>
      <canvas ref={ref} width={w * M} height={h * M} aria-hidden="true" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      {areas.map((a) => {
        const known = found.includes(`${a.land}-${a.id}`)
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => onArea(a.id)}
            aria-label={known ? `Walk to ${a.name}` : 'Walk to a place not found yet'}
            className="absolute grid place-items-center p-0.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            style={{ left: `${(a.x / w) * 100}%`, top: `${(a.y / h) * 100}%`, width: `${(a.w / w) * 100}%`, height: `${(a.h / h) * 100}%` }}
          >
            <span className={cn('max-w-full truncate px-1 text-[10px] font-bold leading-4 sm:text-xs', known ? 'bg-[#0B1020]/70 text-white' : 'text-white/60')}>{known ? a.name : '???'}</span>
          </button>
        )
      })}
      {marks.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onMark?.(m.id)}
          aria-label={m.label}
          className={cn('absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center border-2 p-px focus-visible:outline-2 focus-visible:outline-primary', m.boss ? 'size-8 border-[#F0A630] bg-[#0B1020]/80' : 'size-6 border-[#0B1020] bg-white/80', m.done && 'opacity-70')}
          style={{ left: `${((m.x + 0.5) / w) * 100}%`, top: `${((m.y + 0.5) / h) * 100}%` }}
        >
          <MonsterSprite id={m.id} hidden={m.hidden} className="h-full w-auto max-w-none" />
        </button>
      ))}
      <span
        aria-hidden="true"
        className="game-bob pointer-events-none absolute z-10 size-2.5 -translate-x-1/2 -translate-y-1/2 border-2 border-[#0B1020] bg-[#F0A630]"
        style={{ left: `${((spot.x + 0.5) / w) * 100}%`, top: `${((spot.y + 0.5) / h) * 100}%` }}
      />
    </div>
  )
}

/* ---------- Buildings ---------- */

const PAL: Record<string, string> = {
  w: '#F1E8D6', W: '#D8C7A3', g: '#8CE8E4', d: '#6E3A12', D: '#4A2A0C', k: '#1B2A41', y: '#FFD064', o: '#F0A630', x: '#FFFFFF',
  b: '#2F7FE0', B: '#004C99', s: '#A9B2BF', S: '#6B7480', r: '#DB3A4E', R: '#94182E', v: '#3DB56B', V: '#1F7A43', p: '#B5682A', P: '#7E4315',
  I: '#FFB3CB',
}
type House = 'bank' | 'shop' | 'post' | 'barn'
const ROOF: Record<House, [string, string]> = { bank: ['b', 'B'], shop: ['v', 'V'], post: ['r', 'R'], barn: ['p', 'P'] }
/** Signs over the doors, 9 x 7. */
const SIGN: Record<House, string[]> = {
  bank: ['..ooooo..', '.oyyyyyo.', '.oyyoyyo.', '.oyyoyyo.', '.oyyoyyo.', '.oyyyyyo.', '..ooooo..'],
  shop: ['...r.r...', '..r.r.r..', '.yyyryyy.', '.oooRooo.', '..yyryy..', '..ooRoo..', '..ooRoo..'],
  post: ['.........', 'xxxxxxxxx', 'xkxxxxxkx', 'xxkxxxkxx', 'xxxkxkxxx', 'xxxxkxxxx', 'xxxxxxxxx'],
  barn: ['....y....', '...yyy...', '.y.yyy.y.', '.yy.y.yy.', '..yyyyy..', '....o....', '....o....'],
}

export function HouseSprite({ kind, className }: { kind: House; className?: string }) {
  const grid = useMemo(() => {
    const g = blank(46, 44)
    const [light, dark] = ROOF[kind]
    for (let y = 18; y < 44; y++) for (let x = 3; x < 43; x++) put(g, x, y, x > 38 || y > 41 ? 'W' : 'w')
    for (let y = 2; y < 21; y++) for (let x = Math.max(0, 9 - y); x < Math.min(46, 37 + y); x++) put(g, x, y, y > 18 || (y % 5 === 1 && (x + y) % 8 < 6) ? dark : light)
    // A striped awning for the shop, posts for the bank, a big door for the barn.
    if (kind === 'shop') for (let y = 19; y < 25; y++) for (let x = 2; x < 44; x++) put(g, x, y, y === 24 && x % 8 > 5 ? '.' : (x >> 2) % 2 ? 'x' : 'r')
    if (kind === 'bank') for (const x0 of [5, 13, 30, 38]) for (let y = 21; y < 42; y++) for (let x = x0; x < x0 + 3; x++) put(g, x, y, x === x0 + 2 ? 'W' : 'x')
    const half = kind === 'barn' ? 8 : 5
    for (let y = 30; y < 44; y++) for (let x = 23 - half; x < 23 + half; x++) put(g, x, y, x === 23 - half || x === 22 + half || y === 30 ? 'D' : 'd')
    put(g, 23 + half - 3, 37, 'y')
    if (kind !== 'bank') for (const x0 of [6, 33]) for (let y = 29; y < 36; y++) for (let x = x0; x < x0 + 7; x++) put(g, x, y, y === 29 || y === 35 || x === x0 || x === x0 + 6 || x === x0 + 3 ? 'k' : 'g')
    // Sign board.
    for (let y = 7; y < 18; y++) for (let x = 16; x < 30; x++) put(g, x, y, y === 7 || y === 17 || x === 16 || x === 29 ? 'k' : kind === 'post' ? 'b' : 'w')
    SIGN[kind].forEach((row, y) => [...row].forEach((c, x) => c !== '.' && put(g, 19 + x - (x > 8 ? 1 : 0), 9 + y, c)))
    return g
  }, [kind])
  return <Sprite grid={grid} pal={PAL} className={className} />
}
export const isHouse = (id: PlaceId): id is House => id in ROOF

const SIGNPOST = ['.pppppppppp.', 'pwwwwwwwwwwp', 'pwDDDDDDDwwp', 'pwwwwwwwwwwp', 'pwDDDDDwwwwp', 'pwwwwwwwwwwp', '.pppppppppp.', '.....dd.....', '.....dd.....', '.....dd.....', '....dddd....'].map((r) => [...r])
export const SignSprite = ({ className }: { className?: string }) => <Sprite grid={SIGNPOST} pal={PAL} className={className} />

/** The endless tower: a tall stone tower with lit windows going up and a flag on top. 26 x 52. */
export function TowerSprite({ className }: { className?: string }) {
  const grid = useMemo(() => {
    const g = blank(26, 52)
    // Flag.
    for (let y = 0; y < 9; y++) put(g, 13, y, 'D')
    for (let y = 0; y < 4; y++) for (let x = 14; x < 19 - y; x++) put(g, x, y, y === 0 || x === 18 - y ? 'B' : 'b')
    // Battlements: teeth, then the top band.
    for (let x = 2; x < 24; x++) if ((x - 2) % 4 < 2) for (let y = 8; y < 11; y++) put(g, x, y, x === 2 || x === 23 || (x - 2) % 4 === 1 ? 'S' : 's')
    for (let y = 11; y < 15; y++) for (let x = 2; x < 24; x++) put(g, x, y, y === 14 || x === 2 || x === 23 ? 'S' : 's')
    // Body, a little narrower, with brick lines.
    for (let y = 15; y < 52; y++)
      for (let x = 4; x < 22; x++) {
        const row = Math.floor((y - 15) / 3)
        const mortar = (y - 15) % 3 === 2 || (x + (row % 2) * 3) % 6 === 0
        put(g, x, y, x === 4 || x === 21 ? 'S' : x > 18 ? (mortar ? 'S' : 'W') : mortar ? 'S' : 's')
      }
    // Lit windows, one per storey.
    for (const y0 of [18, 27, 36]) for (let y = y0; y < y0 + 5; y++) for (let x = 11; x < 15; x++) put(g, x, y, y === y0 || x === 11 || x === 14 ? 'k' : y === y0 + 1 ? 'o' : 'y')
    // Arched door.
    for (let y = 43; y < 52; y++) for (let x = 9; x < 17; x++) if (!(y === 43 && (x === 9 || x === 16))) put(g, x, y, x === 9 || x === 16 || y === 43 ? 'k' : 'D')
    put(g, 14, 48, 'y')
    return g
  }, [])
  return <Sprite grid={grid} pal={PAL} className={className} />
}

/** The Camp: a tent with a party flag and a campfire, where raids start. 32 x 30. */
export function CampSprite({ className }: { className?: string }) {
  const grid = useMemo(() => {
    const g = blank(32, 30)
    // Flag pole and flag.
    for (let y = 0; y < 12; y++) put(g, 11, y, 'D')
    for (let y = 0; y < 5; y++) for (let x = 12; x < 12 + 6 - y; x++) put(g, x, y, y === 0 || x === 11 + 6 - y ? 'R' : 'r')
    // Tent: a triangle with a dark door.
    for (let y = 8; y < 26; y++) {
      const half = Math.floor((y - 8) * 0.85)
      for (let x = 11 - half; x <= 11 + half; x++) put(g, x, y, x === 11 - half || x === 11 + half || y === 25 ? 'P' : x > 11 ? 'p' : 'o')
    }
    for (let y = 16; y < 25; y++) for (let x = 11 - Math.floor((y - 14) / 3); x <= 11 + Math.floor((y - 14) / 3); x++) put(g, x, y, 'D')
    // Campfire: logs and flames.
    for (let x = 22; x < 31; x++) put(g, x, 27, 'd')
    for (let x = 23; x < 30; x++) put(g, x, 28, 'D')
    const flame = ['...o...', '..ooo..', '..oyo..', '.oyyyo.', '.oyxyo.', 'ooyxyoo', '.ooyoo.']
    flame.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && put(g, 23 + x, 20 + y, c)))
    return g
  }, [])
  return <Sprite grid={grid} pal={PAL} className={className} />
}

/** The Den: a round burrow in a little hill with a paw on the sign, where sub pets rest. 32 x 30. */
export function DenSprite({ className }: { className?: string }) {
  const grid = useMemo(() => {
    const g = blank(32, 30)
    // The hill: a half dome of grass with a dark edge.
    for (let y = 8; y < 30; y++)
      for (let x = 0; x < 32; x++) {
        const nx = (x - 15.5) / 15.5
        const ny = (y - 29) / 21
        const d = nx * nx + ny * ny
        if (d > 1) continue
        put(g, x, y, d > 0.86 ? 'V' : x + y < 30 ? 'v' : 'V')
      }
    // The burrow door: a dark arch with a plank step.
    for (let y = 17; y < 29; y++)
      for (let x = 9; x < 23; x++) {
        const nx = (x - 15.5) / 6.5
        const ny = (y - 28) / 11
        if (nx * nx + ny * ny <= 1) put(g, x, y, nx * nx + ny * ny > 0.75 ? 'P' : 'k')
      }
    for (let x = 8; x < 24; x++) put(g, x, 29, 'p')
    // Sign with a paw print.
    for (let y = 2; y < 11; y++) for (let x = 22; x < 31; x++) put(g, x, y, y === 2 || y === 10 || x === 22 || x === 30 ? 'D' : 'w')
    for (let y = 11; y < 16; y++) put(g, 26, y, 'D')
    const paw = ['.o.o.', 'o...o', '..o..', '.ooo.', '.ooo.']
    paw.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && put(g, 24 + x, 4 + y, 'P')))
    // A little star over the door, for the rare ones.
    for (const [x, y] of [[15, 12], [16, 12], [15, 11], [16, 13], [14, 12], [17, 12]] as const) put(g, x, y, 'y')
    return g
  }, [])
  return <Sprite grid={grid} pal={PAL} className={className} />
}

/** The Season Gate in Nest Meadow: a stone arch hung with this month's colors, and a star on top. 20 x 24. */
export function GateSprite({ className }: { className?: string }) {
  const grid = useMemo(() => {
    const g = blank(20, 24)
    const [dark, mid, light] = seasonFor().ground.leaf
    const pal = { ...PAL, '1': dark, '2': mid, '3': light }
    // Star.
    for (const [x, y] of [[9, 0], [10, 0], [8, 1], [9, 1], [10, 1], [11, 1], [9, 2], [10, 2]] as const) put(g, x, y, 'y')
    // Posts.
    for (let y = 6; y < 24; y++) for (const x0 of [1, 15]) for (let x = x0; x < x0 + 4; x++) put(g, x, y, x === x0 || x === x0 + 3 ? 'k' : y % 4 === 0 ? 'W' : 'w')
    // Lintel across the posts.
    for (let y = 3; y < 8; y++) for (let x = y === 3 ? 2 : 0; x < (y === 3 ? 18 : 20); x++) put(g, x, y, y === 3 || y === 7 || x === 0 || x === 19 ? 'k' : y === 4 ? '3' : '2')
    // Garland with lights.
    for (let x = 4; x < 16; x++) put(g, x, 9 + Math.round(Math.sin(((x - 4) / 11) * Math.PI) * 2), x % 3 === 0 ? 'r' : x % 3 === 1 ? 'y' : '1')
    return { g, pal }
  }, [])
  return <Sprite grid={grid.g} pal={grid.pal} className={className} />
}

/** The Lair: a stone cave with two red eyes in the dark and a war banner, where the world boss waits. 32 x 30. */
const LAIR_PAL: Record<string, string> = { ...PAL, s: '#93A4BD', S: '#56657E', l: '#DCE5F0', n: '#0B1020', e: '#FF5A4E', E: '#B3261E' }

export function LairSprite({ className }: { className?: string }) {
  const grid = useMemo(() => {
    const g = blank(32, 30)
    const STONE = 's'
    const SHADE = 'S'
    const LIGHT = 'l'
    // A rounded heap of rock with a dark mouth.
    for (let y = 4; y < 30; y++)
      for (let x = 0; x < 32; x++) {
        const nx = (x - 15.5) / 15.5
        const ny = (y - 29) / 25
        if (nx * nx + ny * ny > 1) continue
        put(g, x, y, (x * 5 + y * 3) % 11 === 0 ? SHADE : nx < -0.3 && ny < -0.5 ? LIGHT : nx > 0.5 ? SHADE : STONE)
      }
    for (let y = 13; y < 30; y++) {
      const half = Math.floor(Math.sqrt(Math.max(0, 1 - ((y - 29) / 16) ** 2)) * 8)
      for (let x = 16 - half; x < 16 + half; x++) put(g, x, y, 'n')
    }
    // Eyes in the dark.
    for (const x of [12, 18]) {
      put(g, x, 19, 'e')
      put(g, x + 1, 19, 'e')
      put(g, x, 20, 'E')
      put(g, x + 1, 20, 'E')
    }
    // Banner on a pole at the top.
    for (let y = 0; y < 10; y++) put(g, 25, y, 'D')
    for (let y = 0; y < 6; y++) for (let x = 26; x < 31; x++) put(g, x, y, y === 5 && x % 2 ? '.' : x === 26 ? 'R' : 'r')
    put(g, 28, 2, 'y')
    return g
  }, [])
  return <Sprite grid={grid} pal={LAIR_PAL} className={className} />
}
