// Starter budgets and goals for the one-tap template cards (components/ui/template-picker.tsx).
// Every suggested amount comes from the user's own spending: nothing here is a made-up number.
// Without enough history a template either asks for the amount itself or isn't offered.

/** Months of history the averages look back over (whole calendar months before this one). */
export const LOOKBACK_MONTHS = 3

type Tx = {
  amount?: number | string | null
  type?: string | null
  date?: string | null
  categoryId?: string | null
  excludeFromBaseline?: boolean | null
  status?: string | null
}

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`

/** Whole months before `today` that the averages cover: [start, end). */
export function lookbackWindow(today: Date, months = LOOKBACK_MONTHS) {
  return {
    start: new Date(today.getFullYear(), today.getMonth() - months, 1),
    end: new Date(today.getFullYear(), today.getMonth(), 1),
  }
}

/**
 * Usual monthly spending, overall and per category, from completed expenses in the last whole
 * months. One-offs marked "leave out of baseline" don't count. The divisor is the number of months
 * since the first expense in the window, so a two-month-old account isn't averaged over three.
 */
export function monthlySpending(transactions: Tx[], today: Date, months = LOOKBACK_MONTHS) {
  const { start, end } = lookbackWindow(today, months)
  const byCategory = new Map<string, number>()
  const seenMonths = new Set<string>()
  let total = 0
  let first: Date | null = null
  for (const t of transactions) {
    if (t.type !== 'expense' || t.excludeFromBaseline || (t.status && t.status !== 'completed') || !t.date) continue
    const d = new Date(t.date)
    if (Number.isNaN(d.getTime()) || d < start || d >= end) continue
    const amount = Number(t.amount) || 0
    if (amount <= 0) continue
    total += amount
    seenMonths.add(monthKey(d))
    if (!first || d < first) first = d
    if (t.categoryId) byCategory.set(t.categoryId, (byCategory.get(t.categoryId) ?? 0) + amount)
  }
  const monthsCovered = first ? (end.getFullYear() - first.getFullYear()) * 12 + end.getMonth() - first.getMonth() : 0
  const divisor = Math.max(1, monthsCovered)
  const perCategory = [...byCategory.entries()]
    .map(([categoryId, sum]) => ({ categoryId, monthly: sum / divisor }))
    .sort((a, b) => b.monthly - a.monthly)
  return { monthly: total / divisor, perCategory, monthsCovered: seenMonths.size ? monthsCovered : 0 }
}

/** Rounded up to a tidy figure: to 100 under 10,000, else to 500. */
export function tidyAmount(value: number) {
  if (value <= 0) return 0
  const step = value < 10_000 ? 100 : 500
  return Math.ceil(value / step) * step
}

type Budget = { categoryIds?: string[] | null; categoryId?: string | null; status?: string | null }

export interface BudgetTemplate {
  categoryId: string
  /** Usual monthly spending in that category. */
  monthly: number
  /** The budget it would create: the usual amount, tidied up. */
  amount: number
}

/**
 * One monthly budget per category the user spends the most on, skipping categories an active
 * budget already covers. Categories under 1% of the total are left out: too small to plan for.
 */
export function budgetTemplates(transactions: Tx[], budgets: Budget[], today: Date, limit = 6): BudgetTemplate[] {
  const { monthly, perCategory } = monthlySpending(transactions, today)
  const covered = new Set(
    budgets.filter((b) => !b.status || b.status === 'active').flatMap((b) => b.categoryIds?.length ? b.categoryIds : b.categoryId ? [b.categoryId] : [])
  )
  return perCategory
    .filter((c) => !covered.has(c.categoryId) && c.monthly >= monthly * 0.01)
    .slice(0, limit)
    .map((c) => ({ ...c, amount: tidyAmount(c.monthly) }))
}

export interface GoalTemplate {
  id: string
  emoji: string
  name: string
  /** One short line for the card. */
  hint: string
  /** Set when the amount follows from the user's spending; otherwise the sheet asks for it. */
  targetAmount: number | null
  /** How the amount was worked out, for the preview. */
  basis?: string
}

/** The emergency fund covers this many months of usual spending. */
export const EMERGENCY_MONTHS = 3

export function goalTemplates(transactions: Tx[], today: Date, existingNames: string[]): GoalTemplate[] {
  const { monthly, monthsCovered } = monthlySpending(transactions, today)
  const have = new Set(existingNames.map((n) => n.trim().toLowerCase()))
  const emergency = monthsCovered > 0 && monthly > 0 ? tidyAmount(monthly * EMERGENCY_MONTHS) : null
  const list: GoalTemplate[] = [
    {
      id: 'emergency',
      emoji: '🛟',
      name: 'Emergency fund',
      hint: emergency ? `${EMERGENCY_MONTHS} months of your usual spending` : 'For job loss, repairs or a hospital bill',
      targetAmount: emergency,
      basis: emergency ? `Your usual spending over the last ${monthsCovered} month${monthsCovered === 1 ? '' : 's'}, times ${EMERGENCY_MONTHS}.` : undefined,
    },
    { id: 'travel', emoji: '✈️', name: 'Travel', hint: 'A trip you are planning', targetAmount: null },
    { id: 'gadget', emoji: '📱', name: 'New phone or laptop', hint: 'Buy it in cash, not in installments', targetAmount: null },
    { id: 'move', emoji: '🏠', name: 'Moving fund', hint: 'Deposit, advance rent and the move itself', targetAmount: null },
    { id: 'christmas', emoji: '🎄', name: 'Christmas fund', hint: 'Gifts, Noche Buena and travel home', targetAmount: null },
  ]
  // "My emergency fund" or "Emergency fund 2027" counts as having one too.
  const owned = (name: string) => [...have].some((n) => n.includes(name.toLowerCase()))
  return list.filter((g) => !owned(g.name))
}
