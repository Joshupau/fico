'use client'

import { PeacockAvatar, PeacockMascot } from '@/components/peacock-mascot'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { LOOK_NAME } from '@/utils/pet'
import { cn } from '@/lib/utils'

/** "Mango, a chick wearing a scarf" for screen readers. */
function describe(name: string, look: keyof typeof LOOK_NAME, wearing: string[]) {
  return `${name}, a ${LOOK_NAME[look].toLowerCase()}${wearing.length ? ' dressed up' : ''}`
}

/**
 * The user's own pet, standing in for the old flat peacock (Home's "Fico is thinking", the chat).
 * It shows the pet's stage and outfit. While the pet loads, the box stays empty at its size so
 * nothing jumps; if the pet can't be had at all (pets table not on the server), the old peacock shows.
 */
export function MyPet({ className, label }: { className?: string; label?: string }) {
  const { state, loading, available } = usePetGame()
  if (state) {
    const name = state.name || 'Fico'
    return <PixelPet piece={state.look} wear={state.wearing} spin={false} label={label ?? describe(name, state.look, state.wearing)} className={className} />
  }
  if (loading || available) return <div aria-hidden="true" className={className} />
  return <PeacockMascot pose="advisor" className={className} label={label ?? 'Fico, your financial advisor'} />
}

/** Round badge with the user's pet, for the chat button, chat header and chat messages. */
export function MyPetAvatar({ className = 'h-8 w-8', label = '' }: { className?: string; label?: string }) {
  const { state, loading, available } = usePetGame()
  if (!state && !loading && !available) return <PeacockAvatar className={className} label={label} />
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn('inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#D9FBF8] to-[#9ADFF2]', className)}
    >
      {state && <PixelPet piece={state.look} wear={state.wearing} spin={false} className="h-[88%] w-[88%]" />}
    </span>
  )
}
