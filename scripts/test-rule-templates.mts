// Ready-made rules (utils/rule-templates.ts): category lookup, no double-adding, preview counts,
// and that every template points at a key and default name migration 0077 really defines.
import { readFileSync } from 'node:fs'
import { RULE_TEMPLATES, missingValues, previewTemplate, templateCategory } from '../utils/rule-templates'
import { applyRules, type Rule } from '../utils/rules'

let failures = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(detail))
  if (!ok) failures++
}

const migration = readFileSync(new URL('../../fico-api/supabase/migrations/0077_category_keys_parents.sql', import.meta.url), 'utf8')
const defined = new Set([...migration.matchAll(/\('([a-z_]+)', '([^']+)', '(income|expense)'\)/g)].map((m) => `${m[1]}|${m[2]}|${m[3]}`))
const wrong = RULE_TEMPLATES.filter((t) => !defined.has(`${t.categoryKey}|${t.categoryName}|${t.matchType}`)).map((t) => t.id)
check('every template uses a key, name and type from 0077', wrong.length === 0, wrong)
check('template ids are unique', new Set(RULE_TEMPLATES.map((t) => t.id)).size === RULE_TEMPLATES.length)

const categories = [
  { id: 'c-food', name: 'Eats', type: 'expense', key: 'food' }, // renamed by the user: found by key
  { id: 'c-tr', name: 'Transportation', type: 'expense', key: null }, // before 0077: found by name
  { id: 'c-inc', name: 'Food & Dining', type: 'income', key: null }, // wrong type: never used
]
const fastFood = RULE_TEMPLATES.find((t) => t.id === 'fast-food')!
const rides = RULE_TEMPLATES.find((t) => t.id === 'rides')!
const delivery = RULE_TEMPLATES.find((t) => t.id === 'food-delivery')!
const salary = RULE_TEMPLATES.find((t) => t.id === 'salary')!
check('category found by key after a rename', templateCategory(fastFood, categories)?.id === 'c-food')
check('category found by default name before keys', templateCategory(rides, categories)?.id === 'c-tr')
check('no category of that type: none', templateCategory(salary, categories) === null)

const rule = (matchValue: string, over: Partial<Rule> = {}): Rule => ({
  id: matchValue, position: 1, matchField: 'description', matchOp: 'contains', matchValue, matchType: 'expense',
  setCategoryId: 'x', setTags: [], setWalletId: null, enabled: true, ...over,
})
const missing = missingValues(fastFood, [rule('  JOLLIBEE '), rule('kfc', { matchOp: 'equals' })])
check('values already ruled are skipped (case and spaces ignored)', !missing.includes('jollibee') && missing.includes('kfc'), missing)
check('all present: nothing missing', missingValues(salary, [rule('salary'), rule('payroll')]).length === 0)

const tx = [
  { id: '1', description: 'JOLLIBEE SM NORTH', type: 'expense', categoryId: 'c-food' },
  { id: '2', description: 'Mang Inasal', type: 'expense', categoryId: null },
  { id: '3', description: 'GrabFood order', type: 'expense', categoryId: null },
  { id: '4', description: 'jollibee refund', type: 'income', categoryId: null },
  { id: '5', description: null, type: 'expense', categoryId: null },
]
const p = previewTemplate(fastFood, tx, 'c-food')
check('preview counts matching expenses only', p.matches.map((m) => m.id).join() === '1,2', p.matches.map((m) => m.id))
check('preview counts those already in the category', p.alreadyThere === 1)
check('rides template does not catch GrabFood', previewTemplate(rides, tx, 'c-tr').matches.length === 0)
check('food delivery catches GrabFood', previewTemplate(delivery, tx, 'c-food').matches.map((m) => m.id).join() === '3')

// The rules a template adds behave like any rule: GrabFood goes to food even with rides added first.
const added = [...rides.values.map((v, i) => rule(v, { position: i, setCategoryId: 'c-tr' })), ...delivery.values.map((v, i) => rule(v, { position: 10 + i, setCategoryId: 'c-food' }))]
check('rides added first still leave GrabFood to food', applyRules(added, { description: 'GrabFood order', type: 'expense' }).categoryId === 'c-food')
check('a GrabCar ride goes to transport', applyRules(added, { description: 'GRABCAR trip', type: 'expense' }).categoryId === 'c-tr')

console.log(failures ? `${failures} FAILURES` : 'ALL PASSED')
process.exit(failures ? 1 : 0)
