'use client'

import { formatMoney } from '@/utils/formatter'
import { useSettingsStore } from '@/store/settings-store'
import { REVEAL_ONE_MS, useHiddenOnOpen, useTimedReveal } from '@/hooks/use-amount-reveal'
import { cn } from '@/lib/utils'

interface AmountProps {
  value: number
  /** Defaults to the app currency. */
  currency?: string
  /** Mask it whatever the setting says (a page-level "hide amounts" that is on). */
  hidden?: boolean
  className?: string
}

/**
 * One amount. When amounts start hidden, it shows dots and a tap reveals this amount alone for
 * REVEAL_ONE_MS; nothing else on the page opens with it.
 */
export function Amount({ value, currency, hidden, className }: AmountProps) {
  const appCurrency = useSettingsStore((s) => s.currency)
  const hiddenOnOpen = useHiddenOnOpen()
  const [revealed, toggle] = useTimedReveal(REVEAL_ONE_MS)
  const masked = hidden ?? hiddenOnOpen
  const text = formatMoney(value, currency || appCurrency, masked && !revealed)
  if (!masked) return <span className={className}>{text}</span>
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        toggle()
      }}
      aria-label={revealed ? 'Hide amount' : 'Show amount'}
      aria-pressed={revealed}
      className={cn('-mx-0.5 rounded px-0.5 tabular-nums underline decoration-dotted decoration-muted-foreground/50 underline-offset-4', className)}
    >
      {text}
    </button>
  )
}
