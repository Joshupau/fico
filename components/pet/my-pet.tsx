'use client'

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
 * nothing jumps; if the pet can't be had at all (pets table not on the server), the pixel peacock shows.
 */
export function MyPet({ className, label }: { className?: string; label?: string }) {
  const { state, loading } = usePetGame()
  if (state) {
    const name = state.name || 'Fico'
    return <PixelPet piece={state.look} wear={state.wearing} spin={false} label={label ?? describe(name, state.look, state.wearing)} className={className} />
  }
  if (loading) return <div aria-hidden="true" className={className} />
  // No pet (the pets table isn't there): the pixel peacock, never the flat one, on the gamified branch.
  return <PixelPet piece="peacock" spin={false} label={label ?? 'Fico, your financial advisor'} className={className} />
}

/** Round badge with the user's pet, for the chat button, chat header and chat messages. */
export function MyPetAvatar({ className = 'h-8 w-8', label = '' }: { className?: string; label?: string }) {
  const { state, loading } = usePetGame()
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn('inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#D9FBF8] to-[#9ADFF2]', className)}
    >
      {/* Empty while the pet loads; without a pet, the pixel peacock. */}
      {(state || !loading) && <PixelPet piece={state?.look ?? 'peacock'} wear={state?.wearing ?? []} spin={false} className="h-[88%] w-[88%]" />}
    </span>
  )
}
