import { fillStyle } from '@/lib/motion'
import { hpTone } from '@/utils/pet-scene'
import { cn } from '@/lib/utils'

const FILL = { high: 'var(--hp-high)', mid: 'var(--hp-mid)', low: 'var(--hp-low)' } as const

/**
 * A bar that drains, like HP: green over half, yellow over a fifth, red below. `kind="exp"` is the
 * blue one that fills. Decorative: always write the exact amounts beside it.
 */
export function HpBar({ pct, kind = 'hp', tag, className }: { pct: number; kind?: 'hp' | 'exp'; tag?: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex h-3 items-stretch border-2 border-(--ink) bg-(--ink)', className)}>
      <span className="flex shrink-0 items-center pl-0.5 pr-1 text-[8px] font-bold leading-none tracking-wide text-[#FFD064]">{tag ?? (kind === 'hp' ? 'HP' : 'EXP')}</span>
      <span className="relative block min-w-0 flex-1 overflow-hidden bg-secondary">
        {kind === 'hp' && <span className="fill-bar hp-ghost block" style={fillStyle(pct)} />}
        <span className="fill-bar relative block h-full" style={fillStyle(pct, { backgroundColor: kind === 'exp' ? 'var(--exp)' : FILL[hpTone(pct)] })} />
      </span>
    </div>
  )
}
