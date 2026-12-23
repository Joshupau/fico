'use client'

// Safe to spend as a road: the pet stands at today, the chest is payday, and the bills due before it wait on the way.
// Every date and amount shown here is also written in the card.

import { PixelPet } from '@/components/pet/pixel-pet'
import { EnvelopeSprite, FlagSprite } from '@/components/pet/pixel-sprites'
import { usePetGame } from '@/hooks/use-pet-game'
import { roadTo, skyFor } from '@/utils/pet-scene'
import type { SafeToSpend } from '@/utils/safe-to-spend'
import { format } from 'date-fns'

const LOOK = {
  day: { sky: ['#9ADFF2', '#CDF0F5'], hill: '#8FD6A8', grass: '#79CB8C', blade: '#5DB574', road: '#F1DFB4', edge: '#C9A968' },
  dusk: { sky: ['#F2A27A', '#FBDDAA'], hill: '#B48A74', grass: '#7FA667', blade: '#668C52', road: '#EBCB97', edge: '#A9814B' },
  night: { sky: ['#14224A', '#274274'], hill: '#1F4A58', grass: '#1F5B4E', blade: '#17483E', road: '#A99C80', edge: '#6E634B' },
} as const
/** Where today and payday stand, in % of the width. */
const FROM = 15
const TO = 86

export function PaydayRoad({ safe, payday }: { safe: SafeToSpend; payday: boolean }) {
  const { state } = usePetGame()
  const now = new Date()
  const c = LOOK[skyFor(now.getHours())]
  const { days, stops } = roadTo(safe, format(now, 'yyyy-MM-dd'))
  // Bills and day marks run between the pet and the chest, so a bill due today isn't hidden behind the pet.
  const x = (at: number) => FROM + (TO - FROM) * (0.17 + at * 0.66)
  const bills = safe.billsDue.length
  return (
    <div
      role="img"
      aria-label={`${days} day${days === 1 ? '' : 's'} to ${payday ? 'payday' : 'month end'}, with ${bills || 'no'} bill${bills === 1 ? '' : 's'} on the way.`}
      className="relative h-32 overflow-hidden border-2 border-(--ink)"
      style={{ backgroundColor: c.grass }}
    >
      <svg viewBox="0 0 200 64" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <rect x="-300" width="800" height="16" fill={c.sky[0]} />
        <rect x="-300" y="16" width="800" height="14" fill={c.sky[1]} />
        {Array.from({ length: 80 }, (_, i) => {
          const h = [3, 5, 7, 8, 7, 4, 2, 4][i % 8]
          return <rect key={i} x={-300 + i * 10} y={30 - h} width="10" height={h + 1} fill={c.hill} />
        })}
        {Array.from({ length: 90 }, (_, i) => <rect key={i} x={((i * 53) % 800) - 300} y={32 + ((i * 7) % 30)} width={i % 3 ? 2 : 4} height="1" fill={c.blade} />)}
      </svg>
      {/* The road, with a mark for each day. */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-4 h-6 border-y-[3px]" style={{ backgroundColor: c.road, borderColor: c.edge }}>
        {days <= 31 && Array.from({ length: days + 1 }, (_, i) => (
          <span key={i} className="absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x(i / days)}%`, backgroundColor: c.edge }} />
        ))}
      </div>
      {stops.map((s, i) => (
        <span key={i} aria-hidden="true" className="absolute bottom-7 -translate-x-1/2" style={{ left: `${x(s.at)}%` }}>
          {s.kind === 'bill' ? <EnvelopeSprite state={s.late ? 'late' : 'soon'} className="h-8 w-auto" /> : <FlagSprite state="now" className="h-10 w-auto" />}
          {s.count > 1 && <span className="absolute -right-3 -top-2 border-2 border-[#1B2A41] bg-white px-1 text-xs leading-none text-[#1B2A41]">{s.count}</span>}
        </span>
      ))}
      <span aria-hidden="true" className="absolute bottom-2 h-20 w-18 -translate-x-1/2" style={{ left: `${FROM}%` }}>
        {state && <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={-0.95} className="h-full w-full" />}
      </span>
      <span aria-hidden="true" className="absolute bottom-4 -translate-x-1/2" style={{ left: `${TO}%` }}>
        {payday ? <PixelPet piece="chest" spin={false} className="h-14 w-16" /> : <FlagSprite state="now" className="h-14 w-auto" />}
      </span>
    </div>
  )
}
