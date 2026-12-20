'use client'

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { TemplatePicker, type TemplateItem } from '@/components/ui/template-picker'
import { useCreateBudget, useListBudgets } from '@/queries/user/budget/budgets'
import { useListCategories } from '@/queries/user/category/categories'
import { useListTransactions } from '@/queries/user/transaction/transaction'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { budgetTemplates, lookbackWindow, monthlySpending } from '@/utils/plan-templates'
import { useSetBudgetGroup } from '@/queries/user/budget-plan/budget-plans'
import type { BudgetPlan } from '@/types/budget-plan'

/* eslint-disable @typescript-eslint/no-explicit-any */
const asList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.budgets) ? data.budgets : [])
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Budgets page: a monthly budget for each category you spend the most on, sized from your own spending.
 *
 * Budgets live inside plans, so with plans on (`plans` given) a new budget goes straight into the first
 * spending group of the first active plan, and nothing is offered until a plan exists. A budget made
 * outside a plan would only land in the "isn't in a plan" warning. `plans` is null on accounts the
 * plans update hasn't reached, where budgets stand alone.
 */
export function BudgetTemplates({ plans }: { plans: BudgetPlan[] | null }) {
  const today = useMemo(() => new Date(), [])
  const range = useMemo(() => lookbackWindow(today), [today])
  const [hidden] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  const { currency } = useSettingsStore()
  const [addingId, setAddingId] = useState<string | null>(null)
  const [added, setAdded] = useState<string[]>([])
  const createBudget = useCreateBudget()
  const setGroup = useSetBudgetGroup()
  const target = useMemo(() => {
    if (!plans) return null
    for (const plan of [...plans].filter((p) => p.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder)) {
      const group = [...plan.groups].filter((g) => g.kind === 'spend').sort((a, b) => a.sortOrder - b.sortOrder)[0]
      if (group) return { groupId: group.id, label: `${plan.name} · ${group.name}` }
    }
    return undefined
  }, [plans])
  const needsPlan = target === undefined

  const { data: txResponse, isLoading } = useListTransactions({
    type: 'expense',
    startDate: format(range.start, 'yyyy-MM-dd'),
    endDate: format(range.end, 'yyyy-MM-dd'), // the 1st of this month; the averages drop anything from it
    limit: '1000',
  })
  const { data: budgetsResponse } = useListBudgets({ page: '0', limit: '100' })
  const { data: categoriesResponse } = useListCategories({ limit: '200' })

  const transactions = useMemo(() => asList(txResponse?.data), [txResponse])
  const budgets = useMemo(() => asList(budgetsResponse?.data), [budgetsResponse])
  const categories = useMemo(() => asList(categoriesResponse?.data), [categoriesResponse])
  const { monthsCovered } = useMemo(() => monthlySpending(transactions, today), [transactions, today])
  const templates = useMemo(() => budgetTemplates(transactions, budgets, today), [transactions, budgets, today])
  const money = (n: number) => formatMoney(n, currency, hidden)
  const nameOf = (id: string) => categories.find((c) => String(c._id ?? c.id) === id)?.name as string | undefined

  const items = templates
    .filter((t) => nameOf(t.categoryId))
    .map<TemplateItem>((t) => ({
      id: t.categoryId,
      emoji: categories.find((c) => String(c._id ?? c.id) === t.categoryId)?.icon || '💸',
      title: nameOf(t.categoryId)!,
      subtitle: `${money(t.amount)} a month`,
      status: added.includes(t.categoryId) ? 'added' : needsPlan ? 'unavailable' : 'ready',
      unavailableReason: needsPlan ? 'Make a plan first' : undefined,
      preview: (
        <div className="space-y-1.5">
          <p className="text-foreground">
            You usually spend {money(t.monthly)} a month here (last {monthsCovered} month{monthsCovered === 1 ? '' : 's'}).
          </p>
          <p>
            Adds a monthly budget of {money(t.amount)} that alerts you at 80%
            {target ? <> to {target.label}</> : null}. You can change or move it any time.
          </p>
        </div>
      ),
    }))

  // Without a plan there is nowhere to add these, and the plan card above is the one next step.
  if (isLoading || items.length === 0 || needsPlan) return null

  const add = (categoryId: string) => {
    const t = templates.find((x) => x.categoryId === categoryId)
    const name = nameOf(categoryId)
    if (!t || !name) return
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    if (needsPlan) return
    setAddingId(categoryId)
    void (async () => {
      try {
        const res = await createBudget.mutateAsync({ name, amount: t.amount, period: 'monthly', categoryIds: [categoryId], startDate: start.toISOString(), endDate: end.toISOString(), alertThreshold: 80 })
        const row = (res as { data?: { id?: string; _id?: string } })?.data
        const id = row?.id ?? row?._id
        if (target && id) await setGroup.mutateAsync({ budgetIds: [String(id)], groupId: target.groupId })
        setAdded((ids) => [...ids, categoryId])
        toast.success(target ? `${name} budget added to ${target.label}` : `${name} budget added`)
      } catch {
        // The query hooks already told the user.
      } finally {
        setAddingId(null)
      }
    })()
  }

  return (
    <section className="mt-8" aria-labelledby="budget-templates-heading">
      <h2 id="budget-templates-heading" className="text-sm font-semibold text-foreground">Suggested budgets</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">
        Sized from what you usually spend. One tap adds one.
      </p>
      <TemplatePicker items={items} onAdd={add} addingId={addingId} />
    </section>
  )
}
