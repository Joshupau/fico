'use client'

// The eight monsters of the card battles, original designs drawn in the same flat pixel style as the
// envelopes and nests: 1px near-black outline, three tones, light from the top left, facing left
// toward the pet.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { blank, put as putCell, type Grid } from '@/components/pet/pixel-sprites'
import { cn } from '@/lib/utils'

/*
 * Bones. Each drawing below says which part it is drawing with bone(g, kind) before the part: the
 * body, a head, legs, arms, wings, ears, a tail, a held item, a puffed throat, or ground it stands on.
 * Every pixel is recorded into the part it was drawn as, in drawing order, so the parts can move on
 * their own (a leg lifts, a wing flaps, a head bobs) while the still picture stays exactly as drawn.
 * Eyes become their own small part, inside whatever part they were drawn on, so they can blink.
 */
type Kind = 'body' | 'head' | 'leg' | 'arm' | 'wing' | 'ear' | 'tail' | 'item' | 'puff' | 'ground'
type Seg = { chain: string[]; cells: Map<number, string> }
let rec: { segs: Seg[]; chain: string[]; count: Partial<Record<Kind, number>> } | null = null
const OUTSIDE: Kind[] = ['leg', 'ground']
/** Start drawing a new part. Each call is a part of its own (two legs = two calls), except the body. */
function bone(_g: Grid, kind: Kind) {
  if (!rec) return
  if (kind === 'body') {
    rec.chain = ['body']
    return
  }
  const n = rec.count[kind] ?? 0
  rec.count[kind] = n + 1
  rec.chain = OUTSIDE.includes(kind) ? [`${kind}${n}`] : ['body', `${kind}${n}`]
}
const put = (g: Grid, x: number, y: number, c: string) => {
  putCell(g, x, y, c)
  if (!rec) return
  x = Math.round(x)
  y = Math.round(y)
  if (y < 0 || y >= g.length || x < 0 || x >= g[0].length) return
  const i = y * W + x
  if (c === '.') {
    for (const seg of rec.segs) seg.cells.delete(i)
    return
  }
  let seg = rec.segs[rec.segs.length - 1]
  if (!seg || seg.chain.join('>') !== rec.chain.join('>')) rec.segs.push((seg = { chain: rec.chain, cells: new Map() }))
  seg.cells.set(i, c)
}

/* Tones, dark to light, one letter each. */
const PAL: Record<string, string> = {
  A: '#8E2A55', B: '#D94F86', C: '#FF9CC0', // pink
  D: '#6E3A12', E: '#B5682A', F: '#E8A45C', // brown
  G: '#94182E', H: '#DB3A4E', I: '#FF8C8F', // red
  J: '#1F6B3C', K: '#3DB56B', L: '#A2E8B0', // green
  M: '#3B1670', N: '#7446C4', O: '#B79AF2', // violet
  P: '#56657E', Q: '#93A4BD', R: '#DCE5F0', // fog
  S: '#9A5B00', T: '#F0A630', U: '#FFE08A', // gold
  V: '#0B5C66', W: '#1FA3AC', X: '#8CE8E4', // teal
  w: '#FFFFFF', k: '#0B1020',
}
type Tones = [string, string, string]
const PINK: Tones = ['A', 'B', 'C']
const BROWN: Tones = ['D', 'E', 'F']
const RED: Tones = ['G', 'H', 'I']
const GREEN: Tones = ['J', 'K', 'L']
const VIOLET: Tones = ['M', 'N', 'O']
const FOG: Tones = ['P', 'Q', 'R']
const GOLD: Tones = ['S', 'T', 'U']
const TEAL: Tones = ['V', 'W', 'X']

/** A shaded oval. */
function ball(g: Grid, cx: number, cy: number, rx: number, ry: number, [dark, mid, light]: Tones) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      if (nx * nx + ny * ny > 1) continue
      const lit = -nx * 0.5 - ny * 0.85
      put(g, x, y, lit > 0.5 ? light : lit < -0.4 ? dark : mid)
    }
}
const box = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c)
}
const line = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string, thick = 1) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  for (let i = 0; i <= n; i++) for (let t = 0; t < thick; t++) put(g, x0 + ((x1 - x0) * i) / n + t, y0 + ((y1 - y0) * i) / n, c)
}
/** An eye looking left. */
const eye = (g: Grid, x: number, y: number, size = 3) => {
  const was = rec?.chain
  if (rec) rec.chain = [...rec.chain, `eye${x},${y}`]
  box(g, x, y, x + size - 1, y + size, 'w')
  box(g, x, y + 1, x + Math.max(0, size - 2), y + size - 1, 'k')
  if (rec && was) rec.chain = was
}

const W = 32
const H = 28
const DRAW: Record<string, (g: Grid) => void> = {
  // A small horned sprite, one arm up with a shiny tag.
  imp(g) {
    bone(g, 'tail')
    line(g, 24, 21, 29, 17, 'A', 2)
    line(g, 29, 17, 28, 13, 'B', 2)
    bone(g, 'head')
    line(g, 10, 7, 7, 1, 'S', 3)
    line(g, 20, 7, 23, 1, 'S', 3)
    bone(g, 'body')
    ball(g, 16, 20, 6.5, 6.5, PINK)
    bone(g, 'head')
    ball(g, 15.5, 11, 8.5, 7, PINK)
    bone(g, 'leg')
    box(g, 11, 25, 13, 27, 'A')
    bone(g, 'leg')
    box(g, 18, 25, 20, 27, 'A')
    bone(g, 'arm')
    line(g, 9, 19, 5, 15, 'B', 2)
    box(g, 2, 10, 6, 15, 'T')
    box(g, 2, 10, 5, 11, 'U')
    put(g, 4, 12, 'S')
    bone(g, 'head')
    eye(g, 9, 9)
    eye(g, 16, 9)
    line(g, 11, 15, 17, 15, 'k')
    put(g, 12, 16, 'w')
    put(g, 16, 16, 'w')
  },
  // Round body, long folded legs, a coin it nibbled.
  flea(g) {
    for (const [x, d] of [[13, -4], [18, 0], [23, 4]] as const) {
      bone(g, 'leg')
      line(g, x, 18, x + d + 3, 13, 'D', 2)
      line(g, x + d + 3, 13, x + d + 5, 26, 'E', 2)
    }
    bone(g, 'body')
    ball(g, 18, 15, 9, 8, BROWN)
    for (const x of [16, 20, 24]) line(g, x, 9, x + 1, 21, 'D')
    bone(g, 'head')
    ball(g, 9, 14, 5.5, 5, BROWN)
    line(g, 8, 10, 4, 4, 'D')
    line(g, 10, 10, 9, 3, 'D')
    eye(g, 6, 12)
    bone(g, 'item')
    ball(g, 3, 22, 3, 3, GOLD)
    put(g, 5, 20, '.')
    put(g, 5, 21, '.')
    line(g, 6, 18, 5, 19, 'D')
  },
  // A hermit crab that lives in a shopping cart.
  crab(g) {
    box(g, 13, 5, 29, 16, 'Q')
    for (let x = 15; x < 29; x += 3) line(g, x, 5, x, 16, 'P')
    for (let y = 8; y < 16; y += 3) line(g, 13, y, 29, y, 'P')
    bone(g, 'item')
    ball(g, 18, 4, 4, 3, GREEN)
    box(g, 22, 0, 27, 5, 'T')
    box(g, 22, 0, 27, 1, 'U')
    line(g, 29, 5, 31, 2, 'P', 1)
    bone(g, 'body')
    box(g, 12, 5, 30, 5, 'R')
    ball(g, 14, 20, 9, 5, RED)
    for (const x of [10, 15, 20]) {
      bone(g, 'leg')
      line(g, x, 23, x - 2, 27, 'G', 2)
    }
    bone(g, 'arm')
    ball(g, 4, 14, 4, 4, RED)
    line(g, 1, 11, 4, 14, 'k')
    bone(g, 'arm')
    ball(g, 26, 21, 3.5, 3.5, RED)
    bone(g, 'head')
    line(g, 9, 16, 9, 12, 'H')
    line(g, 14, 16, 14, 12, 'H')
    eye(g, 8, 9, 2)
    eye(g, 13, 9, 2)
    bone(g, 'body')
    line(g, 8, 21, 13, 21, 'k')
  },
  // A snail whose shell is a renewal arrow going round.
  snail(g) {
    for (let x = 3; x < 31; x++) for (let y = 22; y < 27; y++) if (y > 22 || x < 26) put(g, x, y, y > 25 ? 'J' : y < 24 ? 'L' : 'K')
    bone(g, 'head')
    ball(g, 6, 18, 4, 6, GREEN)
    bone(g, 'item')
    ball(g, 19, 13, 10, 10, VIOLET)
    for (let a = 0; a < 300; a += 6) put(g, 19 + Math.cos((a * Math.PI) / 180) * 5.5, 13 + Math.sin((a * Math.PI) / 180) * 5.5, 'U')
    line(g, 22, 6, 25, 9, 'U', 2)
    line(g, 25, 9, 21, 11, 'U', 2)
    bone(g, 'head')
    line(g, 5, 13, 3, 7, 'K')
    line(g, 8, 13, 9, 7, 'K')
    eye(g, 2, 4, 2)
    eye(g, 8, 4, 2)
    line(g, 3, 20, 6, 20, 'k')
  },
  // A moth with a glowing screen for a belly.
  moth(g) {
    for (const s of [-1, 1]) {
      bone(g, 'wing')
      ball(g, 16 + s * 8, 10, 7.5, 8, VIOLET)
      ball(g, 16 + s * 6.5, 20, 5.5, 5.5, VIOLET)
      ball(g, 16 + s * 9, 9, 3, 3, GOLD)
      put(g, 16 + s * 9, 9, 'k')
      line(g, 16 + s * 2, 5, 16 + s * 5, 0, 'O')
    }
    bone(g, 'body')
    ball(g, 16, 16, 4.5, 10, BROWN)
    box(g, 14, 17, 18, 23, 'X')
    box(g, 14, 17, 18, 17, 'w')
    line(g, 15, 20, 17, 20, 'V')
    bone(g, 'head')
    ball(g, 16, 8, 5, 4.5, BROWN)
    eye(g, 12, 6)
    eye(g, 17, 6)
  },
  // A wide toad with a puffed throat and a little crown.
  toad(g) {
    ball(g, 17, 18, 13, 9, GREEN)
    bone(g, 'puff')
    ball(g, 10, 20, 7.5, 6, GOLD)
    bone(g, 'head')
    ball(g, 9, 8, 4, 4, GREEN)
    ball(g, 19, 8, 4, 4, GREEN)
    eye(g, 7, 6)
    eye(g, 17, 6)
    bone(g, 'body')
    line(g, 3, 14, 20, 14, 'J')
    for (const [x, y] of [[24, 14], [27, 18], [22, 20]] as const) box(g, x, y, x + 1, y + 1, 'J')
    bone(g, 'leg')
    ball(g, 6, 26, 4.5, 2, GREEN)
    bone(g, 'leg')
    ball(g, 25, 26, 5, 2, GREEN)
    bone(g, 'head')
    box(g, 11, 2, 17, 4, 'T')
    for (const x of [11, 14, 17]) line(g, x, 0, x, 2, 'U')
  },
  // A drifting cloud with sleepy eyes, a receipt sticking out.
  fog(g) {
    bone(g, 'item')
    box(g, 22, 1, 28, 12, 'w')
    for (const y of [3, 5, 7]) line(g, 23, y, 26, y, 'P')
    bone(g, 'body')
    ball(g, 10, 13, 8, 7, FOG)
    ball(g, 19, 11, 8, 8, FOG)
    ball(g, 25, 16, 6, 6, FOG)
    ball(g, 15, 18, 13, 6, FOG)
    bone(g, 'tail')
    for (const [x, n] of [[6, 3], [13, 5], [20, 4], [26, 2]] as const) line(g, x, 23, x - 1, 23 + n, 'Q', 2)
    bone(g, 'head')
    line(g, 7, 12, 11, 12, 'k')
    line(g, 7, 13, 11, 13, 'w')
    line(g, 16, 12, 20, 12, 'k')
    line(g, 16, 13, 20, 13, 'w')
    ball(g, 13, 18, 2, 1.6, ['k', 'k', 'k'])
  },
  // A stout dragon with small wings and a hoard under its foot.
  dragon(g) {
    bone(g, 'tail')
    line(g, 25, 23, 31, 18, 'V', 3)
    bone(g, 'wing')
    for (let i = 0; i < 9; i++) line(g, 21, 12, 23 + i, 2 + i, i % 3 ? 'H' : 'G')
    bone(g, 'body')
    ball(g, 18, 18, 8.5, 8, TEAL)
    ball(g, 14.5, 20, 4.5, 6, GOLD)
    for (const y of [17, 20, 23]) line(g, 11, y, 18, y, 'S')
    bone(g, 'head')
    ball(g, 11, 8, 7.5, 6, TEAL)
    ball(g, 6, 10, 5, 3.5, TEAL)
    line(g, 13, 3, 16, 0, 'U', 2)
    line(g, 17, 5, 20, 2, 'U', 2)
    eye(g, 9, 5)
    put(g, 3, 8, 'k')
    line(g, 2, 12, 9, 12, 'k')
    put(g, 4, 13, 'w')
    put(g, 7, 13, 'w')
    bone(g, 'arm')
    line(g, 11, 18, 7, 17, 'W', 2)
    bone(g, 'body')
    for (const [x, y] of [[3, 25], [8, 26], [25, 26], [29, 25]] as const) ball(g, x, y, 2.6, 1.8, GOLD)
    bone(g, 'leg')
    ball(g, 13, 26, 3.5, 1.8, TEAL)
    bone(g, 'leg')
    ball(g, 21, 26, 3.5, 1.8, TEAL)
  },
  // --- bosses: bigger, filling the whole frame ---
  // A blocky stone golem carrying a stack of sale tags.
  golem(g) {
    bone(g, 'leg')
    box(g, 9, 22, 13, 27, 'D')
    bone(g, 'leg')
    box(g, 19, 22, 23, 27, 'D')
    bone(g, 'body')
    ball(g, 16, 16, 10, 8, BROWN)
    for (const [x, y] of [[11, 13], [18, 19], [21, 12]] as const) box(g, x, y, x + 2, y + 1, 'D')
    bone(g, 'head')
    ball(g, 14, 7, 7, 5.5, BROWN)
    bone(g, 'arm')
    line(g, 5, 15, 2, 22, 'E', 3)
    bone(g, 'arm')
    line(g, 27, 15, 30, 21, 'E', 3)
    bone(g, 'item')
    for (const [x, y] of [[24, 2], [26, 6], [23, 9]] as const) {
      box(g, x, y, x + 5, y + 3, 'H')
      box(g, x, y, x + 1, y + 1, 'I')
      put(g, x + 4, y + 2, 'w')
    }
    bone(g, 'head')
    eye(g, 9, 5)
    eye(g, 15, 5)
    line(g, 10, 10, 17, 10, 'k')
  },
  // A big round ogre peeking over boxes it never opened.
  ogre(g) {
    bone(g, 'head')
    ball(g, 17, 12, 11, 9.5, GREEN)
    line(g, 8, 3, 6, 0, 'J', 2)
    line(g, 25, 3, 27, 0, 'J', 2)
    eye(g, 11, 7)
    eye(g, 19, 7)
    line(g, 12, 14, 22, 14, 'k')
    put(g, 13, 15, 'w')
    put(g, 21, 15, 'w')
    bone(g, 'body')
    for (const [x0, y0, x1, y1] of [[1, 18, 12, 27], [13, 20, 22, 27], [23, 17, 31, 27]] as const) {
      box(g, x0, y0, x1, y1, 'E')
      box(g, x0, y0, x1, y0 + 1, 'F')
      line(g, Math.floor((x0 + x1) / 2), y0, Math.floor((x0 + x1) / 2), y1, 'D')
    }
  },
  // A long violet leech with a straw, sipping from a gold coin.
  leech(g) {
    for (let i = 0; i < 6; i++) ball(g, 26 - i * 3.4, 18 - Math.sin(i / 1.6) * 6, 5.5 - i * 0.2, 5, VIOLET)
    for (let i = 1; i < 6; i++) line(g, 26 - i * 3.4, 14 - Math.sin(i / 1.6) * 6, 26 - i * 3.4, 22 - Math.sin(i / 1.6) * 6, 'M')
    bone(g, 'head')
    ball(g, 7, 9, 6, 5.5, VIOLET)
    eye(g, 4, 6)
    eye(g, 9, 6)
    bone(g, 'item')
    line(g, 3, 12, 0, 20, 'R', 2)
    bone(g, 'ground')
    ball(g, 3, 24, 4, 3.5, GOLD)
    put(g, 2, 23, 'U')
  },
  // A towering stone figure holding a carved "0%" slab.
  colossus(g) {
    bone(g, 'leg')
    box(g, 9, 21, 13, 27, 'P')
    bone(g, 'leg')
    box(g, 19, 21, 23, 27, 'P')
    bone(g, 'body')
    box(g, 8, 9, 24, 22, 'Q')
    box(g, 8, 9, 10, 22, 'P')
    bone(g, 'head')
    box(g, 11, 1, 21, 9, 'Q')
    box(g, 11, 1, 21, 2, 'R')
    box(g, 12, 4, 14, 6, 'H')
    box(g, 18, 4, 20, 6, 'H')
    line(g, 13, 8, 19, 8, 'k')
    bone(g, 'item')
    box(g, 25, 8, 31, 22, 'R')
    box(g, 25, 8, 31, 9, 'w')
    line(g, 27, 12, 27, 17, 'k')
    line(g, 29, 12, 29, 17, 'k')
    line(g, 26, 18, 30, 11, 'k')
    bone(g, 'arm')
    line(g, 4, 11, 1, 20, 'Q', 3)
    bone(g, 'body')
    for (const y of [12, 16, 20]) line(g, 11, y, 22, y, 'P')
  },

  // --- season bosses (utils/seasons.ts), one for each month ---
  // January: a pale ghost holding a long list of plans that trails off.
  wraith(g) {
    bone(g, 'head')
    ball(g, 15, 11, 9, 9, FOG)
    bone(g, 'body')
    box(g, 6, 12, 24, 22, 'Q')
    bone(g, 'tail')
    for (let x = 6; x <= 24; x += 3) box(g, x, 23, x + 1, 25 - (x % 2), 'Q')
    bone(g, 'body')
    box(g, 6, 12, 7, 22, 'P')
    bone(g, 'head')
    eye(g, 10, 8)
    eye(g, 16, 8)
    line(g, 11, 14, 17, 14, 'k')
    bone(g, 'item')
    box(g, 23, 6, 30, 20, 'w')
    for (const y of [8, 11, 14]) line(g, 24, y, 29, y, 'P')
    line(g, 24, 17, 26, 17, 'P')
    bone(g, 'ground')
    for (const [x, y] of [[2, 4], [27, 2], [4, 22]] as const) { put(g, x, y, 'U'); put(g, x + 1, y + 1, 'T') }
  },
  // February: a round pink cupid with tiny wings and a bow loaded with a gift card.
  cupid(g) {
    bone(g, 'wing')
    ball(g, 23, 11, 5, 4, ['P', 'R', 'w'])
    bone(g, 'body')
    ball(g, 16, 15, 9, 9, PINK)
    eye(g, 11, 11)
    eye(g, 17, 11)
    line(g, 13, 18, 18, 18, 'k')
    put(g, 12, 17, 'k'); put(g, 19, 17, 'k')
    bone(g, 'item')
    ball(g, 16, 5, 4, 2, GOLD)
    bone(g, 'arm')
    line(g, 4, 6, 1, 14, 'D', 1)
    line(g, 1, 14, 4, 22, 'D', 1)
    line(g, 4, 6, 4, 22, 'w')
    line(g, 1, 14, 10, 14, 'E')
    box(g, 0, 12, 2, 16, 'T')
    bone(g, 'leg')
    box(g, 12, 24, 14, 27, 'B')
    bone(g, 'leg')
    box(g, 18, 24, 20, 27, 'B')
  },
  // March: a big flower whose petals are price tags, on a thick stem.
  bloom(g) {
    line(g, 16, 14, 16, 27, 'J', 3)
    bone(g, 'arm')
    ball(g, 9, 22, 5, 2.5, GREEN)
    bone(g, 'arm')
    ball(g, 24, 20, 5, 2.5, GREEN)
    bone(g, 'head')
    for (let i = 0; i < 6; i++) {
      const q = (i / 6) * Math.PI * 2
      ball(g, 17 + Math.cos(q) * 7.5, 10 + Math.sin(q) * 6.5, 4, 3.5, PINK)
    }
    ball(g, 17, 10, 5.5, 5, GOLD)
    eye(g, 13, 8)
    eye(g, 18, 8)
    line(g, 15, 13, 19, 13, 'k')
    bone(g, 'item')
    box(g, 25, 1, 30, 4, 'H')
    put(g, 26, 2, 'w')
  },
  // April: a gull with a sun hat and a plane ticket in its beak.
  gull(g) {
    ball(g, 18, 16, 10, 7, ['P', 'R', 'w'])
    bone(g, 'wing')
    ball(g, 24, 12, 7, 4, ['P', 'Q', 'R'])
    bone(g, 'head')
    ball(g, 10, 9, 6, 5.5, ['P', 'R', 'w'])
    box(g, 1, 9, 5, 11, 'T')
    box(g, 1, 11, 4, 12, 'S')
    eye(g, 8, 6)
    box(g, 3, 1, 16, 2, 'U')
    box(g, 6, 0, 13, 2, 'T')
    bone(g, 'item')
    box(g, 0, 13, 6, 17, 'w')
    line(g, 1, 15, 5, 15, 'X')
    bone(g, 'leg')
    line(g, 14, 23, 13, 27, 'T')
    bone(g, 'leg')
    line(g, 21, 23, 22, 27, 'T')
  },
  // May: a striped donkey pinata with paper fringe, dropping candy.
  pinata(g) {
    box(g, 9, 10, 27, 20, 'H')
    for (let y = 10; y <= 20; y += 2) line(g, 9, y, 27, y, y % 4 === 0 ? 'T' : 'K')
    bone(g, 'head')
    box(g, 4, 3, 11, 12, 'N')
    for (let y = 3; y <= 12; y += 2) line(g, 4, y, 11, y, 'U')
    box(g, 5, 0, 6, 3, 'N')
    box(g, 9, 0, 10, 3, 'N')
    eye(g, 5, 5)
    box(g, 1, 8, 4, 11, 'N')
    for (const x of [10, 14, 22, 26]) {
      bone(g, 'leg')
      box(g, x, 21, x + 1, 26, 'H')
    }
    bone(g, 'tail')
    line(g, 27, 11, 31, 8, 'T', 1)
    bone(g, 'ground')
    for (const [x, y, c] of [[16, 25, 'C'], [19, 23, 'X'], [13, 27, 'U']] as const) box(g, x, y, x + 1, y + 1, c)
  },
  // June: a teal kraken holding a delivery bag and a phone.
  kraken(g) {
    ball(g, 17, 9, 9, 8, TEAL)
    eye(g, 12, 7)
    eye(g, 18, 7)
    line(g, 13, 13, 20, 13, 'k')
    for (let i = 0; i < 5; i++) {
      bone(g, 'leg')
      const x = 9 + i * 4
      line(g, x, 16, x - 2 + (i % 2) * 4, 26, 'W', 2)
      put(g, x - 2 + (i % 2) * 4, 27, 'X')
    }
    bone(g, 'item')
    box(g, 0, 14, 7, 22, 'T')
    box(g, 0, 14, 7, 15, 'S')
    box(g, 2, 17, 5, 19, 'w')
    bone(g, 'item')
    box(g, 26, 14, 30, 22, 'k')
    box(g, 27, 15, 29, 20, 'X')
    bone(g, 'ground')
    for (const [x, y] of [[3, 2], [8, 0], [27, 3]] as const) line(g, x, y, x - 1, y + 2, 'X')
  },
  // July: a swirling wind spirit with a capsule toy machine for a belly.
  gale(g) {
    for (let i = 0; i < 3; i++) ball(g, 16, 14 - i, 11 - i * 3, 9 - i * 2.5, i % 2 ? ['V', 'X', 'w'] : ['P', 'R', 'w'])
    eye(g, 10, 5)
    eye(g, 16, 5)
    ball(g, 16, 17, 6, 6, ['V', 'W', 'X'])
    for (const [x, y, c] of [[13, 15, 'H'], [17, 14, 'T'], [15, 19, 'N'], [19, 18, 'K']] as const) box(g, x, y, x + 1, y + 1, c)
    box(g, 12, 23, 20, 26, 'H')
    box(g, 15, 24, 17, 25, 'k')
    bone(g, 'tail')
    line(g, 2, 10, 6, 8, 'R')
    line(g, 26, 22, 31, 20, 'R')
    line(g, 1, 20, 5, 19, 'R')
  },
  // August: a small green gremlin hugging a giant shiny phone.
  gremlin(g) {
    ball(g, 12, 15, 8, 8, GREEN)
    bone(g, 'ear')
    line(g, 5, 9, 1, 4, 'K', 2)
    bone(g, 'ear')
    line(g, 19, 9, 23, 4, 'K', 2)
    bone(g, 'body')
    eye(g, 7, 12, 4)
    eye(g, 13, 12, 4)
    line(g, 8, 19, 15, 19, 'k')
    put(g, 10, 20, 'w')
    bone(g, 'item')
    box(g, 20, 5, 30, 26, 'k')
    box(g, 21, 7, 29, 23, 'W')
    box(g, 21, 7, 29, 9, 'X')
    box(g, 24, 24, 26, 25, 'Q')
    line(g, 22, 11, 26, 11, 'w')
    bone(g, 'ground')
    for (const [x, y] of [[30, 2], [18, 2]] as const) { put(g, x, y, 'U'); put(g, x, y + 1, 'U') }
  },
  // September: an elf in red and green with a calendar and a shopping bag, already in September.
  elf(g) {
    bone(g, 'head')
    line(g, 14, 0, 19, 6, 'J', 2)
    ball(g, 13, 0, 1.5, 1.5, ['w', 'w', 'w'])
    box(g, 10, 6, 22, 8, 'K')
    ball(g, 16, 12, 6, 5, ['E', 'F', 'U'])
    eye(g, 12, 10)
    eye(g, 17, 10)
    line(g, 14, 15, 18, 15, 'k')
    bone(g, 'body')
    box(g, 9, 17, 23, 25, 'H')
    box(g, 9, 21, 23, 22, 'T')
    bone(g, 'leg')
    box(g, 12, 26, 14, 27, 'J')
    bone(g, 'leg')
    box(g, 18, 26, 20, 27, 'J')
    bone(g, 'item')
    box(g, 0, 12, 7, 21, 'w')
    box(g, 0, 12, 7, 14, 'H')
    for (const [x, y] of [[2, 16], [5, 16], [2, 19], [5, 19]] as const) put(g, x, y, 'P')
    bone(g, 'item')
    box(g, 25, 16, 31, 25, 'T')
    line(g, 26, 16, 28, 12, 'S')
    line(g, 30, 16, 28, 12, 'S')
  },
  // October: a ghostly shopping cart with glowing eyes and floating boxes.
  ghost(g) {
    line(g, 2, 3, 6, 3, 'P', 1)
    line(g, 6, 3, 9, 18, 'P', 1)
    box(g, 8, 8, 28, 18, 'R')
    for (let x = 10; x <= 26; x += 4) line(g, x, 9, x, 17, 'Q')
    line(g, 9, 13, 27, 13, 'Q')
    box(g, 8, 8, 28, 8, 'P')
    box(g, 13, 11, 15, 13, 'T')
    box(g, 20, 11, 22, 13, 'T')
    put(g, 14, 12, 'k'); put(g, 21, 12, 'k')
    line(g, 15, 16, 20, 16, 'k')
    for (const x of [10, 24]) {
      bone(g, 'leg'); ball(g, x + 0.5, 23, 2.5, 2.5, FOG); put(g, x, 23, 'k') }
    bone(g, 'item')
    for (const [x, y] of [[12, 1], [21, 3]] as const) { box(g, x, y, x + 4, y + 3, 'E'); line(g, x + 2, y, x + 2, y + 3, 'D') }
  },
  // November: a sly orange fox with a stack of vouchers and a countdown clock.
  fox(g) {
    ball(g, 18, 17, 9, 7, ['D', 'E', 'F'])
    bone(g, 'tail')
    ball(g, 28, 13, 3.5, 7, ['D', 'E', 'w'])
    bone(g, 'head')
    ball(g, 11, 9, 7, 6, ['D', 'E', 'F'])
    line(g, 6, 4, 6, 0, 'D', 2)
    line(g, 14, 4, 15, 0, 'D', 2)
    box(g, 2, 10, 7, 14, 'w')
    put(g, 2, 10, 'k')
    eye(g, 8, 7)
    eye(g, 13, 7)
    bone(g, 'leg')
    box(g, 13, 23, 15, 27, 'D')
    bone(g, 'leg')
    box(g, 21, 23, 23, 27, 'D')
    bone(g, 'item')
    for (let i = 0; i < 3; i++) box(g, 0 + i, 18 + i * 2, 8 + i, 19 + i * 2, i % 2 ? 'U' : 'T')
    bone(g, 'item')
    ball(g, 24, 4, 3.5, 3.5, ['P', 'R', 'w'])
    line(g, 24, 4, 24, 2, 'k')
    line(g, 24, 4, 26, 4, 'k')
  },
  // December: a big white yeti carrying a stack of wrapped presents.
  yeti(g) {
    ball(g, 16, 15, 11, 10, ['Q', 'R', 'w'])
    bone(g, 'head')
    ball(g, 12, 10, 6, 5, ['P', 'Q', 'R'])
    eye(g, 9, 8)
    eye(g, 14, 8)
    line(g, 10, 13, 15, 13, 'k')
    put(g, 11, 14, 'w'); put(g, 14, 14, 'w')
    bone(g, 'leg')
    box(g, 9, 24, 13, 27, 'Q')
    bone(g, 'leg')
    box(g, 19, 24, 23, 27, 'Q')
    bone(g, 'item')
    for (const [x0, y0, x1, y1, c, r] of [[20, 14, 30, 22, 'H', 'U'], [21, 7, 29, 13, 'K', 'H'], [23, 2, 28, 6, 'N', 'U']] as const) {
      box(g, x0, y0, x1, y1, c)
      line(g, Math.floor((x0 + x1) / 2), y0, Math.floor((x0 + x1) / 2), y1, r)
      line(g, x0, Math.floor((y0 + y1) / 2), x1, Math.floor((y0 + y1) / 2), r)
    }
    // Santa hat on its head, tipping left.
    bone(g, 'head')
    ball(g, 12, 4, 6, 1.5, ['P', 'R', 'w'])
    ball(g, 11, 2, 4.5, 1.6, ['G', 'H', 'I'])
    ball(g, 6, 1, 2.5, 1.2, ['G', 'H', 'I'])
    ball(g, 3, 2, 1.5, 1.5, ['w', 'w', 'w'])
  },

  // --- world bosses (utils/world-boss.ts): one a week, fought by everyone ---
  // A huge stone-and-gold giant with an up arrow carved on its chest.
  titan(g) {
    bone(g, 'leg')
    box(g, 8, 22, 13, 27, 'P')
    bone(g, 'leg')
    box(g, 19, 22, 24, 27, 'P')
    bone(g, 'body')
    ball(g, 16, 15, 11, 8.5, FOG)
    bone(g, 'head')
    ball(g, 16, 5, 6.5, 5, FOG)
    for (const [x, y] of [[3, 9], [27, 9]] as const) {
      bone(g, 'arm')
      ball(g, x, y + 4, 3, 6, FOG)
    }
    // Gold up arrow on the chest.
    bone(g, 'body')
    for (let y = 0; y < 5; y++) line(g, 16 - y, 10 + y, 16 + y, 10 + y, 'T')
    box(g, 15, 15, 17, 21, 'T')
    box(g, 15, 15, 15, 21, 'U')
    // Crown of price tags.
    bone(g, 'head')
    for (const x of [10, 15, 20] as const) {
      box(g, x, 0, x + 2, 1, 'H')
      put(g, x + 1, 0, 'I')
    }
    eye(g, 12, 3)
    eye(g, 17, 3)
    line(g, 13, 8, 19, 8, 'k')
  },
  // Three heads on long necks over one body; each head shouts a sale.
  hydra(g) {
    ball(g, 18, 22, 11, 6, RED)
    for (const [hx, hy, bx] of [[6, 6, 14], [16, 3, 18], [26, 7, 22]] as const) {
      bone(g, 'head')
      line(g, bx, 18, hx, hy + 3, 'G', 3)
      ball(g, hx, hy, 4.2, 3.6, RED)
      eye(g, hx - 3, hy - 2, 2)
      line(g, hx - 4, hy + 2, hx - 1, hy + 2, 'k')
    }
    // A "%" tag hanging from the middle neck.
    bone(g, 'item')
    box(g, 9, 13, 13, 17, 'U')
    put(g, 10, 14, 'k')
    put(g, 12, 16, 'k')
    line(g, 12, 14, 10, 16, 'k')
    bone(g, 'body')
    for (const x of [10, 15, 21, 26] as const) put(g, x, 27, 'G')
  },
  // Far side of the lands (utils/battle.ts). A plump lark with a coffee cup that never empties.
  latte(g) {
    bone(g, 'tail')
    line(g, 25, 14, 30, 10, 'D', 3)
    bone(g, 'body')
    ball(g, 17, 17, 9, 7, BROWN)
    bone(g, 'head')
    ball(g, 11, 10, 6, 5.5, BROWN)
    bone(g, 'wing')
    line(g, 18, 15, 26, 18, 'D', 2)
    bone(g, 'head')
    line(g, 4, 10, 1, 11, 'T', 2)
    eye(g, 8, 8)
    bone(g, 'leg')
    box(g, 14, 24, 15, 27, 'S')
    bone(g, 'leg')
    box(g, 20, 24, 21, 27, 'S')
    bone(g, 'item')
    box(g, 2, 17, 8, 24, 'w')
    box(g, 2, 17, 8, 18, 'E')
    line(g, 9, 19, 10, 22, 'w')
    line(g, 4, 15, 4, 13, 'R')
    line(g, 6, 15, 7, 12, 'R')
  },
  // A gray pigeon, puffed up, with a sale tag in its beak.
  pigeon(g) {
    bone(g, 'tail')
    line(g, 24, 16, 30, 20, 'P', 3)
    bone(g, 'body')
    ball(g, 18, 17, 9, 7.5, FOG)
    bone(g, 'head')
    ball(g, 11, 10, 5.5, 5, FOG)
    line(g, 9, 14, 14, 15, 'N', 2)
    line(g, 10, 15, 15, 16, 'W', 1)
    bone(g, 'wing')
    line(g, 19, 13, 25, 17, 'P', 2)
    bone(g, 'head')
    eye(g, 8, 8)
    put(g, 9, 9, 'H')
    line(g, 5, 11, 3, 12, 'T', 2)
    box(g, 0, 13, 4, 17, 'H')
    put(g, 1, 14, 'w')
    bone(g, 'leg')
    box(g, 15, 24, 15, 27, 'H')
    bone(g, 'leg')
    box(g, 20, 24, 20, 27, 'H')
  },
  // A round owl with tufts, pointing at the bigger size.
  owl(g) {
    line(g, 9, 3, 7, 0, 'D', 2)
    line(g, 21, 3, 23, 0, 'D', 2)
    ball(g, 15, 15, 10, 11.5, BROWN)
    ball(g, 15, 19, 6, 6, GOLD)
    for (const [x, y] of [[13, 17], [17, 19], [14, 21]] as const) put(g, x, y, 'S')
    ball(g, 10, 9, 4, 4, GOLD)
    ball(g, 20, 9, 4, 4, GOLD)
    eye(g, 8, 7, 4)
    eye(g, 18, 7, 4)
    line(g, 14, 12, 15, 14, 'T', 2)
    bone(g, 'wing')
    line(g, 5, 17, 1, 13, 'E', 2)
    bone(g, 'item')
    box(g, 26, 14, 31, 24, 'w')
    box(g, 26, 14, 31, 16, 'H')
    bone(g, 'leg')
    box(g, 12, 26, 13, 27, 'S')
    bone(g, 'leg')
    box(g, 17, 26, 18, 27, 'S')
  },
  // A beetle whose shell is a stack of little receipts.
  beetle(g) {
    for (const [x, d] of [[12, -2], [17, 0], [22, 2]] as const) {
      bone(g, 'leg')
      line(g, x, 20, x + d, 27, 'J', 2)
    }
    bone(g, 'body')
    ball(g, 18, 15, 11, 8, GREEN)
    for (let y = 9; y < 20; y += 3) line(g, 12, y, 27, y + 1, 'L')
    line(g, 18, 7, 18, 22, 'J')
    bone(g, 'head')
    ball(g, 7, 15, 5, 4.5, GREEN)
    line(g, 4, 11, 1, 6, 'J')
    line(g, 7, 11, 6, 5, 'J')
    eye(g, 4, 13)
    bone(g, 'item')
    box(g, 26, 2, 30, 9, 'w')
    for (const y of [4, 6, 8]) line(g, 27, y, 29, y, 'Q')
  },
  // A long quick eel in a zig-zag, a card glinting in its mouth.
  eel(g) {
    for (let t = 0; t <= 26; t++) {
      const x = 4 + t
      const y = 15 + Math.round(Math.sin(t / 3.2) * 6)
      ball(g, x, y, 2.6, 2.6, TEAL)
    }
    for (let t = 2; t <= 26; t += 4) put(g, 4 + t, 15 + Math.round(Math.sin(t / 3.2) * 6) - 2, 'X')
    bone(g, 'head')
    ball(g, 5, 13, 4.5, 4, TEAL)
    eye(g, 3, 11)
    box(g, 0, 15, 4, 18, 'T')
    line(g, 0, 16, 4, 16, 'S')
    bone(g, 'tail')
    line(g, 29, 9, 31, 6, 'W', 2)
  },
  // A tall crane on one leg, counting its points.
  crane(g) {
    bone(g, 'leg')
    line(g, 18, 18, 18, 27, 'k')
    bone(g, 'leg')
    line(g, 18, 22, 22, 24, 'k')
    bone(g, 'body')
    ball(g, 19, 14, 8, 5.5, FOG)
    bone(g, 'tail')
    line(g, 22, 11, 30, 16, 'P', 3)
    bone(g, 'head')
    line(g, 12, 13, 9, 3, 'R', 2)
    ball(g, 9, 4, 3.5, 3, FOG)
    put(g, 9, 1, 'H')
    put(g, 10, 1, 'H')
    eye(g, 6, 3, 2)
    line(g, 5, 5, 0, 6, 'T', 2)
    bone(g, 'ground')
    ball(g, 4, 21, 3, 3, GOLD)
    put(g, 4, 20, 'U')
  },
  // A goat on a rock, peeking at what the neighbors have.
  goat(g) {
    bone(g, 'ground')
    box(g, 8, 23, 30, 27, 'P')
    box(g, 8, 23, 30, 23, 'Q')
    bone(g, 'body')
    ball(g, 20, 15, 9, 6, FOG)
    for (const x of [14, 18, 23, 26]) {
      bone(g, 'leg')
      box(g, x, 19, x + 1, 22, 'P')
    }
    bone(g, 'head')
    ball(g, 10, 10, 5, 5, FOG)
    line(g, 9, 5, 14, 1, 'E', 2)
    line(g, 12, 6, 17, 3, 'D', 2)
    line(g, 7, 14, 6, 18, 'R', 2)
    eye(g, 6, 8)
    bone(g, 'tail')
    line(g, 29, 12, 31, 10, 'R', 2)
  },
  // A violet wyvern with wide wings, clutching a pay envelope.
  wyvern(g) {
    bone(g, 'wing')
    line(g, 16, 10, 30, 0, 'M', 2)
    line(g, 30, 0, 29, 12, 'M', 2)
    for (let i = 0; i < 4; i++) line(g, 17 + i * 3, 10, 28, 1 + i * 3, 'O')
    bone(g, 'tail')
    line(g, 22, 19, 31, 24, 'N', 3)
    bone(g, 'body')
    ball(g, 17, 17, 8, 6.5, VIOLET)
    bone(g, 'head')
    line(g, 12, 13, 8, 8, 'N', 3)
    ball(g, 7, 7, 5, 4, VIOLET)
    line(g, 6, 3, 4, 0, 'T', 2)
    eye(g, 4, 5)
    line(g, 1, 9, 5, 9, 'k')
    bone(g, 'item')
    box(g, 6, 20, 13, 25, 'U')
    line(g, 6, 20, 9, 23, 'S')
    line(g, 13, 20, 10, 23, 'S')
    bone(g, 'leg')
    box(g, 15, 24, 16, 27, 'M')
    bone(g, 'leg')
    box(g, 20, 24, 21, 27, 'M')
  },
  // A round teal head over curling arms, one arm wrapped around a gold coin.
  minkraken(g) {
    for (let i = 0; i < 6; i++) {
      bone(g, 'leg')
      const x0 = 5 + i * 4.5
      for (let t = 0; t < 10; t++) put(g, Math.round(x0 + Math.sin(t / 2 + i) * 1.6), 17 + t, t > 7 ? 'X' : 'W')
      for (let t = 0; t < 10; t++) put(g, Math.round(x0 + 1 + Math.sin(t / 2 + i) * 1.6), 17 + t, 'V')
    }
    bone(g, 'body')
    ball(g, 16, 10, 11, 9, TEAL)
    for (const [x, y] of [[9, 5], [22, 4], [14, 2]] as const) put(g, x, y, 'X')
    eye(g, 9, 8, 4)
    eye(g, 17, 8, 4)
    line(g, 11, 15, 19, 15, 'k')
    bone(g, 'item')
    ball(g, 2, 23, 2.5, 2.5, GOLD)
    line(g, 4, 20, 2, 25, 'W', 2)
  },
}

/** Monsters that hover instead of standing: the whole drawing drifts up and down. */
const FLOATS = new Set(['fog', 'moth', 'wraith', 'cupid', 'kraken', 'gale', 'ghost', 'eel'])
const OUTLINE = '#04060A'

type Run = { x: number; y: number; n: number; c: string }
type Part = { key: string; kind: Kind | 'eye'; origin: [number, number]; side: number; index: number }
type Rigged = { parts: Map<string, Part>; outlines: { chain: string[]; runs: Run[] }[]; fills: { chain: string[]; runs: Run[] }[] }

const kindOf = (name: string): Kind | 'eye' => (name.startsWith('eye') ? 'eye' : (name.replace(/[\d,]+$/, '') as Kind))

/** Rows of same-coloured cells, as runs of rects. */
function runs(cells: Map<number, string>, color: (c: string) => string): Run[] {
  const out: Run[] = []
  const byRow = new Map<number, number[]>()
  for (const i of cells.keys()) {
    const y = Math.floor(i / W)
    const row = byRow.get(y) ?? []
    row.push(i - y * W + 1)
    byRow.set(y, row)
  }
  for (const [y, xs] of byRow) {
    xs.sort((a, b) => a - b)
    let run: Run | null = null
    for (const x1 of xs) {
      const x = x1 - 1
      const c = color(cells.get(y * W + x)!)
      if (run && run.x + run.n === x && run.c === c) run.n++
      else {
        if (run) out.push(run)
        run = { x, y, n: 1, c }
      }
    }
    if (run) out.push(run)
  }
  return out
}

/** Draw a monster with its parts recorded, then work out each part's joint and outline. */
function rigMonster(id: string, hidden?: boolean): Rigged {
  const g = blank(W, H)
  const r = { segs: [] as Seg[], chain: ['body'], count: {} }
  rec = r
  try {
    DRAW[id]?.(g)
  } finally {
    rec = null
  }
  const segs = r.segs
  const color = (c: string) => (hidden ? PAL.P : PAL[c] ?? c)
  // All the cells of each part (a part's chain, e.g. body > head0 > eye9,5).
  const union = new Map<string, { chain: string[]; cells: Set<number> }>()
  for (const seg of segs) {
    const key = seg.chain.join('>')
    const u = union.get(key) ?? { chain: seg.chain, cells: new Set<number>() }
    for (const i of seg.cells.keys()) u.cells.add(i)
    union.set(key, u)
  }
  const cellsOf = (name: string) => {
    const out: number[] = []
    for (const u of union.values()) if (u.chain[u.chain.length - 1] === name || (name === 'body' && u.chain.length === 1 && u.chain[0] === 'body')) out.push(...u.cells)
    return out
  }
  const body = cellsOf('body')
  const all = [...union.values()].flatMap((u) => [...u.cells])
  const centre = (list: number[]) => {
    let sx = 0, sy = 0
    for (const i of list) {
      sx += i % W
      sy += Math.floor(i / W)
    }
    return list.length ? [sx / list.length, sy / list.length] : [W / 2, H / 2]
  }
  const [bx, by] = centre(body.length ? body : all)
  const parts = new Map<string, Part>()
  const counts: Record<string, number> = {}
  for (const u of union.values())
    u.chain.forEach((name) => {
      if (parts.has(name)) return
      const kind = kindOf(name)
      const own = cellsOf(name)
      const pts = own.map((i) => [i % W, Math.floor(i / W)] as const)
      if (!pts.length) return
      const xs = pts.map((p) => p[0])
      const ys = pts.map((p) => p[1])
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
      let origin: [number, number]
      if (kind === 'body') origin = [(minX + maxX + 1) / 2, maxY + 1]
      else if (kind === 'leg') origin = [(minX + maxX + 1) / 2, minY]
      else if (kind === 'eye' || kind === 'puff' || kind === 'ground') origin = [(minX + maxX + 1) / 2, (minY + maxY + 1) / 2]
      else {
        // The joint: the part's pixel nearest the middle of the body.
        let best = pts[0], d = Infinity
        for (const p of pts) {
          const e = (p[0] - bx) ** 2 + (p[1] - by) ** 2
          if (e < d) [best, d] = [p, e]
        }
        origin = [best[0] + 0.5, best[1] + 0.5]
      }
      const index = (counts[kind] = (counts[kind] ?? -1) + 1)
      parts.set(name, { key: name, kind, origin, side: (minX + maxX) / 2 < bx ? -1 : 1, index })
    })
  // Each part's outline, drawn under every fill: at rest it is exactly the drawing's one outline.
  const outlines = [...union.values()].map((u) => {
    const ring = new Map<number, string>()
    for (const i of u.cells) {
      const x = i % W, y = Math.floor(i / W)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy
        if (X < -1 || Y < -1 || X > W || Y > H) continue
        const j = Y * W + X
        if (X >= 0 && Y >= 0 && X < W && Y < H && u.cells.has(j)) continue
        // Cells just outside the grid get an index off its edge; runs() maps them back by row.
        ring.set(X >= 0 && X < W && Y >= 0 && Y < H ? j : -1 - (((Y + 1) * (W + 2) + (X + 1)) | 0), OUTLINE)
      }
    }
    // Rebuild as plain x/y runs, since edge cells can't use the grid index.
    const rows = new Map<number, number[]>()
    for (const k of ring.keys()) {
      let x: number, y: number
      if (k >= 0) [x, y] = [k % W, Math.floor(k / W)]
      else {
        const e = -1 - k
        y = Math.floor(e / (W + 2)) - 1
        x = (e % (W + 2)) - 1
      }
      const r = rows.get(y) ?? []
      r.push(x)
      rows.set(y, r)
    }
    const rr: Run[] = []
    for (const [y, xs] of rows) {
      xs.sort((a, b) => a - b)
      let run: Run | null = null
      for (const x of xs) {
        if (run && run.x + run.n === x) run.n++
        else {
          if (run) rr.push(run)
          run = { x, y, n: 1, c: OUTLINE }
        }
      }
      if (run) rr.push(run)
    }
    return { chain: u.chain, runs: rr }
  })
  const fills = segs.map((seg) => ({ chain: seg.chain, runs: runs(seg.cells, color) }))
  return { parts, outlines, fills }
}

const cache = new Map<string, Rigged>()
function rigged(id: string, hidden?: boolean) {
  const key = `${id}|${hidden ? 1 : 0}`
  let r = cache.get(key)
  if (!r) cache.set(key, (r = rigMonster(id, hidden)))
  return r
}

/** A small stable number per monster, so a field of them doesn't breathe in step. */
const beatOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 997

function Nest({ chain, parts, children }: { chain: string[]; parts: Map<string, Part>; children: ReactNode }) {
  let out = children
  for (let d = chain.length - 1; d >= 0; d--) {
    const p = parts.get(chain[d])
    if (!p) continue
    out = (
      <g className={`rb rb-${p.kind}`} style={{ transformOrigin: `${p.origin[0]}px ${p.origin[1]}px`, ['--s' as string]: p.side, ['--i' as string]: p.index } as CSSProperties}>
        {out}
      </g>
    )
  }
  return <>{out}</>
}

export type MonsterAct = { pose: 'attack' | 'hurt'; key: string | number }

/**
 * A monster, drawn in parts that move: it breathes, blinks, sways its tail, flaps its wings and bobs
 * its head when still; steps its legs when `walking`; and winds up and strikes, or flinches, on `act`.
 * `still` keeps it as a plain picture (small list icons). Reduced motion keeps every monster still, and
 * a monster off screen pauses.
 */
export function MonsterSprite({ id, hidden, label, className, walking, act, still }: { id: string; /** Not met yet: only its shape. */ hidden?: boolean; label?: string; className?: string; walking?: boolean; act?: MonsterAct | null; still?: boolean }) {
  const r = useMemo(() => rigged(id, hidden), [id, hidden])
  const ref = useRef<SVGSVGElement>(null)
  const [off, setOff] = useState(false)
  const [acting, setActing] = useState<MonsterAct | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || still || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setOff(!e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [still])
  const actKey = act ? `${act.pose}:${act.key}` : ''
  useEffect(() => {
    if (!actKey) return
    const [pose] = actKey.split(':') as ['attack' | 'hurt']
    setActing({ pose, key: actKey })
    const t = window.setTimeout(() => setActing(null), pose === 'attack' ? 520 : 420)
    return () => window.clearTimeout(t)
  }, [actKey])
  const beat = beatOf(id)
  return (
    <svg
      ref={ref}
      key={acting ? `act-${acting.key}` : 'rest'}
      viewBox={`-1 -1 ${W + 2} ${H + 2}`}
      shapeRendering="crispEdges"
      className={cn('block overflow-visible', !still && 'rig', !still && FLOATS.has(id) && 'rig-float', walking && 'rig-walk', acting && `rig-${acting.pose}`, off && 'rig-off', className)}
      style={{ ['--beat' as string]: `${-beat * 2.4}s` } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g className="rb-all">
        {r.outlines.map((o, i) => (
          <Nest key={`o${i}`} chain={o.chain} parts={r.parts}>
            {o.runs.map((q, j) => (
              <rect key={j} x={q.x} y={q.y} width={q.n} height={1} fill={q.c} />
            ))}
          </Nest>
        ))}
        {r.fills.map((f, i) => (
          <Nest key={`f${i}`} chain={f.chain} parts={r.parts}>
            {f.runs.map((q, j) => (
              <rect key={j} x={q.x} y={q.y} width={q.n} height={1} fill={q.c} />
            ))}
          </Nest>
        ))}
      </g>
    </svg>
  )
}
