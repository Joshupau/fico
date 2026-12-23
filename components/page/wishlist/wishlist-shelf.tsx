'use client'

import { HpBar } from '@/components/pet/hp-bar'
import { WareSprite } from '@/components/pet/page-sprites'
import { formatMoney } from '@/utils/formatter'
import { useSettingsStore } from '@/store/settings-store'
import { affordable, wareFor } from '@/utils/page-scenes'
import type { WishlistItem } from '@/types/wishlist'
import { cn } from '@/lib/utils'

interface WishlistShelfProps {
  /** The sign hanging over the shelf. */
  sign: string
  items: WishlistItem[]
  hideAmounts: boolean
  /** Safe to spend until payday, or null while there is no answer. */
  usable: number | null
  onPick: (item: WishlistItem) => void
}

/** One wooden shelf of the shop: each wish stands on it as a thing, with its price tag. Tap one to open it. */
export function WishlistShelf({ sign, items, hideAmounts, usable, onPick }: WishlistShelfProps) {
  const { currency } = useSettingsStore()
  if (items.length === 0) return null
  return (
    <section aria-label={sign}>
      <h2 className="relative z-10 ml-3 inline-block border-2 border-b-0 border-(--ink) bg-[#F1E8D6] px-3 pb-0.5 pt-1 font-heading text-base leading-tight text-[#4A2A0C]">
        {sign} <span className="text-[#7A5530]">· {items.length}</span>
      </h2>
      <ul className="game-outline grid grid-cols-2 gap-x-2 bg-[#8A5423] px-2 pt-2 min-[380px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => {
          const bought = item.status === 'bought'
          const can = bought ? null : affordable(item.price, usable)
          return (
            <li key={item.id} className="min-w-0 border-b-[6px] border-[#C98B45] pb-2">
              <button
                type="button"
                onClick={() => onPick(item)}
                className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] justify-items-center bg-[#5C3414] px-1.5 pb-2 pt-3 transition-transform duration-(--dur-press) active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              >
                <span className="flex h-16 items-end">
                  <WareSprite ware={wareFor(item.name)} className={cn('max-h-16 w-14', bought && 'opacity-60')} />
                </span>
                <span className="mt-2 w-full truncate text-center text-sm font-semibold text-white">{item.name}</span>
                <span className="mt-1 max-w-full truncate border-2 border-(--ink) bg-white px-1.5 py-0.5 text-xs font-bold tabular-nums text-[#1B2A41]">{formatMoney(item.price, currency, hideAmounts)}</span>
                {bought ? (
                  <span className="mt-1.5 text-xs font-semibold text-[#A2E8B0]">✓ Bought</span>
                ) : can ? (
                  <>
                    <HpBar pct={can.pct} kind="exp" tag="" className="mt-1.5 w-full" />
                    <span className={cn('mt-1 text-xs font-semibold', can.fits ? 'text-[#A2E8B0]' : 'text-[#E9D3B4]')}>{can.fits ? '✓ Fits now' : `${Math.floor(can.pct)}% there`}</span>
                  </>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
