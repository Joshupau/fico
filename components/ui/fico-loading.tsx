'use client'

import { PixelPet } from '@/components/pet/pixel-pet'
import { useChristmas } from '@/components/festive-layer'

/**
 * The full-screen loading Fico: the hopping peacock (still for reduced motion, via the pk-* rules
 * in globals.css) over three pulsing dots. Used by the startup screen and the session check, so
 * the two read as one continuous load.
 */
export function FicoLoading() {
  // In the Christmas look the loading Fico wears its Santa hat.
  const christmas = useChristmas()
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      {/* The pixel peacock turning slowly (still under reduced motion). No account data is needed yet here. */}
      <PixelPet piece="peacock" wear={christmas ? ['santa'] : []} className="h-32 w-32" />
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.2s]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.4s]" />
      </div>
    </div>
  )
}
