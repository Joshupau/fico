'use client'

import type { ReactNode } from 'react'
import { REVEAL_ONE_MS, useTimedReveal } from '@/hooks/use-amount-reveal'
import { cn } from '@/lib/utils'

/**
 * One card's own reveal. `hidden` is what the card should mask: the page's setting, unless this
 * card was tapped open in the last REVEAL_ONE_MS. Nothing outside the card is revealed.
 */
export function useCardReveal(pageHidden: boolean) {
  const [revealed, toggle] = useTimedReveal(REVEAL_ONE_MS)
  return { hidden: pageHidden && !revealed, tappable: pageHidden, revealed, toggle }
}

interface TapRevealProps {
  reveal: ReturnType<typeof useCardReveal>
  /** What is being shown, for screen readers: "BDO amounts". */
  label: string
  className?: string
  children: ReactNode
}

/** Wraps a card's main amount. When the page hides amounts, tapping it shows this card's for a few seconds. */
export function TapReveal({ reveal, label, className, children }: TapRevealProps) {
  if (!reveal.tappable) return <div className={className}>{children}</div>
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        reveal.toggle()
      }}
      aria-label={reveal.revealed ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={reveal.revealed}
      className={cn('-mx-1 block max-w-full rounded-lg px-1 text-left', className)}
    >
      {children}
    </button>
  )
}
