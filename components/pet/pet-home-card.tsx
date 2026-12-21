'use client'

import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { PixelPet } from '@/components/pet/pixel-pet'
import { StreakChip } from '@/components/pet/pet-parts'
import { usePetGame } from '@/hooks/use-pet-game'
import { fillStyle } from '@/lib/motion'

/**
 * Home: the pet at a glance (picture, name, level bar, streak). Tapping it opens the Pet page. This
 * is also where new achievements, trophies and level-ups pop up, since Home is where the app opens.
 */
export function PetHomeCard() {
  const { state, loading } = usePetGame({ drive: true })
  if (loading || !state) return null
  const name = state.name || 'Your pet'
  const sub = state.isMax ? `Level ${state.level} · max level` : `Level ${state.level} · ${state.levelSpan - state.intoLevel} XP to level ${state.level + 1}`
  return (
    <Link
      to="/pet"
      aria-label={`${name}, level ${state.level}, ${state.streak}-day streak. Open your pet.`}
      className="group flex items-center gap-3 rounded-3xl border border-border bg-card p-4 shadow-ios transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
    >
      <PixelPet piece={state.look} wear={state.wearing} spin={false} className="size-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-heading text-base font-semibold text-foreground">{name}</span>
          <StreakChip streak={state.streak} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{state.name ? sub : 'Tap to name your pet and dress it up'}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          <div className="fill-bar h-full rounded-full bg-gold" style={fillStyle(state.pct)} />
        </div>
      </div>
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
