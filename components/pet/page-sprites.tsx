'use client'

// Sprites for the Wishlist shop, the Investments garden and the Trail map. Original art in the same flat
// style as the nests and envelopes: small grids, a 1px near-black outline, light from the top left.

import { useMemo, type CSSProperties } from 'react'
import { Sprite, blank, put, type Grid } from '@/components/pet/pixel-sprites'
import { GROWTH_NAME, type Growth, type Ware } from '@/utils/page-scenes'
import type { InvestmentType } from '@/types/investment'

const PAL: Record<string, string> = {
  k: '#1B2A41', K: '#3B4C68', // dark parts
  l: '#C9D4E3', L: '#8A99B0', w: '#FFFFFF', // metal, paper
  b: '#0066CC', n: '#004C99', c: '#8CE8E4', // Fico blue, screen
  g: '#3DB56B', G: '#1F7A43', h: '#A2E8B0', // leaves
  o: '#F0A630', O: '#FFD064', q: '#B5730E', // gold
  r: '#DB3A4E', R: '#94182E', p: '#FF8C8F', // red
  t: '#6E3A12', s: '#B5682A', e: '#F1E8D6', // wood, soil, cream
  F: '#FF9CC0', f: '#D94F86', // set per plant below
}

/* ---------- Wishlist: things on the shelf ---------- */

const WARE: Record<Ware, string[]> = {
  phone: ['.kkkkkkk.', '.kcccwck.', '.kccwcck.', '.kcwccck.', '.kccccck.', '.kccccck.', '.kcccwck.', '.kccwcck.', '.kccccck.', '.kccccck.', '.kkkkkkk.', '.kkklkkk.', '.kkkkkkk.'],
  laptop: ['..kkkkkkkkkkk..', '..kccccccwcck..', '..kcccccwccck..', '..kccccwccwck..', '..kccccccwcck..', '..kccccccccck..', '..kccccccccck..', '..kkkkkkkkkkk..', '.lllllllllllll.', 'llLlLlLlLlLlLll', 'LLLLLLLLLLLLLLL'],
  shoe: ['...rrrr........', '..rrrrrr.......', '..rrrrrww......', '..rrrrrrww.....', '..rRrrrrrwwr...', '..rRrrrrrrrrrr.', '..rRRrrrrrrrrrr', '..RRRRRRRRRRRRR', '.wwwwwwwwwwwwww', '.LLLLLLLLLLLLL.'],
  shirt: ['...bbb..bbb...', '..bbbbccbbbb..', '.bbbbbbbbbbbb.', 'bbbbbbbbbbbbbb', 'bbbbbbbbbbbbbn', 'bbb.bbbbbbn.nn', '....bbbbbbn...', '....bOOOObn...', '....bbbbbbn...', '....bbbbbbn...', '....bbbbbbn...', '....nnnnnnn...'],
  bag: ['.....ssss.....', '....s....s....', '....s....s....', '..oooooooooo..', '.ooOOOOOOOooq.', '.oOooooooooqq.', '.oooooooooooq.', '.qqqqqkkqqqqq.', '.ooooOkkooooq.', '.oooooooooooq.', '.oooooooooooq.', '..qqqqqqqqqq..'],
  watch: ['...kkkkk...', '...kKKKk...', '...kKKKk...', '..lllllll..', '.lwwwwwwwl.', '.lwwwkwwwlo', '.lwwwkwwwlo', '.lwwwkkkwL.', '.lwwwwwwwL.', '..LLLLLLL..', '...kKKKk...', '...kKKKk...', '...kkkkk...'],
  plane: ['......ww.......', '......wwl......', '.......wwl.....', 'bb.....wwwl....', 'bbb....wwwwl...', 'wwwwwwwwwwwwww.', 'wwwcwcwcwcwwkkw', 'lllllllllllllll', '......wwwwl....', '......wwwl.....', '.....wwwl......', '.....wwl.......'],
  game: ['...KKK...KKK...', '..kkkkkkkkkkk..', '.kkklkkkkkkrkk.', '.kklllkkkkokbk.', '.kkklkkkkkkgkk.', 'kkkkkkkkkkkkkkk', 'kkkkKKkkkKKkkkk', 'kkkkKKkkkKKkkkk', 'kkkkkkkkkkkkkkk', 'kkkk.......kkkk', 'kkk.........kkk'],
  camera: ['....kkkkk......', '.rr.kkkkkk.....', 'kkkkkkkkkkkkkkk', 'llllllllllllwwl', 'kkkkkLLLLkkkkkk', 'kkkkLnnnnLkkkkk', 'kkkkLncwnLkkkkk', 'kkkkLnccnLkkkkk', 'kkkkLnnnnLkkkkk', 'kkkkkLLLLkkkkkk', 'llllllllllllllL'],
  headphones: ['....rrrrrr....', '..rrRRRRRRrr..', '.rrR......Rrr.', '.rR........Rr.', 'rrR........Rrr', 'rr..........rr', 'kkk........kkk', 'kKkk......kkKk', 'kKkk......kkKk', 'kKkk......kkKk', 'kkkk......kkkk', '.kk........kk.'],
  book: ['.nnnnnnnnnnn', 'nbbbbbbbbbbn', 'nbbbOOOObbbn', 'nbbbOooObbbn', 'nbbbOooObbbn', 'nbbbOOOObbbn', 'nbbbbbbbbbbn', 'nbbbbbbbbbbn', 'nbbbbbbbbbbn', 'neeeeeeeeeen', 'neeeeeeeeeen', '.nnnnnnnnnnn'],
  house: ['......rr..kk..', '.....rrrr.kk..', '....rrrrrrkk..', '...rrrrrrrrk..', '..rrrrrrrrrr..', '.RRRRRRRRRRRR.', '..eeeeeeeeee..', '..eccweettee..', '..ecwceettee..', '..eccceetoee..', '..eeeeeettee..', '..eeeeeettee..'],
  car: ['....oooooo.....', '...ocwcoccoo...', '..occcwocccoo..', '.oooooooooooooo', 'Oooooooooooooow', 'ooooooooooooooo', 'qqkkkqqqqqkkkqq', '..klk.....klk..', '..kkk.....kkk..'],
  gift: ['...rr....rr...', '..r..r..r..r..', '...rrrrrrrr...', '.OOOOOrrOOOOO.', '.oooooRRooooo.', '.qqqqqRRqqqqq.', '..OOOOrrOOOO..', '..ooooRRoooo..', '..ooooRRoooo..', '..ooooRRoooo..', '..ooooRRoooo..', '..qqqqRRqqqq..'],
}
const toGrid = (rows: string[]): Grid => rows.map((r) => [...r])

export function WareSprite({ ware, className }: { ware: Ware; className?: string }) {
  const grid = useMemo(() => toGrid(WARE[ware]), [ware])
  return <Sprite grid={grid} pal={PAL} className={className} />
}

/* ---------- Investments: one plant per holding ---------- */

/** Flower colours per type, light and deep, so two plants in the garden can be told apart. */
const PETALS: Record<InvestmentType, [string, string]> = {
  stocks: ['#7FB4FF', '#2563EB'],
  mutual_funds: ['#C9B0FF', '#7C3AED'],
  bonds: ['#8CE8E4', '#0D9488'],
  crypto: ['#FFE08A', '#F59E0B'],
  real_estate: ['#FF9C9C', '#DC2626'],
  savings: ['#FFFFFF', '#F0A630'],
  other: ['#FFC2D9', '#D94F86'],
}

function plantGrid(growth: Growth): Grid {
  const g = blank(20, 24)
  const cx = 10
  // Mound of soil.
  for (let y = 21; y < 24; y++) for (let x = 0; x < 20; x++) if (Math.abs(x - 9.5) < 6 + (y - 21) * 1.6) put(g, x, y, y === 21 ? 's' : 't')
  const leaf = (x: number, y: number, dir: 1 | -1, n: number) => {
    for (let i = 0; i < n; i++) {
      put(g, x + dir * i, y - Math.min(i, 2), 'g')
      if (i > 0) put(g, x + dir * i, y - Math.min(i, 2) + 1, 'G')
      if (i > 0 && i < n - 1) put(g, x + dir * i, y - Math.min(i, 2) - 1, 'h')
    }
  }
  const stem = (top: number) => {
    for (let y = top; y < 21; y++) put(g, cx, y, 'G')
  }
  const flower = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) put(g, x + dx, y + dy, Math.abs(dx) + Math.abs(dy) < 2 ? 'O' : dy > 0 || dx > 1 ? 'f' : 'F')
  }
  if (growth === 'picked') {
    // A stump, the harvest is in.
    for (let y = 18; y < 21; y++) for (let x = 8; x < 13; x++) put(g, x, y, y === 18 ? 'e' : 's')
    return g
  }
  if (growth === 'droop') {
    stem(14)
    for (let i = 1; i < 5; i++) put(g, cx + i, 13 + (i > 2 ? i - 2 : 0), 'G')
    for (const [x, y] of [[14, 16], [15, 17], [14, 17], [13, 17]]) put(g, x, y, 'g')
    for (const [x, y] of [[9, 17], [8, 18], [7, 19], [8, 19]]) put(g, x, y, 'g')
    return g
  }
  if (growth === 'sprout') {
    stem(16)
    leaf(9, 16, -1, 4)
    leaf(11, 16, 1, 4)
    return g
  }
  if (growth === 'leafy') {
    stem(10)
    leaf(9, 18, -1, 5)
    leaf(11, 16, 1, 5)
    leaf(9, 13, -1, 4)
    leaf(11, 11, 1, 4)
    put(g, cx, 9, 'h')
    return g
  }
  // Bush and bloom: a round crown.
  stem(12)
  put(g, cx - 1, 20, 'G')
  for (let y = 2; y < 18; y++)
    for (let x = 1; x < 19; x++) {
      const d = ((x - 9.7) / 8.4) ** 2 + ((y - 10) / 7.4) ** 2
      if (d > 1) continue
      put(g, x, y, d > 0.72 && (x > 11 || y > 12) ? 'G' : (x * 5 + y * 3) % 9 === 0 ? 'h' : (x * 3 + y * 7) % 11 === 0 ? 'G' : 'g')
    }
  if (growth === 'bush') {
    for (const [x, y] of [[6, 7], [13, 9], [8, 13]]) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(g, x + dx, y + dy, dx + dy ? 'f' : 'F')
    return g
  }
  flower(6, 7)
  flower(13, 6)
  flower(10, 13)
  return g
}

export function PlantSprite({ growth, type, className }: { growth: Growth; type: InvestmentType; className?: string }) {
  const grid = useMemo(() => plantGrid(growth), [growth])
  const pal = useMemo(() => ({ ...PAL, F: (PETALS[type] ?? PETALS.other)[0], f: (PETALS[type] ?? PETALS.other)[1] }), [type])
  return <Sprite grid={grid} pal={pal} className={className} label={`Plant: ${GROWTH_NAME[growth].toLowerCase()}`} />
}

/* ---------- Trail: scenery ---------- */

const SCENERY = {
  tree: ['...gggg...', '..gghggg..', '.gghggggG.', 'ggggggggGG', 'gghggggGGG', '.ggggGGGG.', '..GGGGGG..', '....tt....', '....tt....', '...tttt...'],
  mango: ['...gggg...', '..gghggg..', '.ggOoggOG.', 'gggoggggoG', 'gghgggOGGG', '.gOggGoGG.', '..oGGGGG..', '....tt....', '....tt....', '...tttt...'],
  rock: ['...LLL...', '..LlllL..', '.LllLLLK.', 'LlLLLLKKK', 'KKKKKKKKK'],
  flowers: ['.p...O..', 'pOp.OwO.', '.g...g..', '.g..gg..'],
  lantern: ['...q...', '..qqq..', '.rrrrr.', 'rrOOprr', 'rrOOprr', 'rrrrrrr', '.rrrrr.', '..qqq..', '...o...', '..o.o..'],
  peak: ['......ww......', '.....wwwl.....', '....wwwwll....', '...LwwLwLLL...', '..LLLLLLLKKK..', '.LLLLLLLKKKKK.', 'LLLLLLLKKKKKKK', 'KKKKKKKKKKKKKK'],
} as const
export type SceneryKind = keyof typeof SCENERY

export function ScenerySprite({ kind, className, style }: { kind: SceneryKind; className?: string; style?: CSSProperties }) {
  const grid = useMemo(() => toGrid([...SCENERY[kind]]), [kind])
  return <Sprite grid={grid} pal={PAL} className={className} style={style} />
}
