'use client'

import { useMemo, useState } from 'react'
import { addDays, format, isAfter, isSameDay, startOfDay, startOfWeek, subWeeks } from 'date-fns'
import { Share2 } from '@/components/ui/icons'
import { CoinTile } from '@/components/pet/game-ui'
import { Skeleton } from '@/components/ui/skeleton'
import { WeeklyRecapSheet } from '@/components/page/home/weekly-recap-sheet'
import { weeklyRecap, type RecapSpend } from '@/utils/retention'
import { useListTransactions } from '@/queries/user/transaction/transaction'
import { useListWallets } from '@/queries/user/wallet/wallets'
import { useSettingsStore } from '@/store/settings-store'
import { walletCounts } from '@/utils/safe-to-spend'

const WEEKS = 5
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const asList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [])
const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')

/**
 * The last few weeks of spending as a field, one patch per day, with more coins on bigger days. Counts the same money as
 * Spent today: expenses only, no lending or repayments, and nothing from wallets turned off in
 * Spending wallets (cards and wallets no longer listed still count).
 */
export function WeeklySpendingHeatmap({ money }: { money: (n: number) => string }) {
  const rules = useSettingsStore((s) => s.safeToSpendWallets)
  const today = useMemo(() => startOfDay(new Date()), [])
  const firstDay = useMemo(() => subWeeks(startOfWeek(today, { weekStartsOn: 1 }), WEEKS - 1), [today])
  const [selected, setSelected] = useState<string | null>(null)

  const { data: walletsResponse, isLoading: walletsLoading } = useListWallets({ limit: '100' })
  const { data: txResponse, isLoading: txLoading } = useListTransactions({
    type: 'expense',
    startDate: firstDay.toISOString(),
    limit: '1000',
  })

  const [recapOpen, setRecapOpen] = useState(false)
  const { totals, spends } = useMemo(() => {
    const byId = new Map(asList(walletsResponse?.data).map((w: any) => [String(w._id ?? w.id ?? ''), w]))
    const map = new Map<string, number>()
    const list: RecapSpend[] = []
    for (const t of asList(txResponse?.data)) {
      if (t.type !== 'expense' || t.obligationId) continue
      const walletId = String(t.walletId ?? t.wallet?._id ?? '')
      const wallet = byId.get(walletId)
      if (wallet && wallet.type !== 'credit_card' && !walletCounts(wallet, rules?.[walletId])) continue
      const date = new Date(t.date || t.createdAt)
      const key = dayKey(date)
      const amount = Number(t.amount) || 0
      map.set(key, (map.get(key) ?? 0) + amount)
      list.push({ date: date.toISOString(), amount, category: t.category?.name ?? null })
    }
    return { totals: map, spends: list }
  }, [txResponse, walletsResponse, rules])

  const weeks = useMemo(
    () => Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(firstDay, w * 7 + d))),
    [firstDay]
  )
  const max = Math.max(0, ...totals.values())
  // Square-root scale so one big day doesn't leave a single coin on every other day.
  const levelFor = (amount: number) => (amount <= 0 || max <= 0 ? 0 : Math.max(1, Math.ceil(Math.sqrt(amount / max) * 4)))
  const weekTotal = (week: Date[]) => week.reduce((sum, d) => sum + (totals.get(dayKey(d)) ?? 0), 0)
  const thisWeek = weekTotal(weeks[WEEKS - 1])
  // Last full week (Monday to Sunday), for the shareable recap.
  const recap = useMemo(() => weeklyRecap(spends, weeks[WEEKS - 2][0]), [spends, weeks])
  const lastWeek = weekTotal(weeks[WEEKS - 2])

  if (txLoading || walletsLoading) return <Skeleton className="h-56 rounded-2xl" />

  const selectedDate = selected ? weeks.flat().find((d) => dayKey(d) === selected) : null
  const diff = thisWeek - lastWeek

  return (
    <div>
      <div className="mb-4 min-h-[2.75rem]">
        {selectedDate ? (
          <>
            <p className="text-3xl leading-none tabular-nums text-foreground">{money(totals.get(selected!) ?? 0)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Spent on {format(selectedDate, 'EEEE, MMM d')}</p>
          </>
        ) : (
          <>
            <p className="text-3xl leading-none tabular-nums text-foreground">{money(thisWeek)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Spent this week
              {lastWeek > 0 && Math.round(diff) !== 0 && (
                <>
                  {', '}
                  <span className={diff > 0 ? 'text-warning' : 'text-success'}>
                    {money(Math.abs(diff))} {diff > 0 ? 'more' : 'less'}
                  </span>{' '}
                  than last week
                </>
              )}
            </p>
          </>
        )}
      </div>

      <div className="mx-auto grid max-w-md grid-cols-7 border-2 border-(--ink)" role="grid" aria-label="Daily spending, last five weeks">
        {DAY_LETTERS.map((letter, i) => (
          <span key={i} className="game-plate border-b-2 py-0.5 text-center text-xs">
            {letter}
          </span>
        ))}
        {weeks.flat().map((day) => {
          const key = dayKey(day)
          const future = isAfter(day, today)
          const amount = totals.get(key) ?? 0
          const isToday = isSameDay(day, today)
          const isSelected = selected === key
          if (future) return <span key={key} className="aspect-square bg-secondary" />
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(isSelected ? null : key)}
              aria-label={`${format(day, 'EEEE, MMM d')}: ${money(amount)}`}
              aria-pressed={isSelected}
              className={`relative aspect-square focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-primary ${
                isSelected ? 'z-10 outline-3 outline-foreground' : isToday ? 'z-10 outline-3 outline-[#FFD064]' : ''
              }`}
            >
              <CoinTile level={levelFor(amount)} className="h-full w-full" />
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{format(firstDay, 'MMM d')} to today</span>
        <span className="flex items-center gap-1">
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <CoinTile key={level} level={level} className="size-5" />
          ))}
          More
        </span>
      </div>

      <button
        type="button"
        onClick={() => setRecapOpen(true)}
        className="mt-3 flex w-full items-center justify-center gap-2 border-2 border-(--ink) py-2.5 text-sm text-foreground transition-colors hover:border-primary/50"
      >
        <Share2 className="h-4 w-4 text-primary" />
        Share last week’s recap
      </button>
      <WeeklyRecapSheet recap={recap} open={recapOpen} onOpenChange={setRecapOpen} />
    </div>
  )
}
