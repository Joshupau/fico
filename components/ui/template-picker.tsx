'use client'

import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { useState, type ReactNode } from 'react'
import { Check, ChevronDown, Loader2, Plus } from '@/components/ui/icons'
import { cn } from '@/lib/utils'

export type TemplateStatus = 'ready' | 'added' | 'unavailable'

export interface TemplateItem {
  id: string
  emoji: string
  title: string
  /** One short line: what it sets, e.g. "Jollibee, McDonald's … → Food & Dining". */
  subtitle: string
  status: TemplateStatus
  /** Why it can't be added, shown in place of the button. */
  unavailableReason?: string
  /** This card's button text when it differs from the list's addLabel (e.g. "Set up" opens a form). */
  actionLabel?: string
  /** Shown when the card is opened: what adding it would do. */
  preview?: ReactNode
}

interface TemplatePickerProps {
  items: TemplateItem[]
  onAdd: (id: string) => void
  /** The template being added right now (its button spins, the others wait). */
  addingId?: string | null
  addLabel?: string
  className?: string
}

// One-tap starters: rules now, budgets and goals next. Each card adds with one tap; opening it shows
// a preview first for anyone who wants to check. Kept generic so every starter list looks the same.
export function TemplatePicker({ items, onAdd, addingId = null, addLabel = 'Add', className }: TemplatePickerProps) {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <ul className={cn('divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card shadow-ios', className)}>
      {items.map((item) => {
        const open = openId === item.id
        const busy = addingId === item.id
        return (
          <li key={item.id} className={cn(item.status !== 'ready' && 'bg-secondary/20')}>
            <div className="flex items-center gap-3 px-4 py-3">
              <span aria-hidden className="game-slot size-11">
                <PixelEmoji emoji={item.emoji} className="size-8" />
              </span>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : item.id)}
                aria-expanded={open}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-1 text-[15px] font-medium text-foreground">
                  <span className="truncate">{item.title}</span>
                  {item.preview && (
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.subtitle}</span>
              </button>
              {item.status === 'added' ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-success">
                  <Check className="h-4 w-4" />
                  Added
                </span>
              ) : item.status === 'unavailable' ? (
                <span className="max-w-28 shrink-0 text-right text-xs text-muted-foreground">{item.unavailableReason ?? 'Not available'}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd(item.id)}
                  disabled={!!addingId}
                  aria-label={`${item.actionLabel ?? addLabel} ${item.title}`}
                  className="flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {item.actionLabel ?? addLabel}
                </button>
              )}
            </div>
            {open && item.preview && <div className="px-4 pb-4 pl-16 text-sm text-muted-foreground">{item.preview}</div>}
          </li>
        )
      })}
    </ul>
  )
}
