'use client'

// The other players' pets on the Map, each with its name and what it says.

import { memo } from 'react'
import { PixelPet } from '@/components/pet/pixel-pet'
import type { Other } from '@/hooks/use-live-world'
import { cn } from '@/lib/utils'
import { Follower } from '@/components/pet/sub-pet-art'
import { OnMount } from '@/components/pet/mount-art'
import { rideOf, rideStepMs } from '@/utils/mounts'

export function SayBubble({ text }: { text: string }) {
  return <span className="absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border-2 border-[#0B1020] bg-white px-1.5 py-0.5 text-xs font-semibold leading-tight text-[#0B1020]">{text}</span>
}

export const WorldPlayers = memo(function WorldPlayers({ others, tile, stepMs, turn }: { others: Other[]; tile: number; stepMs: number; turn: Record<Other['dir'], number> }) {
  return (
    <>
      {others.map((o) => (
        <div key={o.key} className="world-slide" style={{ position: 'absolute', zIndex: o.y * 2 + 3, width: tile, height: tile, transform: `translate(${o.x * tile}px, ${o.y * tile}px)`, transitionDuration: `${rideStepMs(stepMs, rideOf(o.wearing))}ms` }}>
          <div key={`${o.x},${o.y}`} className="world-hop absolute -left-2 bottom-0 h-20 w-16">
            <OnMount wear={o.wearing} left={o.dir === 'left'}>
              <PixelPet piece={o.look} wear={o.wearing} spin={false} facing={turn[o.dir]} className="h-full w-full" />
            </OnMount>
            <Follower wear={o.wearing} />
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
      ))}
    </>
  )
})
