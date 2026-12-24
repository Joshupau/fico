'use client'

// Sub pets on screen: a small copy of the monster or boss it came from, turned to face the same way as
// the main pet, walking one step behind it on the Map and in rooms. A Shiny one is drawn in other colors with a sparkle. Rules in utils/sub-pets.ts.

import { useRef } from 'react'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { cn } from '@/lib/utils'
import { SUB_RARITY, buddyOf, type Found } from '@/utils/sub-pets'
import { follow, type At, type Trail } from '@/utils/trail'
import { useStepTiming, useWalking } from '@/components/pet/walker'

/** Shiny colors: the same art, turned around the color wheel. */
const SHINY_FILTER = 'hue-rotate(150deg) saturate(1.35) brightness(1.08)'

export function SubPetSprite({ found, hidden, flip = true, walking, label, className }: { found: Found; /** Not found yet: a dark shape. */ hidden?: boolean; /** Face right, like the pet. */ flip?: boolean; /** Mid-step on the trail: its legs take turns. */ walking?: boolean; label?: string; className?: string }) {
  return (
    <span className={cn('relative inline-block', className)}>
      <span className="block h-full w-full" style={{ transform: flip ? 'scaleX(-1)' : undefined, filter: found.shiny && !hidden ? SHINY_FILTER : undefined }}>
        <MonsterSprite id={found.pet.from} hidden={hidden} walking={walking} label={label} className="h-full w-full" />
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
 * Keeps the follower one step behind the pet (utils/trail.ts). `reset` changes when the pet moves to
 * another place (a new land or room), which puts the follower straight behind it again.
 */
export function useTrail(at: At, canStand: (x: number, y: number) => boolean, reset: string = ''): Trail {
  const last = useRef<{ key: string; reset: string; at: At; trail: Trail } | null>(null)
  const key = `${at.x},${at.y},${at.dir}`
  const prev = last.current
  if (!prev || prev.key !== key || prev.reset !== reset) {
    const same = prev && prev.reset === reset
    last.current = { key, reset, at, trail: follow(same ? prev.trail : null, same ? prev.at : null, at, canStand) }
  }
  return last.current!.trail
}

/**
 * The follower on its own tile, walking the pet's trail. Place it in the same layer as the pet: it is
 * absolutely positioned by tile, with the same depth rule (lower rows in front). Draws nothing when the
 * pet has no follower in `wear`.
 */
export function TrailFollower({ wear, trail, tile, stepMs }: { wear: string[]; trail: Trail; tile: number; stepMs: number }) {
  const b = buddyOf(wear)
  const walking = useWalking(`${trail.x},${trail.y}`, stepMs)
  const timing = useStepTiming(trail.x, trail.y, stepMs)
  if (!b) return null
  return (
    <div className="world-slide pointer-events-none absolute" style={{ zIndex: trail.y * 2 + 3, width: tile, height: tile, transform: `translate(${trail.x * tile}px, ${trail.y * tile}px)`, ...timing }}>
      <span className="absolute bottom-0 left-[5%] block h-[80%] w-[90%]">
        <SubPetSprite found={b} flip={trail.face === 'right'} walking={walking} className="h-full w-full" />
      </span>
    </div>
  )
}

/**
 * The follower standing at the pet's feet, for scenes where nobody walks (battles). Place it inside the
 * same box as the pet. Draws nothing when the pet has no follower in `wear`.
 */
export function Follower({ wear, className }: { wear: string[]; className?: string }) {
  const b = buddyOf(wear)
  if (!b) return null
  return <SubPetSprite found={b} flip className={cn('pointer-events-none absolute bottom-0 -left-[30%] h-[42%] w-[48%]', className)} />
}
