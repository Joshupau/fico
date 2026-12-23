'use client'

import { useState } from 'react'
import { differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns'
import { Link } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { Slot, StatBox } from '@/components/pet/game-ui'
import { HpBar } from '@/components/pet/hp-bar'
import { PaydayRoad } from '@/components/pet/payday-road'
import { EnvelopeSprite } from '@/components/pet/pixel-sprites'
import { InstitutionLogo } from '@/components/ui/institution-logo'
import { getInstitution, matchInstitution } from '@/lib/ph-institutions'
import { useSettingsStore } from '@/store/settings-store'
import { walletCounts, type SafeToSpend } from '@/utils/safe-to-spend'
import { SafeToSpendWalletsSheet } from '@/components/page/home/safe-to-spend-wallets-sheet'

const SHOWN_BILLS = 3

/**
 * The bills (and planned expenses) due before payday, which are already taken out of "Until payday",
 * so you can see what that money is set aside for. With none due, it names the next one after payday.
 */
function BillsBefore({ result, money, payday }: { result: SafeToSpend; money: (n: number) => string; payday: Date | null }) {
  const today = startOfDay(new Date())
  const until = payday ? 'payday' : 'month end'
  const next = result.nextBill
  const nextLine = next && (
    <>
      {result.billsDue.length ? 'Next after ' + until : 'Next'}: <span className="text-foreground">{next.name || 'Bill'}</span>{' '}
      <span className="whitespace-nowrap">{money(Math.round(next.amount))} on {format(parseISO(next.dueDate), 'MMM d')}</span>
    </>
  )

  if (!result.billsDue.length) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        No bills due before {until}.{nextLine && <> {nextLine}</>}
      </p>
    )
  }

  const shown = result.billsDue.slice(0, SHOWN_BILLS)
  const more = result.billsDue.length - shown.length
  return (
    <div className="mt-4 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base text-foreground">Bills on the way</h3>
        <span className="tabular-nums text-foreground">{money(Math.round(result.billsBefore))}</span>
      </div>
      <ul className="mt-2 space-y-2">
        {shown.map((bill, i) => {
          const due = parseISO(bill.dueDate)
          const days = differenceInCalendarDays(due, today)
          return (
            <li key={`${bill.dueDate}-${i}`} className="flex items-center gap-3">
              <Slot>
                <EnvelopeSprite state={days < 0 ? 'late' : days <= 3 ? 'soon' : 'later'} className="h-7 w-auto" />
              </Slot>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base leading-tight text-foreground">{bill.name || 'Bill'}</span>
                <span className={`block text-xs ${days < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {days < 0 ? 'Overdue' : days === 0 ? 'Due today' : `${format(due, 'MMM d')}, in ${days} day${days === 1 ? '' : 's'}`}
                </span>
              </span>
              <span className="shrink-0 text-base tabular-nums text-foreground">{money(Math.round(bill.amount))}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {more > 0 && <>{more} more not shown. </>}
        Already taken out of the money you have until {until}.
        {result.extraBefore > 0 && <> Planned income of {money(Math.round(result.extraBefore))} is added in.</>}
        {nextLine && <> {nextLine}</>}
      </p>
    </div>
  )
}

/** "₱9,000" when both estimates match, otherwise "₱9,000–15,000" style with both amounts. */
const range = (low: number, high: number, money: (n: number) => string) =>
  Math.round(low) === Math.round(high) ? money(Math.round(high)) : `${money(Math.round(low))}–${money(Math.round(high))}`

/**
 * Planned items before payday that are only expected. They are not taken out of "Until payday", so a
 * maybe doesn't wipe out today's allowance, but you see whether they would fit if they happen.
 */
function PlansBefore({ result, money, payday }: { result: SafeToSpend; money: (n: number) => string; payday: Date | null }) {
  if (!result.plansDue.length) return null
  const until = payday ? 'payday' : 'month end'
  const ifAll = Math.round(result.usableIfPlans)
  return (
    <div className="mt-4 text-sm">
      <h3 className="text-base text-foreground">Planned before {until}</h3>
      <ul className="mt-1.5 space-y-1">
        {result.plansDue.map((plan, i) => (
          <li key={`${plan.date}-${i}`} className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-foreground">
              {plan.name || 'Planned'}
              <span className="text-muted-foreground"> · {format(parseISO(plan.date), 'MMM d')}</span>
            </span>
            <span className={`shrink-0 tabular-nums ${plan.type === 'income' ? 'text-success' : 'text-foreground'}`}>
              {plan.type === 'income' ? '+' : ''}
              {range(plan.low, plan.high, money)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Not taken out yet.{' '}
        {ifAll >= 0 ? (
          <>If they happen, <span className="text-foreground">{money(ifAll)}</span> is left until {until}.</>
        ) : (
          <>If they happen, you'd be <span className="text-destructive">{money(-ifAll)}</span> short.</>
        )}{' '}
        <Link to="/planned" className="font-semibold text-primary">
          Mark them confirmed or paid
        </Link>
      </p>
    </div>
  )
}

/** Today's allowance as an HP bar that drains as you spend, and the road to payday with the bills on it. */
export function SafeToSpendBody({
  result,
  loading,
  money,
  spentToday,
  wallets,
}: {
  result: SafeToSpend | null
  loading: boolean
  money: (n: number) => string
  spentToday: number
  wallets: any[]
}) {
  const floor = useSettingsStore((s) => s.safeToSpendFloor)
  const rules = useSettingsStore((s) => s.safeToSpendWallets)
  const [sheetOpen, setSheetOpen] = useState(false)
  const active = wallets.filter((w) => w.status !== 'archived')
  const countedWallets = active.filter((w) => walletCounts(w, rules?.[String(w._id ?? w.id ?? '')]))
  const kept =
    floor +
    countedWallets.reduce((sum, w) => sum + Math.min(Number(w.balance) || 0, Number(rules?.[String(w._id ?? w.id ?? '')]?.min) || 0), 0)

  if (loading) return <Skeleton className="h-32 rounded-2xl" />
  if (!result) return <p className="py-4 text-center text-sm text-muted-foreground">Can't work this out right now. Check your connection and try again.</p>

  const left = Math.round(result.leftToday)
  const over = left < 0
  // Share of today's allowance still left. Empty when over pace or short.
  const share = result.perDay > 0 ? Math.min(1, Math.max(0, result.leftToday / result.perDay)) : 0
  const amount = money(result.short ? Math.round(Math.abs(result.usable)) : Math.abs(left))
  const payday = result.nextIncomeDate ? parseISO(result.nextIncomeDate) : null

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className={`min-w-0 truncate text-4xl leading-none tabular-nums ${over || result.short ? 'text-destructive' : 'text-foreground'}`}>{amount}</p>
        <p className="shrink-0 text-sm text-muted-foreground">{result.short ? 'short' : over ? 'over today' : 'left today'}</p>
      </div>
      <HpBar pct={share * 100} className="mt-2.5 h-6" />
      <p className="mt-1.5 flex justify-between gap-3 text-sm tabular-nums text-muted-foreground">
        <span>Spent {money(spentToday)}</span>
        <span>{money(Math.round(result.perDay))} a day</span>
      </p>

      <div className="mt-4">
        <PaydayRoad safe={result} payday={!!payday} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatBox label={payday ? 'Until payday' : 'Until month end'}>{money(Math.max(0, Math.round(result.usable)))}</StatBox>
        <StatBox label={payday ? `Payday ${format(payday, 'MMM d')}` : 'Month end'}>
          {result.days} day{result.days === 1 ? '' : 's'} away
        </StatBox>
      </div>

      <BillsBefore result={result} money={money} payday={payday} />
      <PlansBefore result={result} money={money} payday={payday} />

      {result.short && (
        <p className="mt-3 border-2 border-(--ink) bg-destructive/10 p-2.5 text-sm text-destructive">
          Bills before {payday ? 'payday' : 'month end'} are {money(Math.round(Math.abs(result.usable)))} more than your cash.
        </p>
      )}

      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="game-stat mt-4 flex w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap gap-1.5">
            {countedWallets.length === 0 && <span className="text-sm text-foreground">No wallets counted</span>}
            {countedWallets.map((w) => (
              <span key={String(w._id ?? w.id)} className="flex max-w-full items-center gap-1.5 text-sm text-foreground">
                <InstitutionLogo
                  institution={getInstitution(w.institution) ?? matchInstitution(w.name)}
                  fallbackLabel={String(w.name)}
                  fallbackColor={w.color?.trim() || undefined}
                  className="size-6 border-2 border-(--ink) text-[9px]"
                />
                <span className="truncate pr-1.5">{w.name}</span>
              </span>
            ))}
          </span>
          {kept > 0 && <span className="mt-1.5 block text-xs text-muted-foreground">{money(kept)} kept aside, never counted</span>}
        </span>
        <span className="shrink-0 text-sm text-primary">Change</span>
      </button>
      <SafeToSpendWalletsSheet open={sheetOpen} onClose={() => setSheetOpen(false)} wallets={wallets} money={money} />
    </div>
  )
}

