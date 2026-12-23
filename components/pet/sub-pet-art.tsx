'use client'

// Sub pets on screen: a small copy of the monster or boss it came from, turned to face the same way as
// the main pet. A Shiny one is drawn in other colors with a sparkle. Rules in utils/sub-pets.ts.

import { MonsterSprite } from '@/components/pet/monster-sprites'
import { cn } from '@/lib/utils'
import { SUB_RARITY, buddyOf, type Found } from '@/utils/sub-pets'

/** Shiny colors: the same art, turned around the color wheel. */
const SHINY_FILTER = 'hue-rotate(150deg) saturate(1.35) brightness(1.08)'

export function SubPetSprite({ found, hidden, flip = true, label, className }: { found: Found; /** Not found yet: a dark shape. */ hidden?: boolean; /** Face right, like the pet. */ flip?: boolean; label?: string; className?: string }) {
  return (
    <span className={cn('relative inline-block', className)}>
      <span className="block h-full w-full" style={{ transform: flip ? 'scaleX(-1)' : undefined, filter: found.shiny && !hidden ? SHINY_FILTER : undefined }}>
        <MonsterSprite id={found.pet.from} hidden={hidden} label={label} className="h-full w-full" />
      </span>
      {found.shiny && !hidden && <Sparkle className="absolute -right-0.5 -top-0.5 size-[30%]" />}
    </span>
  )
}

export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true" className={cn('game-bob', className)}>
      <path d="M3 0h1v2h2v1h1v1h-1v1h-2v2h-1v-2h-2v-1h-1v-1h1v-1h2z" fill="#0B1020" />
      <path d="M3 1h1v2h2v1h-2v2h-1v-2h-2v-1h2z" fill="#FFE08A" />
    </svg>
  )
}

/** The rarity as a small pixel tag. */
export function RarityTag({ found, className }: { found: Found; className?: string }) {
  const r = SUB_RARITY[found.pet.rarity]
  return (
    <span className={cn('inline-block border-2 px-1 text-[10px] font-bold uppercase leading-tight tracking-wide text-white', className)} style={{ backgroundColor: r.fill, borderColor: r.ink }}>
      {found.shiny ? `Shiny ${r.name}` : r.name}
    </span>
  )
}

/**
 * The follower, drawn at the pet's feet. Place it inside the same box as the pet (it is absolutely
 * positioned). Draws nothing when the pet has no follower in `wear`.
 */
export function Follower({ wear, side = 'left', className }: { wear: string[]; side?: 'left' | 'right'; className?: string }) {
  const b = buddyOf(wear)
  if (!b) return null
  return <SubPetSprite found={b} flip={side === 'left'} className={cn('pointer-events-none absolute bottom-0', side === 'left' ? '-left-[30%]' : '-right-[30%]', 'h-[42%] w-[48%]', className)} />
}
