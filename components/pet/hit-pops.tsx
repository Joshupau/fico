'use client'

// Numbers and words that pop up over a fighter as a battle step plays: damage, heals, blocks and statuses.
// The battle rules put them on each step (Pop in utils/battle.ts); this only draws them. A big hit (a weak
// spot, a combo, a big hit, one kind beating another) gets the crit look: bigger, gold, with a burst.
// With reduced motion they still show, just without rising or bursting.

import { cn } from '@/lib/utils'
import type { Pop } from '@/utils/battle'

const TONE: Record<Pop['kind'], string> = {
  dmg: 'text-white text-3xl',
  big: 'text-[#FFD064] text-5xl',
  soft: 'text-[#C9D3E3] text-xl',
  heal: 'text-[#7CF29A] text-3xl',
  block: 'text-[#8FD3FF] text-xl',
  status: 'text-white text-lg',
}

/** True when a step lands a hit with the crit look, so the screen can shake and the crit sound play. */
export const hasBig = (pops: Pop[] | undefined, on?: (p: Pop) => boolean) => !!pops?.some((p) => p.kind === 'big' && (!on || on(p)))

/**
 * The pops for one fighter in one step. Give it a `key` that changes every step, so each pop plays once.
 * It sits over the fighter's box: put it in an element placed where the fighter stands.
 */
export function HitPops({ pops, className }: { pops: Pop[]; className?: string }) {
  if (!pops.length) return null
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 top-1/4 z-10 flex justify-center', className)}>
      {pops.map((p, i) => (
        <span
          key={i}
          className={cn('bt-pop absolute flex flex-col items-center whitespace-nowrap font-heading leading-none', p.kind === 'big' && 'bt-pop-big')}
          style={{ animationDelay: `${(p.at ?? 0) * 160}ms`, left: `calc(50% + ${p.at ? (p.at % 2 ? 18 : -18) : 0}px)`, top: `${(p.at ?? 0) * -6 - 4}px` }}
        >
          {p.tag && <span className={cn('bt-pop-ink mb-0.5 -rotate-6 text-base', p.kind === 'big' ? 'text-[#FF8A5B]' : 'text-white')}>{p.tag}</span>}
          <span className="relative">
            {p.kind === 'big' && <span className="bt-burst absolute left-1/2 top-1/2 -z-10 size-24 -translate-x-1/2 -translate-y-1/2" />}
            <span className={cn('bt-pop-ink relative', TONE[p.kind], p.kind === 'status' && 'border-2 border-(--ink) bg-(--plate) px-1.5 py-0.5 [text-shadow:none]')}>{p.text}</span>
          </span>
        </span>
      ))}
    </div>
  )
}
