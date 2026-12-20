import { PeacockMascot } from '@/components/peacock-mascot'

/**
 * The full-screen loading Fico: the hopping peacock (still for reduced motion, via the pk-* rules
 * in globals.css) over three pulsing dots. Used by the startup screen and the session check, so
 * the two read as one continuous load.
 */
export function FicoLoading() {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <PeacockMascot pose="happy" className="h-32 w-32" label="" />
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.2s]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.4s]" />
      </div>
    </div>
  )
}
