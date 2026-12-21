'use client'

import { Link } from 'react-router-dom'
import { PeacockMascot } from '@/components/peacock-mascot'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { LOOK_NAME } from '@/utils/pet'
import type { HomeScene } from '@/utils/pet-scene'
import { cn } from '@/lib/utils'

/** Facing the add button (bottom centre) from the top right of Home. */
const LOOK_AT_ADD = -0.95

/**
 * Home's pet, standing on the balance card: the user's own pet with its stage and outfit, its tail
 * fan following Safe to spend, an envelope in its beak while a bill is due before payday, and turned
 * toward the add button in the evening when nothing is logged. Tapping it opens the Pet page. It also
 * drives the pet game (saves what was earned and shows the pop-ups), since Home is where the app opens.
 */
export function HomePet({ scene, className }: { scene: HomeScene; className?: string }) {
  const { state, loading, available } = usePetGame({ drive: true })
  if (!state) {
    if (loading || available) return <div aria-hidden="true" className={className} />
    return <PeacockMascot pose="advisor" className={className} label="Fico, your financial advisor" />
  }
  const name = state.name || 'Your pet'
  const wear = scene.envelope ? [...state.wearing, 'envelope'] : state.wearing
  return (
    <Link
      to="/pet"
      aria-label={`${name}, ${LOOK_NAME[state.look].toLowerCase()}, level ${state.level}. Open your pet.`}
      className={cn('block shrink-0 rounded-3xl transition-transform duration-[var(--dur-press)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', className)}
    >
      <PixelPet piece={state.look} wear={wear} fan={scene.fan ?? 'open'} facing={scene.nudge ? LOOK_AT_ADD : undefined} spin={false} className="h-full w-full" />
    </Link>
  )
}
