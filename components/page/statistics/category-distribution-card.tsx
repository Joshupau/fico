'use client'

import { EmptyState } from '@/components/peacock-mascot'
import { useHiddenOnOpen } from '@/hooks/use-amount-reveal'
import { useMemo, useState } from 'react'
import { BlockBar, GemSprite, Plate, Slot } from '@/components/pet/game-ui'
import { useTopCategories } from '@/queries/user/transaction/transaction'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { normalizeCategoryData, type CategoryDatum } from './statistics-utils'
import { SliceTransactionsSheet, type Slice } from './slice-transactions-sheet'
import { describePeriod, getPeriodRange, isShiftablePeriod } from '@/queries/user/transaction/period-range'

type StatisticsProps = {
  period: 'today' | 'week' | 'month' | 'year' | 'all'
  walletId?: string
  offset?: number
}

export function CategoryDistributionCard({ period, walletId, offset = 0 }: StatisticsProps) {
  const { data: topCategoriesResponse, isLoading } = useTopCategories({ period, walletId, offset, type: 'expense' })
  const { currency } = useSettingsStore()
  const hideAmountsOnOpen = useHiddenOnOpen()

  const categories = useMemo(() => normalizeCategoryData(topCategoriesResponse?.data), [topCategoriesResponse])

  const chartData = categories.length > 0 ? categories : []
  const [slice, setSlice] = useState<Slice | null>(null)
  const openCategory = (category: CategoryDatum) => {
    if (!category.categoryId) return
    const range = isShiftablePeriod(period) ? getPeriodRange(period, offset) : null
    setSlice({
      title: category.name,
      subtitle: describePeriod(period, offset),
      type: 'expense',
      categoryId: category.categoryId,
      walletId,
      ...(range ? { start: range.start, end: range.end } : {}),
    })
  }

  return (
    <div className="bg-card border border-border p-4 shadow-ios flex flex-col self-start sm:p-5">
      <Plate title="Category mix" icon="chart" />
      {isLoading ? (
        <div className="flex-1 min-h-[200px] rounded-lg bg-secondary animate-pulse" />
      ) : chartData.length > 0 ? (
        <ul className="space-y-1">
          {chartData.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => openCategory(category)}
                className="flex min-h-14 w-full items-center gap-3 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Slot><GemSprite color={category.color} className="size-7" /></Slot>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3 text-base leading-tight text-foreground">
                    <span className="min-w-0 truncate">{category.name}</span>
                    <span className="shrink-0 tabular-nums">{formatMoney(category.amount, currency, hideAmountsOnOpen)}</span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <BlockBar pct={category.percentage} color={category.color} className="flex-1" />
                    <span className="w-11 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{category.percentage.toFixed(1)}%</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border bg-secondary/20 px-6 py-10 text-center">
          <EmptyState
            compact
            pose="advisor"
            title="No category data yet"
            description="Add more transactions to build a richer category split."
          />
        </div>
      )}
      <SliceTransactionsSheet slice={slice} onClose={() => setSlice(null)} />
    </div>
  )
}
