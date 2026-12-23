'use client'

import { PlantSprite } from '@/components/pet/page-sprites'
import { growthFor } from '@/utils/page-scenes'
import type { InvestmentType } from '@/types/investment'

export interface Plant {
  id: string
  name: string
  type: InvestmentType
  gainPct: number
}

/** The garden over the list: one plant per holding, as tall as it has grown. Tap one to go to its card. */
export function InvestmentGarden({ plants, onPick }: { plants: Plant[]; onPick: (id: string) => void }) {
  return (
    <section aria-label="Your garden" className="relative overflow-hidden border-2 border-(--ink) bg-[#79CB8C]">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-16 border-b-4 border-[#5DB574] bg-[linear-gradient(#9ADFF2_0_35%,#BDEBF4_35%_70%,#DDF6F3_70%)]" />
      <ul className="relative flex gap-1 overflow-x-auto px-2 pb-3 pt-4 [scrollbar-width:thin]">
        {plants.map((p) => (
          <li key={p.id} className="w-24 shrink-0 first:ml-auto last:mr-auto">
            <button
              type="button"
              onClick={() => onPick(p.id)}
              className="grid w-full grid-cols-[minmax(0,1fr)] justify-items-center gap-1.5 px-1 pb-1 transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-(--ink)"
            >
              <PlantSprite growth={growthFor(p.gainPct, false)} type={p.type} className="h-24 w-20" />
              <span className="w-full border-2 border-(--ink) bg-white px-1 py-0.5 text-center text-[#1B2A41]">
                <span className="block truncate text-xs font-semibold leading-tight">{p.name}</span>
                <span className="block text-xs tabular-nums leading-tight text-[#4A5A74]">
                  {p.gainPct >= 0 ? '+' : '-'}
                  {Math.abs(p.gainPct).toFixed(1)}%
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
