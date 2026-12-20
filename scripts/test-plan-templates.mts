// Starter budgets and goals (utils/plan-templates.ts): amounts come only from the user's own spending.
import { budgetTemplates, goalTemplates, lookbackWindow, monthlySpending, tidyAmount } from '../utils/plan-templates'

let failures = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(detail))
  if (!ok) failures++
}

const today = new Date(2026, 11, 20) // 20 Dec 2026: window is Sep, Oct, Nov
const w = lookbackWindow(today)
check('window is the 3 whole months before this one', w.start.getMonth() === 8 && w.end.getMonth() === 11 && w.end.getDate() === 1)

const tx = (y: number, m: number, d: number, amount: number, categoryId: string | null, over: Record<string, unknown> = {}) => ({
  date: new Date(y, m, d, 12).toISOString(), amount, type: 'expense', categoryId, status: 'completed', ...over,
})
const rows = [
  tx(2026, 8, 5, 3000, 'food'), tx(2026, 9, 5, 3000, 'food'), tx(2026, 10, 5, 3000, 'food'),
  tx(2026, 9, 10, 1500, 'transport'),
  tx(2026, 10, 1, 50000, 'travel', { excludeFromBaseline: true }), // one-off: ignored
  tx(2026, 11, 2, 9999, 'food'), // this month: ignored
  tx(2026, 7, 30, 9999, 'food'), // before the window: ignored
  tx(2026, 10, 3, 9999, 'food', { type: 'income' }), // not an expense
  tx(2026, 10, 3, 9999, 'food', { status: 'pending' }), // not completed
  tx(2026, 10, 4, 30, 'tiny'),
]
const s = monthlySpending(rows, today)
check('3 months covered', s.monthsCovered === 3, s.monthsCovered)
check('usual monthly spending averages only counted expenses', Math.abs(s.monthly - (9000 + 1500 + 30) / 3) < 0.001, s.monthly)
check('food averages 3000 a month', s.perCategory[0].categoryId === 'food' && s.perCategory[0].monthly === 3000)

const young = monthlySpending([tx(2026, 10, 15, 2000, 'food')], today)
check('a newer account is averaged over the months it has', young.monthsCovered === 1 && young.monthly === 2000, young)
check('no history: nothing covered', monthlySpending([], today).monthsCovered === 0)

check('tidy rounds up to 100 under 10k', tidyAmount(3001) === 3100 && tidyAmount(3000) === 3000)
check('tidy rounds up to 500 from 10k', tidyAmount(10_001) === 10_500)
check('tidy of nothing is 0', tidyAmount(0) === 0)

const b = budgetTemplates(rows, [{ categoryIds: ['transport'], status: 'active' }], today)
check('categories already budgeted are skipped', !b.some((t) => t.categoryId === 'transport'), b)
check('tiny categories (under 1%) are skipped', !b.some((t) => t.categoryId === 'tiny'), b)
check('food budget is its usual amount', b[0]?.categoryId === 'food' && b[0].amount === 3000, b)
check('an archived budget does not hide a suggestion', budgetTemplates(rows, [{ categoryId: 'food', status: 'archived' }], today).some((t) => t.categoryId === 'food'))

const g = goalTemplates(rows, today, ['Travel'])
const ef = g.find((t) => t.id === 'emergency')
check('emergency fund is 3 months of usual spending, tidied', ef?.targetAmount === tidyAmount(((9000 + 1500 + 30) / 3) * 3), ef)
check('goals already named are not offered again', !g.some((t) => t.id === 'travel'))
check('a goal whose name contains the template name counts too', !goalTemplates(rows, today, ['Demo Emergency Fund 2027']).some((t) => t.id === 'emergency'))
check('other goals ask for the amount', g.filter((t) => t.id !== 'emergency').every((t) => t.targetAmount === null))
check('no history: emergency fund asks for the amount too', goalTemplates([], today, [])[0].targetAmount === null)

console.log(failures ? `${failures} FAILURES` : 'ALL PASSED')
process.exit(failures ? 1 : 0)
