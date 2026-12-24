'use client'

// The other players' pets on the Map, each with its name and what it says.

import { memo } from 'react'
import { PixelPet } from '@/components/pet/pixel-pet'
import type { Other } from '@/hooks/use-live-world'
import { cn } from '@/lib/utils'
import { TrailFollower, useTrail } from '@/components/pet/sub-pet-art'
import { canStand, type Spot } from '@/utils/world'
import { isRiding } from '@/components/pet/mount-art'
import { rideOf, rideStepMs } from '@/utils/mounts'
import { StepDust, useStepTiming } from '@/components/pet/walker'

export function SayBubble({ text }: { text: string }) {
  return <span className="absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border-2 border-[#0B1020] bg-white px-1.5 py-0.5 text-xs font-semibold leading-tight text-[#0B1020]">{text}</span>
}

export const WorldPlayers = memo(function WorldPlayers({ others, land, tile, stepMs, turn }: { others: Other[]; land: Spot['land']; tile: number; stepMs: number; turn: Record<Other['dir'], number> }) {
  return (
    <>
      {others.map((o) => (
        <OtherFollower key={`f-${o.key}`} o={o} land={land} tile={tile} stepMs={rideStepMs(stepMs, rideOf(o.wearing))} />
      ))}
      {others.map((o) => (
        <OtherPet key={o.key} o={o} tile={tile} stepMs={rideStepMs(stepMs, rideOf(o.wearing))} turn={turn} />
      ))}
    </>
  )
})

/** Another player's pet: it slides and steps like yours, with its name under it. */
function OtherPet({ o, tile, stepMs, turn }: { o: Other; tile: number; stepMs: number; turn: Record<Other['dir'], number> }) {
  const timing = useStepTiming(o.x, o.y, stepMs)
  return (
    <>
      <StepDust x={o.x} y={o.y} tile={tile} dir={o.dir} big={isRiding(o.wearing)} />
        <div className="world-slide" style={{ position: 'absolute', zIndex: o.y * 2 + 3, width: tile, height: tile, transform: `translate(${o.x * tile}px, ${o.y * tile}px)`, ...timing }}>
          <div className={cn('absolute bottom-0', isRiding(o.wearing) ? '-left-12 h-36 w-36' : '-left-2 h-20 w-16')}>
            <PixelPet ride piece={o.look} wear={o.wearing} spin={false} facing={turn[o.dir]} step={`${o.x},${o.y}`} stepMs={stepMs} className="h-full w-full" />
          </div>
          <span className={cn('absolute left-1/2 top-full z-10 max-w-28 -translate-x-1/2 truncate whitespace-nowrap px-1 text-[11px] font-semibold leading-4 text-white', o.friend ? 'bg-[#0B4F9E]' : 'bg-[#0B1020]/80')}>
            {o.friend && <span aria-hidden="true">♥{'\uFE0E'} </span>}
            {o.name || 'Fico'} <span className="font-normal">Lv{o.level}</span>
          </span>
          {o.says && (
            <span className="absolute bottom-16 left-1/2">
              <SayBubble text={o.says} />
            </span>
          )}
        </div>
    </>
  )
}

/** Another player's sub pet, one step behind them, worked out from where they walk. */
function OtherFollower({ o, land, tile, stepMs }: { o: Other; land: Spot['land']; tile: number; stepMs: number }) {
  const trail = useTrail(o, (x, y) => canStand(land, x, y), land)
  return <TrailFollower wear={o.wearing} trail={trail} tile={tile} stepMs={stepMs} />
}
