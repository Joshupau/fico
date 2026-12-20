// Ready-made rules, added in one tap from Manage > Rules. Each template points at a main category by
// its fixed key (migration 0077), so it finds the right category whatever the user renamed it to.
// Before 0077 is on the server the category is found by its default name instead.

import { normalize, type Rule } from './rules'

export interface RuleTemplate {
  id: string
  emoji: string
  title: string
  /** Main category key, and the default name used when keys aren't there yet. */
  categoryKey: string
  categoryName: string
  matchType: 'expense' | 'income'
  /** Each becomes one "description contains …" rule. */
  values: string[]
}

// Values are matched with "contains", so keep them specific: "grab" alone would also catch GrabFood,
// which is why rides list grabcar and food delivery lists grabfood.
export const RULE_TEMPLATES: RuleTemplate[] = [
  { id: 'fast-food', emoji: '🍔', title: 'Fast food', categoryKey: 'food', categoryName: 'Food & Dining', matchType: 'expense', values: ['jollibee', 'mcdonald', 'mang inasal', 'chowking', 'kfc', 'greenwich'] },
  { id: 'food-delivery', emoji: '🛵', title: 'Food delivery', categoryKey: 'food', categoryName: 'Food & Dining', matchType: 'expense', values: ['foodpanda', 'grabfood', 'grab food'] },
  { id: 'coffee', emoji: '☕', title: 'Coffee shops', categoryKey: 'food', categoryName: 'Food & Dining', matchType: 'expense', values: ['starbucks', 'coffee bean', "bo's coffee", 'tim hortons'] },
  { id: 'groceries', emoji: '🛒', title: 'Supermarkets', categoryKey: 'groceries', categoryName: 'Groceries', matchType: 'expense', values: ['puregold', 'sm supermarket', 'savemore', 'robinsons supermarket', 'landers', 's&r'] },
  { id: 'rides', emoji: '🚕', title: 'Rides', categoryKey: 'transport', categoryName: 'Transportation', matchType: 'expense', values: ['angkas', 'joyride', 'grabcar', 'grab car', 'move it'] },
  { id: 'fuel', emoji: '⛽', title: 'Fuel', categoryKey: 'transport', categoryName: 'Transportation', matchType: 'expense', values: ['petron', 'shell', 'caltex', 'seaoil', 'cleanfuel'] },
  { id: 'tolls', emoji: '🛣️', title: 'Tolls and train cards', categoryKey: 'transport', categoryName: 'Transportation', matchType: 'expense', values: ['autosweep', 'easytrip', 'beep'] },
  { id: 'utilities', emoji: '💡', title: 'Power, water, internet', categoryKey: 'bills', categoryName: 'Bills & Utilities', matchType: 'expense', values: ['meralco', 'maynilad', 'manila water', 'pldt', 'converge'] },
  { id: 'streaming', emoji: '🎬', title: 'Streaming', categoryKey: 'subscriptions', categoryName: 'Subscription', matchType: 'expense', values: ['netflix', 'spotify', 'youtube premium', 'disney', 'viu'] },
  { id: 'online-shops', emoji: '📦', title: 'Online shops', categoryKey: 'shopping', categoryName: 'Shopping', matchType: 'expense', values: ['shopee', 'lazada', 'zalora', 'tiktok shop'] },
  { id: 'pharmacy', emoji: '💊', title: 'Pharmacies', categoryKey: 'health', categoryName: 'Healthcare', matchType: 'expense', values: ['mercury drug', 'southstar', 'generics pharmacy', 'rose pharmacy'] },
  { id: 'salary', emoji: '💼', title: 'Salary', categoryKey: 'salary', categoryName: 'Salary', matchType: 'income', values: ['salary', 'payroll'] },
  { id: 'interest', emoji: '🏦', title: 'Bank interest', categoryKey: 'investment', categoryName: 'Investment', matchType: 'income', values: ['interest'] },
]

type CategoryRow = { id?: string; _id?: string; name?: string; type?: string; key?: string | null }

/** The category a template fills in: by key, else by default name; null when the user has neither. */
export function templateCategory<T extends CategoryRow>(template: RuleTemplate, categories: T[]): T | null {
  const sameType = categories.filter((c) => c.type === template.matchType)
  return (
    sameType.find((c) => c.key === template.categoryKey) ??
    sameType.find((c) => normalize(c.name) === normalize(template.categoryName)) ??
    null
  )
}

/** Values the user has no rule for yet (same text, "contains"), so adding twice changes nothing. */
export function missingValues(template: RuleTemplate, rules: Rule[]): string[] {
  const have = new Set(rules.filter((r) => r.matchField === 'description' && r.matchOp === 'contains').map((r) => normalize(r.matchValue)))
  return template.values.filter((v) => !have.has(normalize(v)))
}

type TxRow = { id?: string; description?: string | null; type?: string | null; categoryId?: string | null }

export interface TemplatePreview<T extends TxRow> {
  /** Past transactions the template's rules would have matched. */
  matches: T[]
  /** Of those, how many already sit in the template's category. */
  alreadyThere: number
}

/**
 * What the template would have caught in the given transactions. Rules only fill in new
 * transactions, so this is a preview: nothing already saved changes.
 */
export function previewTemplate<T extends TxRow>(template: RuleTemplate, transactions: T[], categoryId: string | null): TemplatePreview<T> {
  const needles = template.values.map(normalize)
  const matches = transactions.filter((t) => {
    if (t.type !== template.matchType) return false
    const hay = normalize(t.description)
    return !!hay && needles.some((n) => hay.includes(n))
  })
  return { matches, alreadyThere: categoryId ? matches.filter((t) => t.categoryId === categoryId).length : 0 }
}
