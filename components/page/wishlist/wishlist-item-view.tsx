'use client'

import { useEffect, useState } from 'react'
import { format, differenceInCalendarDays, parseISO } from 'date-fns'
import { ExternalLink } from '@/components/ui/icons'
import { WareSprite } from '@/components/pet/page-sprites'
import { PRIORITIES, safeUrl } from '@/components/page/wishlist/wishlist-meta'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { TapReveal, useCardReveal } from '@/components/ui/tap-reveal'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { affordable, wareFor } from '@/utils/page-scenes'
import type { WishlistItem } from '@/types/wishlist'

interface WishlistItemViewProps {
  item: WishlistItem | null
  hideAmounts: boolean
  usable: number | null
  onClose: () => void
  onEdit: (item: WishlistItem) => void
  onToggleBought: (item: WishlistItem) => void
  onDelete: (item: WishlistItem) => void
}

const whenText = (item: WishlistItem) => {
  if (item.status === 'bought') return { text: item.boughtOn ? `Bought ${format(parseISO(item.boughtOn), 'MMM d, yyyy')}` : 'Bought', late: false }
  if (!item.targetDate) return null
  const days = differenceInCalendarDays(parseISO(item.targetDate), new Date())
  const date = format(parseISO(item.targetDate), 'MMM d, yyyy')
  return { text: days === 0 ? 'Wanted by today' : days === 1 ? 'Wanted by tomorrow' : days > 0 && days <= 7 ? `Wanted in ${days} days` : `Wanted by ${date}`, late: days < 0 }
}

/** One thing taken off the shelf: everything about it, and what you can do with it. */
export function WishlistItemView({ item, hideAmounts, usable, onClose, onEdit, onToggleBought, onDelete }: WishlistItemViewProps) {
  const { currency } = useSettingsStore()
  const reveal = useCardReveal(hideAmounts)
  // Keep the last item on screen while the sheet slides out.
  const [shown, setShown] = useState<WishlistItem | null>(item)
  useEffect(() => {
    if (item) setShown(item)
  }, [item])
  const it = item ?? shown
  const money = (n: number) => formatMoney(n, currency, reveal.hidden)
  const bought = it?.status === 'bought'
  const can = it && !bought ? affordable(it.price, usable) : null
  const when = it ? whenText(it) : null
  const link = safeUrl(it?.url)
  const button = 'min-h-11 border border-border bg-secondary text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl'
  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="p-0 md:max-w-md">
        {it && (
          <div className="overflow-y-auto bg-card px-5 pb-6 pt-2 md:h-full md:pt-5">
            <div className="flex items-end gap-4">
              <span className="grid size-24 shrink-0 place-items-center border-2 border-(--ink) bg-[#5C3414]">
                <WareSprite ware={wareFor(it.name)} className="max-h-18 w-16" />
              </span>
              <div className="min-w-0 pr-8">
                <p className="text-xs font-semibold text-muted-foreground">{bought ? 'Bought' : PRIORITIES.find((p) => p.value === it.priority)?.label ?? 'Want it'}</p>
                <SheetTitle className="mt-0.5 break-words font-heading text-2xl leading-tight text-foreground">{it.name}</SheetTitle>
                <TapReveal reveal={reveal} label={`${it.name} price`}>
                  <p className="text-lg font-bold tabular-nums text-foreground">{money(it.price)}</p>
                </TapReveal>
              </div>
            </div>
            <div className="game-window mt-5 space-y-1 px-4 py-3 text-sm text-foreground">
              <SheetDescription asChild>
                <p>
                  {bought
                    ? 'Yours now.'
                    : !can
                      ? 'On your list.'
                      : can.fits
                        ? 'Fits in what is safe to spend.'
                        : `${money(Math.ceil(can.short))} more than what is safe to spend.`}
                </p>
              </SheetDescription>
              {when && <p className={when.late ? 'text-warning' : 'text-muted-foreground'}>{when.text}</p>}
              {it.notes && <p className="whitespace-pre-wrap break-words text-muted-foreground">{it.notes}</p>}
              {link && (
                <a href={link} target="_blank" rel="noopener noreferrer" className="flex min-h-11 min-w-0 items-center gap-1.5 text-primary underline underline-offset-4">
                  <span className="truncate">{link.replace(/^https?:\/\/(www\.)?/i, '')}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              )}
            </div>
            <button type="button" onClick={() => { onClose(); onToggleBought(it) }} className="mt-6 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
              {bought ? 'Move back to wishlist' : 'Mark as bought'}
            </button>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => { onClose(); onEdit(it) }} className={`${button} text-foreground`}>
                Edit
              </button>
              <button type="button" onClick={() => { onClose(); onDelete(it) }} className={`${button} text-destructive`}>
                Delete
              </button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
