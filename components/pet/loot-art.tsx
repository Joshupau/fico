'use client'

// Loot in the Bag: each keepsake is a 12 x 12 pixel picture in two tones (x fill, o shine) with a dark
// outline, colored by how rare it is. Colors show as a swatch of the pet color. Rules in utils/loot.ts.

import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { PET_COLORS } from '@/utils/pet'
import type { Loot, Rarity } from '@/utils/loot'

const ART: Record<string, string[]> = {
  tag: ['............', '.......xx...', '......x..x..', '.....xxxxx..', '....xoxxxx..', '...xoxxxxx..', '..xoxxxxx...', '.xxxxxxxx...', '.xxxxxxx....', '..xxxxx.....', '...xxx......', '............'],
  receipt: ['..xxxxxxxx..', '..xoooooox..', '..xoxxxxox..', '..xoooooox..', '..xoxxxxox..', '..xoooooox..', '..xoxxooox..', '..xoooooox..', '..xoxxxxox..', '..xoooooox..', '..xoxoxoxo..', '............'],
  wheel: ['....xxxx....', '..xxooooxx..', '.xoo.xx.oox.', '.xo..xx..ox.', 'xo...xx...ox', 'xoxxxxxxxxox', 'xoxxxxxxxxox', 'xo...xx...ox', '.xo..xx..ox.', '.xoo.xx.oox.', '..xxooooxx..', '....xxxx....'],
  shell: ['............', '....xxxx....', '..xxooooxx..', '.xoxxxxxxox.', '.xox.oo.xox.', 'xoxox..xoxox', 'xoxo.xx.xoxo', 'xoxxooooxxox', '.xoxxxxxxox.', '..xxooooxx..', '....xxxx....', '............'],
  wing: ['x...........', 'xx..........', 'xox.........', 'xoox........', 'xooxx.......', 'xoooxx......', '.xoooxxx....', '.xooooooxx..', '..xoooooooxx', '...xxooooxx.', '.....xxxx...', '............'],
  horn: ['............', '..........xx', '........xxox', '......xxooox', '....xxoooox.', 'xxxxooooox..', 'xooooooox...', 'xooooooox...', 'xxxxooooox..', '....xxoooox.', '......xxooox', '........xxxx'],
  lens: ['....xxxx....', '..xxooooxx..', '.xoo....oox.', '.xo......ox.', 'xo..o.....ox', 'xo.o......ox', 'xo........ox', '.xo......ox.', '.xoo....ooxx', '..xxooooxxxx', '....xxxx.xxx', '.........xxx'],
  scale: ['.....xx.....', '....xoox....', '...xoooox...', '..xoxxxxox..', '..xox..xox..', '.xox.oo.xox.', '.xox.oo.xox.', '.xox....xox.', '..xox..xox..', '...xoxxox...', '....xoox....', '.....xx.....'],
  stone: ['............', '...xxxxxx...', '..xooooooxx.', '.xoxxxxxxoox', '.xox....xxox', 'xoox.xx.x.ox', 'xox..xx..xox', 'xox......xox', 'xoxxxxxxxxox', '.xooooooooox', '..xxxxxxxxx.', '............'],
  box: ['............', '.xx......xx.', '.xox....xox.', '..xox..xox..', 'xxxxxxxxxxxx', 'xooooxxoooox', 'xooooxxoooox', 'xooooxxoooox', 'xooooxxoooox', 'xooooxxoooox', 'xxxxxxxxxxxx', '............'],
  fang: ['............', 'xxxxxxxxxxxx', 'xooooooooox.', '.xoooooooox.', '.xooooooox..', '..xoooooox..', '..xooooox...', '...xoooox...', '...xooox....', '....xoox....', '....xox.....', '.....x......'],
  tablet: ['...xxxxxx...', '..xooooooxx.', '.xoxxxxxxox.', '.xo......ox.', '.xo.xxxx.ox.', '.xo......ox.', '.xo.xxxx.ox.', '.xo......ox.', '.xo.xxx..ox.', '.xo......ox.', '.xxxxxxxxxx.', '............'],
  gear: ['.....xx.....', '..x.xoox.x..', '.xoxooooxox.', '..xoxxxxox..', '.xox....xox.', 'xoox.xx.xoox', 'xoox.xx.xoox', '.xox....xox.', '..xoxxxxox..', '.xoxooooxox.', '..x.xoox.x..', '.....xx.....'],
  'hydra-tooth': ['............', '.xxxxxxxxxx.', '.xooooooooox', '..xooooooox.', '..xoooooox..', '...xooooox..', '...xoooox...', '....xooox...', '....xoox....', '.....xox....', '.....xx.....', '............'],
  ink: ['.....xx.....', '....xoox....', '....xoox....', '...xoooox...', '..xoooooox..', '.xoooooooox.', '.xooxxxooox.', 'xooox..xooox', 'xoox....xoox', '.xoox..xoox.', '..xxooooxx..', '....xxxx....'],
  cup: ['............', '.xxxxxxxxxx.', '.xoooooooox.', '..xxxxxxxx..', '..xoooooox..', '..xoxxxxox..', '..xoxooxox..', '..xoxxxxox..', '...xoooox...', '...xoooox...', '...xxxxxx...', '............'],
  flyer: ['............', '.xxxxxxxxx..', '.xoooooooxx.', '.xoxxxxxoxox', '.xoooooooxxx', '.xoxxoxxooox', '.xoooooooox.', '.xoxxxxxoox.', '.xoooooooox.', '.xoxxoxxoox.', '.xxxxxxxxxx.', '............'],
  stub: ['............', '..xxxxxx....', '..xoooox....', '..xoxxox....', '..xoooox....', '..xoxxox....', '..xoooox....', '..xoxoxo....', '...x.x.x....', '............', '............', '............'],
  card: ['............', '............', 'xxxxxxx.....', 'xoooooox.x..', 'xxxxxxxxxox.', 'xoooooox.xox', 'xoxxoooxxoox', 'xoooooooxoox', 'xxxxxxxx.xox', '.........xx.', '............', '............'],
  points: ['....xxxx....', '..xxooooxx..', '.xooxxxxoox.', '.xoxoooxxox.', 'xoxoxxoxxoox', 'xoxoxxoxooox', 'xoxooooxooox', 'xoxoxxxxooox', '.xoxoooooox.', '.xooxxxxoox.', '..xxooooxx..', '....xxxx....'],
  goatbell: ['.....xx.....', '....xoox....', '....xxxx....', '...xoooox...', '..xoooooox..', '..xoooooox..', '..xoooooox..', '.xoooooooox.', 'xxxxxxxxxxxx', 'xooooooooxx.', '.xxxxoxxxx..', '.....xx.....'],
  envelope: ['............', '............', 'xxxxxxxxxxxx', 'xxoooooooxxx', 'xoxoooooxoox', 'xooxoooxooox', 'xoooxxxoooox', 'xoooooooooox', 'xoooooooooox', 'xxxxxxxxxxxx', '............', '............'],
  crest: ['.xxxxxxxxxx.', 'xooooooooox.', 'xoxxxxxxxxox', 'xox.x..x.xox', 'xox.xxxx.xox', 'xox..xx..xox', '.xox....xox.', '.xoox..xoox.', '..xoxxxxox..', '...xooooox..', '....xoox....', '.....xx.....'],
}

/** Fill and shine for each rarity. */
export const RARITY: Record<Rarity, { name: string; fill: string; shine: string }> = {
  common: { name: 'Common', fill: '#8A6A3C', shine: '#E8C98E' },
  rare: { name: 'Rare', fill: '#1F6FA8', shine: '#8FD0FA' },
  boss: { name: 'Boss', fill: '#7F4BD8', shine: '#D5C2FF' },
  raid: { name: 'Raid', fill: '#C98A1E', shine: '#FFE08A' },
  world: { name: 'World', fill: '#B3261E', shine: '#FFB0A8' },
}

export function LootArt({ loot, hidden, className }: { loot: Loot; /** Not found yet: a dark shape. */ hidden?: boolean; className?: string }) {
  const grid = ART[loot.id.startsWith('crest-') ? 'crest' : loot.id === 'feather' ? 'wing' : loot.id]
  const rects = useMemo(() => {
    if (!grid) return []
    const out: { x: number; y: number; c: 'x' | 'o' }[] = []
    grid.forEach((row, y) => [...row].forEach((ch, x) => (ch === 'x' || ch === 'o') && out.push({ x, y, c: ch })))
    return out
  }, [grid])
  if (loot.kind === 'color') {
    const c = PET_COLORS.find((p) => p.id === loot.id)
    return (
      <span aria-hidden="true" className={cn('grid grid-cols-[2fr_1fr] border-2 border-(--ink)', hidden && 'grayscale opacity-40', className)}>
        <span style={{ backgroundColor: c?.body }} />
        <span style={{ backgroundColor: c?.accent }} />
      </span>
    )
  }
  const { fill, shine } = RARITY[loot.rarity]
  return (
    <svg viewBox="-1 -1 14 14" shapeRendering="crispEdges" aria-hidden="true" className={cn('block', className)}>
      {/* Outline: each pixel drawn one step out in four directions, in ink, under the picture. */}
      {rects.map((r, i) => (
        <g key={`o${i}`} fill="#0B1020">
          <rect x={r.x - 0.5} y={r.y} width={2} height={1} />
          <rect x={r.x} y={r.y - 0.5} width={1} height={2} />
        </g>
      ))}
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={1} height={1} fill={hidden ? '#56657E' : r.c === 'o' ? shine : fill} />
      ))}
    </svg>
  )
}
