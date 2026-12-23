'use client'

// One-colour pixel icons (drawn in currentColor) for the tab bar and nav, so the frame of the app
// speaks the same pixel language as the pet. 12 x 12 grids; 'x' is a filled pixel.

import { useMemo } from 'react'
import { cn } from '@/lib/utils'

const ICONS = {
  home: [
    '.....xx.....',
    '....xxxx....',
    '...xx..xx...',
    '..xx....xx..',
    '.xx......xx.',
    'xxxxxxxxxxxx',
    '.x........x.',
    '.x..xxxx..x.',
    '.x..x..x..x.',
    '.x..x..x..x.',
    '.x..x..x..x.',
    '.xxxxxxxxxx.',
  ],
  // A coin pouch, tied at the top.
  pouch: [
    '...xxxxxx...',
    '....x..x....',
    '.....xx.....',
    '...xxxxxx...',
    '..x......x..',
    '.x...xx...x.',
    '.x..x.....x.',
    '.x...xx...x.',
    '.x.....x..x.',
    '.x..xxx...x.',
    '..x......x..',
    '...xxxxxx...',
  ],
  // An open log book.
  book: [
    'xxxxx..xxxxx',
    'x....xx....x',
    'x.xx.xx.xx.x',
    'x....xx....x',
    'x.xx.xx.xx.x',
    'x....xx....x',
    'x.xx.xx.xx.x',
    'x....xx....x',
    'x....xx....x',
    'xxxxxxxxxxxx',
    '.....xx.....',
    '............',
  ],
  // A signpost pointing two ways.
  signpost: [
    '.....xx.....',
    'xxxxxxxxxx..',
    'x.........x.',
    'x..........x',
    'xxxxxxxxxxx.',
    '.....xx.....',
    '..xxxxxxxxxx',
    '.x.........x',
    'x..........x',
    '.xxxxxxxxxxx',
    '.....xx.....',
    '....xxxx....',
  ],
  plus: [
    '............',
    '.....xx.....',
    '.....xx.....',
    '.....xx.....',
    '.....xx.....',
    '.xxxxxxxxxx.',
    '.xxxxxxxxxx.',
    '.....xx.....',
    '.....xx.....',
    '.....xx.....',
    '.....xx.....',
    '............',
  ],
} as const

export type PixelIconName = keyof typeof ICONS

export function PixelIcon({ name, className }: { name: PixelIconName; className?: string }) {
  const runs = useMemo(() => {
    const out: { x: number; y: number; n: number }[] = []
    ICONS[name].forEach((row, y) => {
      let start = -1
      for (let x = 0; x <= row.length; x++) {
        const on = row[x] === 'x'
        if (on && start < 0) start = x
        if (!on && start >= 0) {
          out.push({ x: start, y, n: x - start })
          start = -1
        }
      }
    })
    return out
  }, [name])
  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className={cn('block', className)} fill="currentColor">
      {runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.n} height={1} />
      ))}
    </svg>
  )
}
