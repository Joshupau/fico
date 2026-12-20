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

/* eslint-disable @typescript-eslint/no-explicit-any */
const asList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.budgets) ? data.budgets : [])
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Budgets page: a monthly budget for each category you spend the most on, sized from your own spending. */
export function BudgetTemplates() {
  const today = useMemo(() => new Date(), [])
  const range = useMemo(() => lookbackWindow(today), [today])
  const [hidden] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  const { currency } = useSettingsStore()
  const [addingId, setAddingId] = useState<string | null>(null)
  const [added, setAdded] = useState<string[]>([])
  const createBudget = useCreateBudget()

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
      status: added.includes(t.categoryId) ? 'added' : 'ready',
      preview: (
        <div className="space-y-1.5">
          <p className="text-foreground">
            You usually spend {money(t.monthly)} a month here (last {monthsCovered} month{monthsCovered === 1 ? '' : 's'}).
          </p>
          <p>Adds a monthly budget of {money(t.amount)} that alerts you at 80%. You can change it any time.</p>
        </div>
      ),
    }))

  if (isLoading || items.length === 0) return null

  const add = (categoryId: string) => {
    const t = templates.find((x) => x.categoryId === categoryId)
    const name = nameOf(categoryId)
    if (!t || !name) return
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    setAddingId(categoryId)
    createBudget.mutate(
      { name, amount: t.amount, period: 'monthly', categoryIds: [categoryId], startDate: start.toISOString(), endDate: end.toISOString(), alertThreshold: 80 },
      {
        onSuccess: () => {
          setAdded((ids) => [...ids, categoryId])
          toast.success(`${name} budget added`)
        },
        onSettled: () => setAddingId(null),
      }
    )
  }

  return (
    <section className="mt-8" aria-labelledby="budget-templates-heading">
      <h2 id="budget-templates-heading" className="text-sm font-semibold text-foreground">Suggested budgets</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">Sized from what you usually spend. One tap adds one.</p>
      <TemplatePicker items={items} onAdd={add} addingId={addingId} />
    </section>
  )
}
