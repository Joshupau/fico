// Quick-add lists the categories someone uses most first (utils/category-order.ts).
import { orderByUse } from '../utils/category-order'

let failures = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(detail))
  if (!ok) failures++
}
const cats = [{ _id: 'bills', name: 'Bills' }, { _id: 'clothing', name: 'Clothing' }, { _id: 'food', name: 'Food' }, { _id: 'transport', name: 'Transport' }]
const names = (list: { name: string }[]) => list.map((c) => c.name).join(',')

check('no history keeps the list as it is', orderByUse(cats, []) === cats)
const tx = [{ categoryId: 'food' }, { categoryId: 'food' }, { category: { _id: 'transport' } }, { category_id: 'food' }, { categoryId: null }]
check('most used first, unused keep their order', names(orderByUse(cats, tx)) === 'Food,Transport,Bills,Clothing', names(orderByUse(cats, tx)))
check('ties keep the list order', names(orderByUse(cats, [{ categoryId: 'transport' }, { categoryId: 'bills' }])) === 'Bills,Transport,Clothing,Food')
check('does not change the original list', names(cats) === 'Bills,Clothing,Food,Transport')

console.log(failures ? `${failures} FAILURES` : 'ALL PASSED')
process.exit(failures ? 1 : 0)
