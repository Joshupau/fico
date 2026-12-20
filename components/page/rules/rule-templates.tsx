'use client'

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { TemplatePicker, type TemplateItem } from '@/components/ui/template-picker'
import { useListCategories } from '@/queries/user/category/categories'
import { useListTransactions } from '@/queries/user/transaction/transaction'
import { useCreateRules } from '@/queries/user/rule/rules'
import { RULE_TEMPLATES, missingValues, previewTemplate, templateCategory } from '@/utils/rule-templates'
import type { Rule } from '@/utils/rules'

/* eslint-disable @typescript-eslint/no-explicit-any */
const asList = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [])
/* eslint-enable @typescript-eslint/no-explicit-any */

/** How many recent transactions the previews look through. */
const PREVIEW_WINDOW = 500

const listNames = (values: string[]) => {
  const shown = values.slice(0, 3).join(', ')
  return values.length > 3 ? `${shown} +${values.length - 3}` : shown
}

/** Manage > Rules: ready-made rules for common PH merchants, one tap each, with a preview. */
export function RuleTemplates({ rules }: { rules: Rule[] }) {
  const [addingId, setAddingId] = useState<string | null>(null)
  const createRules = useCreateRules()
  const { data: categoriesResponse } = useListCategories({ limit: '200' })
  const { data: transactionsResponse, isLoading: txLoading } = useListTransactions({ limit: String(PREVIEW_WINDOW) })

  const categories = useMemo(() => asList(categoriesResponse?.data), [categoriesResponse])
  const transactions = useMemo(() => asList(transactionsResponse?.data), [transactionsResponse])

  const items = useMemo<TemplateItem[]>(
    () =>
      RULE_TEMPLATES.map((t) => {
        const category = templateCategory(t, categories)
        const categoryId = category ? String(category._id ?? category.id) : null
        const missing = missingValues(t, rules)
        const { matches, alreadyThere } = previewTemplate(t, transactions, categoryId)
        const categoryName = category?.name ?? t.categoryName
        const preview = (
          <div className="space-y-2">
            {txLoading ? (
              <p>Checking your recent transactions…</p>
            ) : matches.length > 0 ? (
              <>
                <p className="text-foreground">
                  Would have caught {matches.length} of your last {transactions.length} transactions
                  {alreadyThere > 0 ? `, ${alreadyThere} already in ${categoryName}` : ''}.
                </p>
                <ul className="space-y-0.5">
                  {matches.slice(0, 3).map((m) => (
                    <li key={String(m.id)} className="truncate">“{m.description}”</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>None of your recent transactions match yet. It fills in new ones from now on.</p>
            )}
            {missing.length > 0 && (
              <p>
                Adds {missing.length} rule{missing.length === 1 ? '' : 's'}: description contains {missing.map((v) => `“${v}”`).join(', ')} → {categoryName}.
              </p>
            )}
            <p className="text-xs">Saved transactions stay as they are. You can edit or turn off each rule later.</p>
          </div>
        )
        return {
          id: t.id,
          emoji: t.emoji,
          title: t.title,
          subtitle: `${listNames(t.values)} → ${categoryName}`,
          status: !category ? 'unavailable' : missing.length === 0 ? 'added' : 'ready',
          unavailableReason: `No ${t.categoryName} category`,
          preview,
        }
      }),
    [categories, rules, transactions, txLoading]
  )

  const add = (id: string) => {
    const t = RULE_TEMPLATES.find((x) => x.id === id)
    const category = t && templateCategory(t, categories)
    if (!t || !category) return
    const values = missingValues(t, rules)
    setAddingId(id)
    createRules.mutate(
      values.map((matchValue) => ({
        matchField: 'description',
        matchOp: 'contains',
        matchValue,
        matchType: t.matchType,
        setCategoryId: String(category._id ?? category.id),
        setTags: [],
        setWalletId: null,
        enabled: true,
      })),
      {
        onSuccess: () => toast.success(`${t.title}: ${values.length} rule${values.length === 1 ? '' : 's'} added`),
        onSettled: () => setAddingId(null),
      }
    )
  }

  return <TemplatePicker items={items} onAdd={add} addingId={addingId} />
}
