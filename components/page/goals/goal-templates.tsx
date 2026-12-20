'use client'

import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { TemplatePicker, type TemplateItem } from '@/components/ui/template-picker'
import { useListTransactions } from '@/queries/user/transaction/transaction'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'
import { goalTemplates, lookbackWindow, type GoalTemplate } from '@/utils/plan-templates'

/* eslint-disable @typescript-eslint/no-explicit-any */
const asList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [])
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Goals page: common things people save for. A tap opens the goal form already filled in, so the
 * user still picks the wallets that hold the money (a goal tracks those wallets' balance).
 */
export function GoalTemplates({ existingNames, onPick }: { existingNames: string[]; onPick: (t: GoalTemplate) => void }) {
  const today = useMemo(() => new Date(), [])
  const range = useMemo(() => lookbackWindow(today), [today])
  const [hidden] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  const { currency } = useSettingsStore()
  const { data: txResponse, isLoading } = useListTransactions({
    type: 'expense',
    startDate: format(range.start, 'yyyy-MM-dd'),
    endDate: format(range.end, 'yyyy-MM-dd'), // the 1st of this month; the averages drop anything from it
    limit: '1000',
  })
  const transactions = useMemo(() => asList(txResponse?.data), [txResponse])
  const templates = useMemo(() => goalTemplates(transactions, today, existingNames), [transactions, today, existingNames])
  if (isLoading || templates.length === 0) return null

  const items = templates.map<TemplateItem>((t) => ({
    id: t.id,
    emoji: t.emoji,
    title: t.name,
    subtitle: t.targetAmount ? `${formatMoney(t.targetAmount, currency, hidden)} · ${t.hint}` : t.hint,
    status: 'ready',
    actionLabel: 'Set up',
    preview: (
      <div className="space-y-1.5">
        {t.basis && <p className="text-foreground">{t.basis}</p>}
        <p>{t.targetAmount ? 'Opens the goal form with this amount filled in.' : 'Opens the goal form with the name filled in. You set the amount.'} Pick the wallets that hold the money, then save.</p>
      </div>
    ),
  }))

  return (
    <section className="mt-8" aria-labelledby="goal-templates-heading">
      <h2 id="goal-templates-heading" className="text-sm font-semibold text-foreground">Common goals</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">Start from one of these and change anything you like.</p>
      <TemplatePicker items={items} onAdd={(id) => { const t = templates.find((x) => x.id === id); if (t) onPick(t) }} />
    </section>
  )
}
