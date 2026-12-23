import { useMemo } from 'react'
import { asGoalWallets, goalProgress } from '@/components/page/goals/goal-progress'
import { useSafeToSpendInputs } from '@/hooks/use-safe-to-spend'
import { useListBudgets } from '@/queries/user/budget/budgets'
import { useListGoals } from '@/queries/user/goal/goals'
import { useListInvestments } from '@/queries/user/investment/investments'
import { useListObligations } from '@/queries/user/obligation/obligations'
import { useListWishlist } from '@/queries/user/wishlist/wishlist'
import { affordable, gainPctOf, growthFor } from '@/utils/page-scenes'
import { safeToSpend } from '@/utils/safe-to-spend'
import type { WorldFacts } from '@/utils/world'

const listOf = (data: any): any[] => (Array.isArray(data) ? data : (data?.items ?? []))
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** What the houses of the world show, from the same data their pages use. Anything not loaded stays null. */
export function useWorldFacts(): WorldFacts {
  const { inputs, wallets, loading } = useSafeToSpendInputs()
  const { data: wishes } = useListWishlist()
  const { data: investments } = useListInvestments({ limit: '100' })
  const { data: goals } = useListGoals()
  const { data: debts } = useListObligations({ limit: '100' })
  const { data: budgets } = useListBudgets({ page: '0', limit: '100' })

  return useMemo(() => {
    const safe = inputs ? safeToSpend(inputs) : null
    const wanted = wishes?.filter((w) => w.status === 'wanted')
    const held = investments ? listOf(investments.data).filter((i) => i.status !== 'sold') : null
    const goalWallets = asGoalWallets(wallets)
    const open = goals && !loading ? (goals.data ?? []).map((g) => goalProgress(g, goalWallets)).filter((p) => !p.reached) : null
    const owed = debts ? listOf(debts.data).filter((o) => o.direction === 'debt' && o.status !== 'settled' && o.status !== 'archived') : null
    return {
      wallets: loading ? null : wallets.filter((w) => w.status !== 'archived').length,
      wishes: wanted?.length ?? null,
      fits: wanted && safe ? wanted.filter((w) => affordable(w.price, safe.usable)?.fits).length : null,
      billsDue: safe ? safe.billsDue.length : null,
      plants: held?.map((i) => ({ type: i.type, growth: growthFor(gainPctOf(Number(i.principalAmount) || 0, Number(i.currentValue) || 0, Number(i.dividendsReceived) || 0), false) })) ?? null,
      goals: open?.length ?? null,
      goalPct: open ? avg(open.map((p) => p.pct)) : null,
      debts: owed?.length ?? null,
      debtPct: owed
        ? avg(
            owed.map((o) => {
              const total = Number(o.totalWithInterest ?? o.principalAmount) || 0
              return total > 0 ? Math.min(100, Math.max(0, ((total - (Number(o.remainingBalance) || 0)) / total) * 100)) : 0
            })
          )
        : null,
      budgets: budgets ? listOf(budgets.data).filter((b) => b.status !== 'archived').length : null,
    }
  }, [inputs, wallets, loading, wishes, investments, goals, debts, budgets])
}
