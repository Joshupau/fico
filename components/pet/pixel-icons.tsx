'use client'

// One-colour pixel icons (drawn in currentColor) for the tab bar, nav and the Manage menu, so the frame of the app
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
  egg: ['............','....xxxx....','...x....x...','..x......x..','..x.x....x..','.x...x.x..x.','.x....x...x.','.x........x.','..x......x..','...xxxxxx...','............','............'],
  map: ['............','xxx..xxx.xxx','x..xx...x..x','x..x.x..x..x','x..x..x.x..x','x.xx....xx.x','x..x.xx.x..x','x..x..x.x..x','x..xx...x..x','xxx..xxx.xxx','............','............'],
  sack: ['...x.xx.x...','....xxxx....','....xxxx....','...x....x...','..x..xx..x..','.x..x..x..x.','.x...xx...x.','.x........x.','.x........x.','..xxxxxxxx..','............','............'],
  nest: ['............','....xx.xx...','...x..x..x..','...x..x..x..','x..xx.x.xx.x','xxxxxxxxxxxx','.x.xx.xx.xx.','.xx.xx.xx.x.','..xxxxxxxx..','............','............','............'],
  envelope: ['............','............','xxxxxxxxxxxx','xx........xx','x.xx....xx.x','x...xxxx...x','x....xx....x','x..........x','x..........x','xxxxxxxxxxxx','............','............'],
  calendar: ['..x......x..','xxxxxxxxxxxx','xxxxxxxxxxxx','x..........x','x.xx.xx.xx.x','x..........x','x.xx.xx.xx.x','x..........x','x.xx.xx....x','xxxxxxxxxxxx','............','............'],
  gift: ['...xx..xx...','..x..xx..x..','...xxxxxx...','xxxxxxxxxxxx','x....xx....x','xxxxxxxxxxxx','.x...xx...x.','.x...xx...x.','.x...xx...x.','.xxxxxxxxxx.','............','............'],
  bridge: ['............','.x........x.','.xx......xx.','.x.xx..xx.x.','.x...xx...x.','xxxxxxxxxxxx','xxxxxxxxxxxx','.x..x..x..x.','.x........x.','.x........x.','............','............'],
  plant: ['............','..xx....xx..','.xxxx..xxxx.','..xxx..xxx..','....xxxx....','.....xx.....','.....xx.....','..xxxxxxxx..','...x....x...','...xxxxxx...','............','............'],
  scroll: ['.xxxxxxxxx..','x.x......x..','xxx.xxxx.x..','..x......x..','..x.xxxx.x..','..x......x..','..x.xx...x..','..x......xxx','..x......x.x','..xxxxxxxxx.','............','............'],
  chart: ['............','x...........','x.......xx..','x.......xx..','x...xx..xx..','x...xx..xx..','x.x.xx..xx..','x.x.xx..xx..','x...........','xxxxxxxxxxxx','............','............'],
  orb: ['...xxxxxx...','..x......x..','.x..xx....x.','.x.x......x.','.x........x.','.x........x.','..x......x..','...xxxxxx...','..xxxxxxxx..','.xxxxxxxxxx.','............','............'],
  tag: ['............','xxxxxx......','x.....x.....','x.xx...x....','x.xx....x...','x........x..','.x.......x..','..x.....x...','...x...x....','....xxx.....','............','............'],
  wand: ['.......x..x.','..x.....xx..','.xxx...xxxx.','..x.....xx..','......xx..x.','.....xx.....','....xx......','...xx.......','..xx........','.xx.........','............','............'],
  gear: ['....xxxx....','.xx.x..x.xx.','.x.x....x.x.','..x......x..','xx...xx...xx','x...x..x...x','x...x..x...x','xx...xx...xx','..x......x..','.x.x....x.x.','.xx.x..x.xx.','....xxxx....'],
  moneyIn: ['.....xx.....','.....xx.....','.....xx.....','.....xx.....','.xx..xx..xx.','..xx.xx.xx..','...xxxxxx...','....xxxx....','x....xx....x','x..........x','xxxxxxxxxxxx','............'],
  moneyOut: ['.....xx.....','....xxxx....','...xxxxxx...','..xx.xx.xx..','.xx..xx..xx.','.....xx.....','.....xx.....','.....xx.....','x..........x','x..........x','xxxxxxxxxxxx','............'],
  swap: ['............','.......xx...','........xx..','xxxxxxxxxxx.','........xx..','.......xx...','...xx.......','..xx........','.xxxxxxxxxxx','..xx........','...xx.......','............'],
  card: ['............','............','xxxxxxxxxxxx','x..........x','xxxxxxxxxxxx','xxxxxxxxxxxx','x..........x','x.xxx..xx..x','x..........x','xxxxxxxxxxxx','............','............'],
  undo: ['............','...xx.......','..xx........','.xxxxxxxx...','..xx....xx..','...xx....xx.','..........x.','..........x.','.........xx.','...xxxxxxx..','............','............'],
  flame: ['......x.....','.....xx.....','.....xxx....','....xxxx....','..x.xxxxx...','..xxxx.xxx..','.xxxx..xxxx.','.xxx....xxx.','.xxx....xxx.','..xxx..xxx..','...xxxxxx...','............'],
  shield: ['.xxxxxxxxxx.','.x........x.','.x......x.x.','.x.....x..x.','.x.x..x...x.','.x..xx....x.','..x......x..','...x....x...','....x..x....','.....xx.....','............','............'],
  crown: ['............','x....xx....x','xx..xxxx..xx','xx..x..x..xx','xxx.x..x.xxx','xxxxx..xxxxx','xxxxxxxxxxxx','x..........x','xxxxxxxxxxxx','.xxxxxxxxxx.','............','............'],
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
