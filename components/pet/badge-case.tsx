'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { HpBar } from '@/components/pet/hp-bar'
import { PixelPet } from '@/components/pet/pixel-pet'
import { CLOTHES, TROPHIES, type PetFacts, type PetState, type TrophyId } from '@/utils/pet'
import { cn } from '@/lib/utils'

/** How far along a locked trophy is, for the two that count up. A share only: no amounts here. */
const progress = (id: TrophyId, facts: PetFacts): number | null =>
  id === 'wallet' ? Math.min(100, (facts.walletCount / 3) * 100) : id === 'chest' ? Math.min(100, Math.max(0, (facts.savedTotal / 100_000) * 100)) : null

const shortDate = (day: string | undefined) => {
  const d = day ? parseISO(day) : null
  return d && !Number.isNaN(d.getTime()) ? format(d, 'MMM d, yyyy') : null
}

/** The eight trophies as a badge case: a lined tray with a slot each, and a box that tells about the one you tap. */
export function BadgeCase({ state, facts, earnedOn }: { state: PetState; facts: PetFacts; earnedOn: Record<string, string> }) {
  // Opens on the next one to win, so the box starts with something to do.
  const [picked, setPicked] = useState<TrophyId>(() => (TROPHIES.find((t) => !state.earned.has(t.id)) ?? TROPHIES[0]).id)
  const t = TROPHIES.find((x) => x.id === picked)!
  const won = state.earned.has(t.id)
  const date = shortDate(earnedOn[t.id])
  const gift = CLOTHES.find((c) => c.trophy === t.id)
  const pct = won ? null : progress(t.id, facts)
  return (
    <div>
      <ul className="game-outline grid grid-cols-4 gap-2 border-4 border-[#C2841B] bg-[#14224A] p-2.5 sm:gap-3 sm:p-4">
        {TROPHIES.map((x) => {
          const on = state.earned.has(x.id)
          return (
            <li key={x.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={x.id === picked}
                aria-label={`${x.name}: ${on ? 'earned' : 'not yet'}`}
                onClick={() => setPicked(x.id)}
                className={cn(
                  'grid h-20 w-full place-items-center border-2 bg-[#0B1530] transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-28',
                  x.id === picked ? 'border-[#FFD064]' : 'border-[#274274]'
                )}
              >
                <PixelPet piece={x.id} locked={!on} spin={on} className={cn('h-16 w-full sm:h-24', !on && 'brightness-[2.2]')} />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="game-window mt-4 min-h-26 px-4 py-3" aria-live="polite">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-heading text-lg leading-tight text-foreground">{t.name}</span>
          <span className={cn('shrink-0 text-xs font-semibold', won ? 'text-gold' : 'text-muted-foreground')}>{gift ? `Gives ${gift.name}` : 'Badge'}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{won ? t.message : `${t.how} to win it.`}</p>
        {won && <p className="mt-1.5 text-xs font-semibold text-gold">Earned{date ? ` ${date}` : ''}</p>}
        {pct !== null && (
          <div className="mt-2.5 flex items-center gap-2">
            <HpBar kind="exp" tag="" pct={pct} className="flex-1" />
            <span className="text-xs font-semibold tabular-nums text-foreground">{Math.floor(pct)}%</span>
          </div>
        )}
      </div>
    </div>
  )
}
