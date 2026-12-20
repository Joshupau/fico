// Main / sub category grouping used by the Categories page and every picker (migration 0077).
import { groupCategories, hasMainCategories, pickerOrder, unplacedCategories } from '../lib/category-groups'

let failures = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(detail))
  if (!ok) failures++
}

const food = { id: 'm1', name: 'Food & Dining', type: 'expense', key: 'food', parentId: null }
const shop = { id: 'm2', name: 'Shopping', type: 'expense', key: 'shopping', parentId: null }
const snacks = { id: 's1', name: 'Snacks', type: 'expense', key: null, parentId: 'm1' }
const coffee = { id: 's2', name: 'Coffee', type: 'expense', key: null, parentId: 'm1' }
const gadget = { id: 's3', name: 'Gadgets', type: 'expense', key: null, parentId: 'm2' }
const loose = { id: 'u1', name: 'Work Expense', type: 'expense', key: null, parentId: null }
const orphan = { id: 'u2', name: 'Orphan', type: 'expense', key: null, parentId: 'hidden-main' }

const list = [snacks, loose, shop, gadget, orphan, food, coffee]
const order = pickerOrder(list).map((c) => c.name)
check('picker order: mains by name, subs after their main, loose last', JSON.stringify(order) === JSON.stringify(['Food & Dining', 'Coffee', 'Snacks', 'Shopping', 'Gadgets', 'Orphan', 'Work Expense']), order)
check('nothing lost or duplicated', pickerOrder(list).length === list.length)

const groups = groupCategories(list)
check('one group per main plus the loose group', groups.length === 3 && groups[2].main === null)
check('sub whose main is hidden counts as loose', groups[2].subs.some((c) => c.id === 'u2'))

const unplaced = unplacedCategories(list).map((c) => c.id)
check('unplaced: own categories with no parent only', JSON.stringify(unplaced) === JSON.stringify(['u1']), unplaced)

// Before 0077 reaches the server no row has a key: lists stay as they came.
const legacy = [{ id: 'b', name: 'B' }, { id: 'a', name: 'A' }]
check('no mains: order untouched', pickerOrder(legacy).map((c) => c.id).join() === 'b,a')
check('no mains: nothing to place', unplacedCategories(legacy).length === 0 && !hasMainCategories(legacy))

console.log(failures ? `${failures} FAILURES` : 'ALL PASSED')
process.exit(failures ? 1 : 0)
