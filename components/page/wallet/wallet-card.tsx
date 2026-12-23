'use client'

import { Archive, ArrowDownLeft, ArrowUpRight, Banknote, CreditCard, GitMerge, MoreHorizontal, Pencil, PiggyBank, Smartphone, Trash2, Wallet } from '@/components/ui/icons'
import { useState } from 'react'
import { HpBar } from '@/components/pet/hp-bar'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { TapReveal, useCardReveal } from '@/components/ui/tap-reveal'
import { InstitutionLogo } from '@/components/ui/institution-logo'
import { getInstitution, matchInstitution } from '@/lib/ph-institutions'

interface WalletCardProps {
  id: string
  name: string
  type: 'bank' | 'savings' | 'cash' | 'ewallet' | 'credit_card' | 'other'
  balance: number
  currency: string
  color?: string
  icon?: string
  accountNumber?: string
  institution?: string
  creditLimit?: number
  dueDay?: number
  interestRate?: number
  interestPayout?: string
  interestTaxRate?: number
  maturityDate?: string
  totalInterestEarned?: number
  status: 'active' | 'archived'
  /** This wallet's part of all your money, 0-100. Fills the bar when there is no credit limit. */
  sharePct?: number
  /** Overrides the "hide amounts on open" setting, so a page-level toggle can control every card. */
  hideAmounts?: boolean
  onEdit?: (id: string) => void
  onArchive?: (id: string) => void
  onTransfer?: (id: string) => void
  onReceive?: (id: string) => void
  onMerge?: (id: string) => void
  onDelete?: (id: string) => void
}

const TYPE_ICON = {
  bank: CreditCard,
  savings: PiggyBank,
  cash: Banknote,
  ewallet: Smartphone,
  credit_card: CreditCard,
  other: Wallet,
} as const

const PAYOUT_WORD: Record<string, string> = {
  weekly: 'weekly',
  monthly: 'monthly',
  quarterly: 'quarterly',
  annually: 'yearly',
  maturity: 'at maturity',
}

/** Light brand colors (lime, yellow) need dark text to stay readable. */
const isLight = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return false
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => parseInt(v, 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62
}

export function WalletCard({
  id,
  name,
  type,
  balance,
  currency,
  color: rawColor,
  institution,
  creditLimit,
  dueDay,
  interestRate,
  interestPayout,
  interestTaxRate,
  totalInterestEarned = 0,
  status,
  sharePct,
  hideAmounts,
  onEdit,
  onArchive,
  onTransfer,
  onReceive,
  onMerge,
  onDelete,
}: WalletCardProps) {
  const [hiddenOnOpen] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  const [showMenu, setShowMenu] = useState(false)
  const reveal = useCardReveal(hideAmounts ?? hiddenOnOpen)
  const hidden = reveal.hidden
  const money = (value: number) => formatMoney(value, currency, hidden)
  // Older wallets have no institution set, so guess it from the name ("GCash", "BPI Savings").
  const known = getInstitution(institution) ?? matchInstitution(name)
  const TypeIcon = TYPE_ICON[type]
  const archived = status === 'archived'

  // Wallets made outside the create form (connector, chat, import, old rows) can have no color: fall back to brand blue.
  const color = rawColor?.trim() || '#0066CC'
  const dark = isLight(color)
  const text = dark ? 'text-[#0F1419]' : 'text-white'
  const soft = dark ? 'text-[#0F1419]/65' : 'text-white/75'

  const isCard = type === 'credit_card'
  const hasLimit = isCard && !!creditLimit && creditLimit > 0
  const usedPct = hasLimit ? Math.min(100, Math.max(0, (balance / (creditLimit as number)) * 100)) : 0
  const isSavings = type === 'savings'
  const putIn = Math.max(0, balance - totalInterestEarned)

  const kindLabel = isCard ? 'Credit' : type === 'cash' ? 'Cash' : type === 'other' ? 'Other' : 'Debit'
  const subtitle = [
    kindLabel,
    currency,
    isCard && dueDay ? `due day ${dueDay}` : null,
    isSavings && interestRate ? `${interestRate}% ${PAYOUT_WORD[interestPayout ?? 'monthly'] ?? 'yearly'}` : null,
  ]
    .filter(Boolean)
    .join(' • ')

  void interestTaxRate

  return (
    <div
      className={`group relative flex flex-col rounded-3xl p-3 shadow-ios ${text}`}
      style={{ backgroundColor: color }}
    >
      {/* Party slot: a lit top edge, a dark lower band, no gradient. */}
      <div className="pointer-events-none absolute inset-0 border-x-[3px] border-b-[3px] border-t-[3px] border-b-black/25 border-l-white/25 border-r-black/15 border-t-white/40" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-[3px] bottom-[3px] h-[45%] bg-black/12" aria-hidden="true" />

      <div className="relative flex items-start gap-2.5">
        {known ? (
          <InstitutionLogo institution={known} variant="glass" className="size-11 rounded-xl" />
        ) : (
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${dark ? 'bg-black/10' : 'bg-white/20'}`}>
            <TypeIcon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="truncate text-lg font-semibold leading-tight">{name}</h3>
          <p className={`mt-0.5 truncate text-[11px] ${soft}`}>{subtitle}</p>
        </div>

        {!archived && (
          <div className="relative -mr-1.5 -mt-1">
            <button
              type="button"
              onClick={() => setShowMenu((open) => !open)}
              aria-label={`${name} actions`}
              className="rounded-full p-1.5 opacity-80 hover:bg-black/10 hover:opacity-100"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 z-50 mt-1 w-44 overflow-hidden rounded-2xl border border-border bg-card py-1 text-foreground shadow-ios-lg">
                  {[
                    { label: 'Edit', icon: Pencil, run: onEdit },
                    { label: 'Send money', icon: ArrowUpRight, run: onTransfer },
                    { label: 'Receive money', icon: ArrowDownLeft, run: onReceive },
                    ...(onMerge ? [{ label: 'Merge into…', icon: GitMerge, run: onMerge }] : []),
                  ].map(({ label, icon: Icon, run }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        run?.(id)
                        setShowMenu(false)
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-secondary"
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                  <hr className="my-1 border-border" />
                  <button
                    type="button"
                    onClick={() => {
                      onArchive?.(id)
                      setShowMenu(false)
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-destructive hover:bg-secondary"
                  >
                    <Archive className="h-4 w-4" />
                    Archive
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* The bar: what is left of the limit on a credit card, this wallet's part of your money otherwise. */}
      <div className="relative mt-2 pl-[3.375rem]">
        {hasLimit ? <HpBar pct={100 - usedPct} /> : sharePct !== undefined && !archived && <HpBar pct={sharePct} kind="exp" tag="SHARE" />}
        <div className="mt-1 flex items-end justify-between gap-3">
          <span className={`min-w-0 truncate pb-0.5 text-[11px] tabular-nums ${soft}`}>
            {hasLimit
              ? `${money(Math.max(0, (creditLimit as number) - balance))} of limit left`
              : isCard
                ? 'Used credit'
                : sharePct !== undefined && !archived
                  ? `${sharePct > 0 && sharePct < 1 ? 'under 1' : Math.round(sharePct)}% of your money`
                  : 'Balance'}
          </span>
          <TapReveal reveal={reveal} label={`${name} amounts`}>
            <p className="truncate font-heading text-xl font-bold leading-tight tabular-nums">
              {hasLimit && <span className={`mr-1 font-sans text-[11px] font-semibold ${soft}`}>owed</span>}
              {money(balance)}
            </p>
          </TapReveal>
        </div>
        {isSavings && totalInterestEarned > 0 && (
          <p className={`mt-0.5 truncate text-[11px] tabular-nums ${soft}`}>
            Put in {money(putIn)} · Earned {money(totalInterestEarned)}
          </p>
        )}
      </div>

      {archived && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2">
            <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-muted-foreground shadow-ios">Archived</span>
            {(onMerge || onDelete) && (
              <div className="flex gap-2">
                {onMerge && (
                  <button
                    type="button"
                    onClick={() => onMerge(id)}
                    className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-semibold text-foreground shadow-ios hover:bg-secondary"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    Merge
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(id)}
                    className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-semibold text-destructive shadow-ios hover:bg-secondary"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
