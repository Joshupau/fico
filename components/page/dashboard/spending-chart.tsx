'use client'

import { useMemo, useState } from 'react'
import { addDays, addHours, addMonths, format } from 'date-fns'
import { TrendingUp, TrendingDown, ArrowLeftRight } from '@/components/ui/icons'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  TooltipProps,
} from 'recharts'
import { useTransactionChartData } from '@/queries/user/transaction/transaction'
import { useHiddenOnOpen } from '@/hooks/use-amount-reveal'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { describePeriod, getPeriodRange, isShiftablePeriod } from '@/queries/user/transaction/period-range'
import { SliceTransactionsSheet, type Slice } from '@/components/page/statistics/slice-transactions-sheet'
import { Plate } from '@/components/pet/game-ui'
import { fillStyle } from '@/lib/motion'

type PeriodType = 'today' | 'week' | 'month' | 'year' | 'all'

interface ChartProps {
  period: PeriodType
  walletId?: string
  /** Steps back from the current period (0 or negative). */
  offset?: number
}

function CustomTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null
  const { currency, hideAmountsOnOpen } = useSettingsStore.getState()
  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-ios-lg text-xs space-y-1.5">
      <p className="font-semibold text-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey as string} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: entry.color }} />
          <span className="text-muted-foreground capitalize">{entry.name}:</span>
          <span className="font-medium text-foreground">{formatMoney(Number(entry.value) || 0, currency, hideAmountsOnOpen)}</span>
        </div>
      ))}
    </div>
  )
}

/** The window one chart point covers: an hour, a day or a month of the period. */
function slotWindow(period: PeriodType, offset: number, index: number): { start: Date; end: Date } | null {
  if (!isShiftablePeriod(period)) return null
  const { start } = getPeriodRange(period, offset)
  if (period === 'today') return { start: addHours(start, index), end: addHours(start, index + 1) }
  if (period === 'year') return { start: addMonths(start, index), end: addMonths(start, index + 1) }
  return { start: addDays(start, index), end: addDays(start, index + 1) }
}

/** A chart bar stacked from blocks, like the app's other bars. */
function BlockColumn({ x = 0, y = 0, width = 0, height = 0, fill }: { x?: number; y?: number; width?: number; height?: number; fill?: string }) {
  if (height <= 0 || width <= 0) return null
  const w = Math.max(3, Math.round(width))
  const rows = Math.max(1, Math.round(height / 7))
  return (
    <g shapeRendering="crispEdges">
      {w > 6 && <rect x={Math.round(x)} y={y + height - rows * 7} width={w} height={rows * 7} fill="var(--ink)" />}
      {Array.from({ length: rows }, (_, i) => (
        <rect key={i} x={Math.round(x) + (w > 6 ? 1 : 0)} y={y + height - (i + 1) * 7 + 1} width={w > 6 ? w - 2 : w} height={5} fill={fill} />
      ))}
    </g>
  )
}

export function SpendingChart({ period, walletId, offset = 0 }: ChartProps) {
  const { data: chartDataResponse, isLoading } = useTransactionChartData({ period, walletId, offset })
  const { currency } = useSettingsStore()
  const hidden = useHiddenOnOpen()
  const [slice, setSlice] = useState<Slice | null>(null)

  const openPoint = (index: number | undefined) => {
    if (index === undefined || index === null) return
    const slot = slotWindow(period, offset, Number(index))
    if (!slot) return
    const title =
      period === 'today' ? `${format(slot.start, 'h a')} – ${format(slot.end, 'h a')}` : period === 'year' ? format(slot.start, 'MMMM yyyy') : format(slot.start, 'EEEE, MMM d')
    setSlice({ title, subtitle: 'Income and expenses', start: slot.start, end: slot.end, walletId })
  }

  const { chartData } = useMemo(() => {
    const raw = chartDataResponse?.data
    if (!raw) return { chartData: [] }

    const dataPoints: any[] = raw.dataPoints || []

    return {
      chartData: dataPoints.map((p) => ({
        label: p.day || p.date || p.year || p.month,
        Income: p.income,
        Expenses: p.expenses,
      })),
    }
  }, [chartDataResponse, period])

  return (
    <div className="bg-card border border-border p-4 shadow-ios sm:p-5 flex flex-col h-full">
      <Plate title="Income and spending" icon="chart" />
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm capitalize text-muted-foreground">{describePeriod(period, offset)}</p>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-success" />
            <span className="text-muted-foreground">Income</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-destructive" />
            <span className="text-muted-foreground">Expenses</span>
          </span>
        </div>
      </div>

      {/* Chart */}
      {isLoading ? (
        <div className="h-[220px] w-full bg-secondary rounded-lg animate-pulse" />
      ) : (
        // A fixed height: ResponsiveContainer needs a parent with a definite
        // height, and the iOS web view gives a flex-1/min-h child none, so the
        // chart rendered at 0px and showed as an empty card.
        <div className="relative h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              barGap={0}
              barCategoryGap={1}
              margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
              onClick={(state: any) => openPoint(state?.activeTooltipIndex)}
              style={{ cursor: isShiftablePeriod(period) ? 'pointer' : undefined }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 13, fill: 'currentColor', opacity: 0.5 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 13, fill: 'currentColor', opacity: 0.5 }}
                axisLine={false}
                tickLine={false}
                width={40}
                tickFormatter={(v) => hidden ? '••' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(v) || 0)}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="Income" fill="var(--hp-high)" stroke="var(--ink)" strokeWidth={1} shape={<BlockColumn />} isAnimationActive={false} />
              <Bar dataKey="Expenses" fill="var(--hp-low)" stroke="var(--ink)" strokeWidth={1} shape={<BlockColumn />} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {isShiftablePeriod(period) && !isLoading && <p className="mt-2 text-[11px] text-muted-foreground">Tap a bar to see its transactions.</p>}
      <SliceTransactionsSheet slice={slice} onClose={() => setSlice(null)} />
    </div>
  )
}

export function PeriodSummaryCard({ period, walletId, offset = 0 }: ChartProps) {
  const { data: chartDataResponse, isLoading } = useTransactionChartData({ period, walletId, offset })
  const { currency } = useSettingsStore()
  const hidden = useHiddenOnOpen()

  const totals = useMemo(() => {
    const raw = chartDataResponse?.data
    if (!raw) return { income: 0, expenses: 0, transfers: 0 }
    return raw.totals || { income: 0, expenses: 0, transfers: 0 }
  }, [chartDataResponse])

  const net = totals.income - totals.expenses
  const isPositive = net >= 0
  const total = totals.income + totals.expenses
  const incomeRatio = total > 0 ? Math.round((totals.income / total) * 100) : 50

  return (
    <div className="bg-card border border-border p-4 shadow-ios sm:p-5 flex flex-col h-full">
      <Plate title="Period summary" icon="scroll" />
      <p className="mb-3 text-sm capitalize text-muted-foreground">{describePeriod(period, offset)}</p>

      {isLoading ? (
        <div className="space-y-3 flex-1">
          <div className="h-8 bg-secondary rounded animate-pulse" />
          <div className="h-6 bg-secondary rounded animate-pulse" />
          <div className="h-6 bg-secondary rounded animate-pulse" />
        </div>
      ) : (
        <div className="space-y-4 flex-1 overflow-y-auto">
          {/* Net flow */}
          <div className="pb-4 border-b border-border">
            <p className="text-xs text-muted-foreground mb-2">Net Flow</p>
            <div className={`flex items-center gap-2 ${isPositive ? 'text-success' : 'text-destructive'}`}>
              {isPositive ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
              <span className="truncate text-3xl leading-none tabular-nums">
                {`${isPositive ? '+' : ''}${formatMoney(Math.abs(net), currency, hidden)}`}
              </span>
            </div>
          </div>

          {/* Income row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                <TrendingUp className="w-3.5 h-3.5 text-success" />
                Income
              </span>
              <span className="font-semibold text-success">{formatMoney(totals.income, currency, hidden)}</span>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="fill-bar h-full bg-success rounded-full"
                style={fillStyle(incomeRatio)}
              />
            </div>
          </div>

          {/* Expenses row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                <TrendingDown className="w-3.5 h-3.5 text-destructive" />
                Expenses
              </span>
              <span className="font-semibold text-destructive">{formatMoney(totals.expenses, currency, hidden)}</span>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="fill-bar h-full bg-destructive rounded-full"
                style={fillStyle(100 - incomeRatio)}
              />
            </div>
          </div>

          {/* Transfers */}
          {totals.transfers > 0 && (
            <div className="pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-accent" />
                  Transfers
                </span>
                <span className="font-semibold text-accent">{formatMoney(totals.transfers, currency, hidden)}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
