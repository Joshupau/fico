'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useHistory } from 'react-router-dom'
import { IonPage, IonContent } from '@ionic/react'
import { addDays, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns'
import { BarChart3, ChevronRight, CreditCard, PieChart, Plus, SlidersHorizontal, Tag, type LucideIcon } from '@/components/ui/icons'
import { EmptyState } from '@/components/peacock-mascot'
import { FicoBalanceCard, PERIODS, type Period } from '@/components/page/home/fico-balance-card'
import { useUser } from '@/store/auth-store'
import { useSettingsStore } from '@/store/settings-store'
import { useListWallets } from '@/queries/user/wallet/wallets'
import { useListTransactions, useQuickStats, useTopCategories } from '@/queries/user/transaction/transaction'
import { useBillCalendar } from '@/queries/user/bill/bills'
import { useListObligations } from '@/queries/user/obligation/obligations'
import { useListInvestments } from '@/queries/user/investment/investments'
import { useLiveHoldings } from '@/queries/crypto/prices'
import { coinLabel, coinLogoSrc, formatCoinQuantity, priceAsOf } from '@/utils/crypto-prices'
import type { Investment } from '@/types/investment'
import { resolveOrder, useHomeWidgets, type WidgetId } from '@/store/home-widgets-store'
import { usePetGame } from '@/hooks/use-pet-game'
import { envelopeState, homeScene as buildHomeScene } from '@/utils/pet-scene'
import { CustomizeWidgetsSheet } from '@/components/page/home/customize-widgets-sheet'
import { PaydayCard } from '@/components/page/home/payday-card'
import { getCategoryTotal, normalizeCategoryData } from '@/components/page/statistics/statistics-utils'
import { formatMoney } from '@/utils/formatter'
import { Skeleton } from '@/components/ui/skeleton'
import { BlockBar, GemSprite, PersonSprite, Plate, Slot } from '@/components/pet/game-ui'
import { CoinSprite, EnvelopeSprite } from '@/components/pet/pixel-sprites'
import { InstitutionLogo } from '@/components/ui/institution-logo'
import { getInstitution, matchInstitution } from '@/lib/ph-institutions'
import { SafeToSpendBody } from '@/components/page/home/safe-to-spend-card'
import { useSafeToSpendInputs } from '@/hooks/use-safe-to-spend'
import { safeToSpend } from '@/utils/safe-to-spend'
import { WeeklySpendingHeatmap } from '@/components/page/home/weekly-spending-heatmap'
import { TriageInbox, useUncategorized } from '@/components/page/transaction/triage-inbox'
import { useRevealAll } from '@/hooks/use-amount-reveal'

const SHORTCUTS: { label: string; hint: string; href: string; icon: LucideIcon }[] = [
  { label: 'Budgets', hint: 'Set spending limits', href: '/budgets', icon: PieChart },
  { label: 'Bills', hint: 'See what is due', href: '/bills', icon: CreditCard },
  { label: 'Insights', hint: 'Charts and trends', href: '/statistics', icon: BarChart3 },
  { label: 'Categories', hint: 'Organize spending', href: '/categories', icon: Tag },
]

const greetingFor = (date: Date) => {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const asList = (data: any, keys: string[] = ['items']): any[] => {
  if (Array.isArray(data)) return data
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key]
  return []
}

/** True at the `lg` breakpoint (1024px) and up, where Home shows two columns. */
function useIsWide() {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setWide(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <section className={`rounded-3xl border border-border bg-card p-4 shadow-ios sm:p-5 ${className}`}>{children}</section>
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<Period>('month')
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const user = useUser()
  const { currency } = useSettingsStore()
  const [showAmounts, toggleAmounts] = useRevealAll()
  const money = (value: number) => formatMoney(value, currency, !showAmounts)

  const { data: walletsResponse, isLoading: walletsLoading } = useListWallets()
  const { data: statsResponse, isLoading: statsLoading } = useQuickStats({ period })
  const { data: categoriesResponse, isLoading: categoriesLoading } = useTopCategories({ period, type: 'expense' })
  const { data: obligationsResponse, isLoading: obligationsLoading } = useListObligations({ limit: '100', direction: 'lending' })
  const { data: transactionsResponse, isLoading: transactionsLoading } = useListTransactions({ limit: '1' })
  const history = useHistory()

  const today = useMemo(() => new Date(), [])
  const { data: billsResponse, isLoading: billsLoading } = useBillCalendar({
    startDate: format(subDays(today, 30), 'yyyy-MM-dd'),
    endDate: format(addDays(today, 14), 'yyyy-MM-dd'),
  })

  const firstName = user?.firstName || (user?.username || user?.email?.split('@')[0] || 'there').split(/[\s._-]/)[0]
  const periodPhrase = PERIODS.find((p) => p.value === period)?.phrase ?? 'this month'

  const wallets = useMemo(
    () =>
      asList(walletsResponse?.data, ['items', 'wallets'])
        .filter((w: any) => w.status !== 'archived')
        .map((w: any, index: number) => ({
          id: String(w._id ?? w.id ?? `wallet-${index}`),
          name: String(w.name ?? 'Wallet'),
          balance: Number(w.balance ?? w.currentBalance ?? 0),
          isCard: w.type === 'credit_card',
          color: String(w.color ?? '').trim() || '#0066CC',
          brand: getInstitution(w.institution) ?? matchInstitution(String(w.name ?? '')),
        })),
    [walletsResponse]
  )
  // A credit card's balance is what you owe, so it reduces the total instead of adding to it.
  const totalBalance = wallets.reduce((sum, w) => sum + (w.isCard ? -w.balance : w.balance), 0)

  // Quick stats come back flat ({ income, expenses, transfers, transactions }).
  const stats = (statsResponse?.data as any) ?? {}
  const income = Number(stats.income ?? 0)
  const expenses = Number(stats.expenses ?? 0)

  const categories = useMemo(() => normalizeCategoryData(categoriesResponse?.data).slice(0, 4), [categoriesResponse])
  const categoryTotal = useMemo(() => getCategoryTotal(categories), [categories])

  const transactions = useMemo(
    () =>
      asList(transactionsResponse?.data, ['items', 'transactions']).map((t: any, index: number) => ({
        id: String(t._id ?? t.id ?? `transaction-${index}`),
        title: String(t.title || t.description || 'Transaction'),
        date: new Date(t.date || t.createdAt || Date.now()),
        amount: Number(t.amount) || 0,
        type: (t.type === 'income' ? 'income' : 'expense') as 'income' | 'expense',
      })),
    [transactionsResponse]
  )

  const insight = ((statsResponse?.data as any)?.topCategory as any)?.insight as string | undefined
  const note = useMemo(() => {
    if (insight) return insight
    if (categories.length > 0 && categoryTotal > 0) {
      const top = categories[0]
      const share = Math.round((top.amount / categoryTotal) * 100)
      return `Most of your spending ${periodPhrase} went to ${top.name}, about ${share}% of the total.`
    }
    // Any transaction at all (not limited to the period) tells a new account from a quiet period (e.g. the 1st).
    if (transactions.length > 0) {
      if (income > 0) return `No spending yet ${periodPhrase}, and ${formatMoney(income, currency, !showAmounts)} has come in so far.`
      return `Nothing yet ${periodPhrase}. Add something and I will pick up where you left off.`
    }
    return 'Add your first transaction and I will start spotting patterns for you.'
  }, [insight, categories, categoryTotal, periodPhrase, transactions.length, income, currency, showAmounts])

  const dueBills = useMemo(() => {
    const events = (billsResponse?.data as any)?.calendarEvents
    if (!events || typeof events !== 'object') return []
    return Object.entries(events)
      .flatMap(([dateKey, bills]) =>
        Array.isArray(bills)
          ? bills.map((bill: any, index: number) => ({
              id: String(bill._id ?? bill.id ?? `${dateKey}-${index}`),
              name: String(bill.name || 'Bill'),
              amount: Number(bill.amount || 0),
              due: parseISO(dateKey),
              income: bill.type === 'income',
              paid: String(bill.paymentStatus || bill.status || '').toLowerCase() === 'paid',
            }))
          : []
      )
      .filter((bill) => !bill.paid)
      .sort((a, b) => a.due.getTime() - b.due.getTime())
      .slice(0, 4)
  }, [billsResponse])

  const owedPeople = useMemo(() => {
    const list: any[] = asList(obligationsResponse?.data, ['items', 'obligations'])
    const byPerson = new Map<string, { name: string; remaining: number }>()
    for (const o of list) {
      if (o.direction !== 'lending' || o.status === 'settled' || o.status === 'archived') continue
      const name = String(o.counterparty || 'Unknown').trim() || 'Unknown'
      const entry = byPerson.get(name.toLowerCase()) ?? { name, remaining: 0 }
      entry.remaining += Number(o.remainingBalance) || 0
      byPerson.set(name.toLowerCase(), entry)
    }
    return [...byPerson.values()].filter((p) => p.remaining > 0).sort((a, b) => b.remaining - a.remaining)
  }, [obligationsResponse])
  const owedTotal = owedPeople.reduce((sum, p) => sum + p.remaining, 0)

  const { data: investmentsResponse } = useListInvestments({ limit: '100' })
  const investments = useMemo(() => {
    const data = investmentsResponse?.data as any
    const list: any[] = Array.isArray(data) ? data : data?.items ?? []
    return list.map((i) => ({ ...i, id: String(i._id ?? i.id) })) as Investment[]
  }, [investmentsResponse])
  const { holdings: coinHoldings, liveById: coinLive, loading: coinsLoading } = useLiveHoldings(investments)
  const coinTotal = coinHoldings.reduce((sum, h) => sum + (coinLive[h.id]?.value ?? Number(h.currentValue) ?? 0), 0)

  const backendHasBills = process.env.NEXT_PUBLIC_BACKEND === 'supabase'
  const { inputs: safeInputs, loading: safeLoading, wallets: safeWallets } = useSafeToSpendInputs()
  const safeResult = useMemo(() => (safeInputs ? safeToSpend(safeInputs) : null), [safeInputs])
  const { state: petState, facts: petFacts } = usePetGame()
  const homeScene = useMemo(
    () =>
      buildHomeScene({
        safe: safeResult,
        name: petState?.name || 'Fico',
        loggedToday: petFacts.activeDays.includes(format(new Date(), 'yyyy-MM-dd')),
        hour: new Date().getHours(),
        today: format(new Date(), 'yyyy-MM-dd'),
        money,
      }),
    // money changes with the currency and the hide-amounts toggle
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [safeResult, petState?.name, petFacts.activeDays, currency, showAmounts]
  )

  const { items: unsorted } = useUncategorized()
  const toSort = unsorted.filter((t: any) => t.type !== 'transfer')
  const [inboxOpen, setInboxOpen] = useState(false)

  const widgetNodes: Record<WidgetId, React.ReactNode> = {
    toSort:
      !backendHasBills || toSort.length === 0 ? null : (
        <Card>
          <Plate title="To sort" icon="wand" />
          <div className="flex items-center gap-3">
            <Slot><CoinSprite className="size-7" /></Slot>
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">
                {toSort.length}
                {toSort.length >= 200 ? '+' : ''} transaction{toSort.length === 1 ? '' : 's'}
              </span>{' '}
              without a category. Swipe through them in a minute.
            </p>
            <button
              type="button"
              onClick={() => setInboxOpen(true)}
              className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-ios"
            >
              Sort now
            </button>
          </div>
        </Card>
      ),
    // Needs open bills, which only the Supabase backend has.
    safeToSpend: !backendHasBills ? null : (
      <Card>
        <Plate title="Safe to spend" icon="shield" to="/bills" linkLabel="Bills" />
        <SafeToSpendBody result={safeResult} loading={safeLoading} money={money} spentToday={safeInputs?.spentToday ?? 0} wallets={safeWallets} />
      </Card>
    ),
    yourMoney: (
                    <Card className="order-3 lg:order-none">
                <Plate title="Your money" icon="pouch" to="/wallets" linkLabel="Open" />
                <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
                  {walletsLoading &&
                    [0, 1, 2].map((i) => <Skeleton key={i} className="h-[4.25rem] min-w-[9.5rem] shrink-0" />)}
                  {wallets.map((wallet) => (
                    <Link
                      key={wallet.id}
                      to="/wallets"
                      className="game-stat relative flex min-w-[10.5rem] shrink-0 snap-start flex-col pt-4 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 border-b-2 border-(--ink)" style={{ backgroundColor: wallet.color }} />
                      <span className="flex items-center gap-2">
                        <InstitutionLogo institution={wallet.brand} fallbackLabel={wallet.name} fallbackColor={wallet.color} className="size-8 border-2 border-(--ink) text-[11px]" />
                        <span className="min-w-0 truncate text-sm text-muted-foreground">{wallet.name}</span>
                      </span>
                      <span className="mt-2 block text-xl leading-tight tabular-nums text-foreground">
                        {wallet.isCard ? `-${money(wallet.balance)}` : money(wallet.balance)}
                      </span>
                    </Link>
                  ))}
                  {!walletsLoading && (
                  <Link
                    to="/wallets"
                    className="flex min-w-[9.5rem] shrink-0 snap-start flex-col items-center justify-center gap-1 border-2 border-dashed border-(--ink) p-3 text-sm text-primary hover:bg-primary/5"
                  >
                    <Plus className="h-5 w-5" />
                    New wallet
                  </Link>
                  )}
                </div>
              </Card>
    ),
    whereItWent: (
                    <Card className="order-4 lg:order-none">
                <Plate title="Where it went" icon="chart" to="/statistics#spending" linkLabel="Details" />
                {categoriesLoading ? (
                  <Skeleton className="h-24 rounded-2xl" />
                ) : categories.length > 0 ? (
                  <>
                    <p className="mb-3 text-sm capitalize text-muted-foreground">{periodPhrase}</p>
                    <ul className="space-y-3">
                      {categories.map((c) => {
                        const share = (c.amount / categoryTotal) * 100
                        return (
                          <li key={c.id} className="flex items-center gap-3">
                            <Slot><GemSprite color={c.color} className="size-7" /></Slot>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-3 text-base leading-tight text-foreground">
                                <span className="min-w-0 truncate">{c.name}</span>
                                <span className="shrink-0 tabular-nums">{money(c.amount)}</span>
                              </span>
                              <span className="mt-1.5 flex items-center gap-2">
                                <BlockBar pct={share} color={c.color} className="flex-1" />
                                <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{Math.round(share)}%</span>
                              </span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                ) : (
                  <EmptyState compact pose="advisor" title="No spending yet" description="Add an expense and it will show up here." />
                )}
              </Card>
    ),
    comingUp: (
                    <Card className="order-5 lg:order-none">
                <Plate title="Coming up" icon="calendar" to="/bills" linkLabel="All bills" />
                {billsLoading ? (
                  <Skeleton className="h-24 rounded-2xl" />
                ) : dueBills.length > 0 ? (
                  <ul className="space-y-3">
                    {dueBills.map((bill) => {
                      const days = differenceInCalendarDays(bill.due, today)
                      const overdue = days < 0
                      const when = overdue
                        ? `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`
                        : days === 0
                          ? 'Due today'
                          : `In ${days} day${days === 1 ? '' : 's'}`
                      return (
                        <li key={bill.id} className="flex items-center gap-3">
                          <Slot><EnvelopeSprite state={envelopeState({ type: bill.income ? 'income' : 'bill', settled: false, dueDays: days })} className="h-7 w-auto" /></Slot>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-base leading-tight text-foreground">{bill.name}</span>
                            <span className={`block text-xs ${overdue ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>{format(bill.due, 'MMM d')}, {when.toLowerCase()}</span>
                          </span>
                          <span className={`text-base tabular-nums ${bill.income ? 'text-success' : 'text-foreground'}`}>{bill.income ? '+' : ''}{money(bill.amount)}</span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="py-4 text-center text-sm text-muted-foreground">Nothing due soon. Bills you add will show up here.</p>
                )}
              </Card>
    ),
    owedToYou: (
      <Card>
        <Plate title="Owed to you" icon="bridge" to="/debts" linkLabel="Open" />
        {obligationsLoading ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : owedPeople.length > 0 ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {owedPeople.length} {owedPeople.length === 1 ? 'person owes' : 'people owe'} you{' '}
              <span className="font-semibold text-foreground">{money(owedTotal)}</span>
            </p>
            <ul className="space-y-3">
              {owedPeople.slice(0, 4).map((person) => (
                <li key={person.name} className="flex items-center gap-3">
                  <Slot className="place-items-end justify-items-center overflow-hidden"><PersonSprite name={person.name} className="-mb-0.5 h-9 w-auto" /></Slot>
                  <span className="min-w-0 flex-1 truncate text-base text-foreground">{person.name}</span>
                  <span className="text-base tabular-nums text-foreground">{money(person.remaining)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">Nobody owes you right now.</p>
        )}
      </Card>
    ),
    crypto:
      coinHoldings.length === 0 ? null : (
        <Card>
          <Plate title="Crypto" icon="plant" to="/investments" linkLabel="Open" />
          {coinsLoading ? (
            <Skeleton className="h-24 rounded-2xl" />
          ) : (
            <>
              <p className="text-3xl leading-none tabular-nums text-foreground">{money(coinTotal)}</p>
              <ul className="mt-4 space-y-3">
                {coinHoldings.map((h) => {
                  const live = coinLive[h.id]
                  return (
                    <li key={h.id} className="flex items-center gap-3">
                      <InstitutionLogo src={coinLogoSrc(h.coinId, h.coinSymbol)} fallbackLabel={coinLabel(h.coinId, h.coinSymbol)} className="game-slot size-11" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base leading-tight text-foreground">{h.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatCoinQuantity(Number(h.quantity))} {coinLabel(h.coinId, h.coinSymbol)}
                          {live?.stale && <> · {priceAsOf(live.at)}</>}
                          {live?.change24h != null && !live.stale && (
                            <span className={live.change24h >= 0 ? 'text-success' : 'text-destructive'}>
                              {' '}
                              · {live.change24h >= 0 ? '+' : ''}
                              {live.change24h.toFixed(2)}%
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="text-base tabular-nums text-foreground">{money(live ? live.value : Number(h.currentValue) || 0)}</span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Card>
      ),
    latestActivity: (
      <Card className="order-6 lg:order-none">
        <Plate title="Weekly spending" icon="map" to="/transactions" />
        <WeeklySpendingHeatmap money={money} />
      </Card>
    ),
    quickActions: (
                    <Card className="hidden lg:block">
                <Plate title="Quick actions" icon="signpost" />
                <div className="grid grid-cols-2 gap-3">
                  {SHORTCUTS.map(({ label, hint, href, icon: Icon }) => (
                    <Link
                      key={href}
                      to={href}
                      className="group flex items-center gap-3 rounded-2xl border border-border bg-secondary/40 p-3 transition-colors hover:border-primary/50 hover:bg-primary/5"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground">{label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </Card>
    ),
  }

  const { order, hidden } = useHomeWidgets()
  const visibleWidgets = resolveOrder(order).filter((id) => !hidden.includes(id))
  // Widgets with nothing to show (no crypto, nothing to sort) render null; skip them so the desktop
  // columns stay balanced.
  const shownWidgets = visibleWidgets.filter((id) => widgetNodes[id] != null)
  const isWide = useIsWide()

  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 lg:px-8">
          {/* Greeting */}
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {format(today, 'EEEE, MMMM d')}
            </p>
            <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
              {greetingFor(today)}, <span className="text-primary">{firstName}</span>
            </h1>
          </div>

          <div className="mt-5">
            {/* Fico + balance */}
            <div>
              <FicoBalanceCard
                  note={note}
                  balance={money(totalBalance)}
                  income={money(income)}
                  expenses={money(expenses)}
                  statsLoading={statsLoading}
                  balanceLoading={walletsLoading}
                  noteLoading={statsLoading || categoriesLoading}
                  period={period}
                  onPeriodChange={setPeriod}
                  showAmounts={showAmounts}
                  onToggleAmounts={toggleAmounts}
                  scene={homeScene}
                />
              {/* A new account: one big button straight to the number pad. The navbar opens quick-add
                  from ?add=expense (the same path the app-icon shortcut uses). */}
              {!transactionsLoading && transactions.length === 0 && (
                <button
                  type="button"
                  onClick={() => history.replace('/dashboard?add=expense')}
                  className="mt-3 flex w-full items-center gap-4 rounded-3xl bg-primary px-5 py-4 text-left text-primary-foreground shadow-ios transition-transform active:scale-[0.98] motion-reduce:transition-none"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-foreground/15">
                    <Plus className="h-7 w-7" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold">Add expense</span>
                    <span className="block text-sm opacity-85">Type the amount and save. That&apos;s it.</span>
                  </span>
                </button>
              )}
              <nav aria-label="Shortcuts" className="-mx-1 mt-3 flex gap-2 lg:hidden overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {SHORTCUTS.map(({ label, href, icon: Icon }) => (
                    <Link
                      key={href}
                      to={href}
                      className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-ios transition-colors hover:border-primary/50"
                    >
                      <Icon className="h-4 w-4 text-primary" />
                      {label}
                    </Link>
                  ))}
                </nav>
            </div>

            {backendHasBills && <PaydayCard money={money} safe={safeResult} />}

            {isWide ? (
              // Two columns that each stack on their own, so a tall card (the heatmap) doesn't leave a
              // gap beside it the way grid rows did. Widgets alternate left/right in the chosen order.
              <div className="mt-4 grid grid-cols-[repeat(2,minmax(0,1fr))] items-start gap-4">
                {[0, 1].map((column) => (
                  <div key={column} className="flex min-w-0 flex-col gap-4">
                    {shownWidgets
                      .filter((_, index) => index % 2 === column)
                      .map((id) => (
                        <Fragment key={id}>{widgetNodes[id]}</Fragment>
                      ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4">
                {shownWidgets.map((id) => (
                  <Fragment key={id}>{widgetNodes[id]}</Fragment>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setCustomizeOpen(true)}
              className="mx-auto mt-5 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-muted-foreground shadow-ios transition-colors hover:text-foreground"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Customize Home
            </button>
          </div>
        </main>
      </IonContent>
      <CustomizeWidgetsSheet open={customizeOpen} onClose={() => setCustomizeOpen(false)} />
      {backendHasBills && inboxOpen && <TriageInbox open={inboxOpen} onClose={() => setInboxOpen(false)} />}
    </IonPage>
  )
}
