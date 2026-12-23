// Made-up data for demo mode. Every name and amount is invented and meant to look invented:
// "Demo Bank", round-ish amounts, generic shops. Never copy real data in here.
import { recordingBuilder } from '../local/builder'
import type { LocalEngine } from '../local/engine'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Res = { data: any; error: any }

/** Fills an empty demo database: wallets, three months of transactions, a budget, goals and bills. */
export async function seedDemo(engine: LocalEngine, today = new Date()): Promise<void> {
  const from = (t: string) => recordingBuilder([], (c) => engine.execute('table', t, c)) as any
  const rpc = async (n: string, args: object = {}): Promise<Res> => {
    const res = (await recordingBuilder([['rpc-args', [args]]], (c) => engine.execute('rpc', n, c))) as Res
    if (res.error) throw new Error(`demo seed ${n}: ${res.error.message ?? res.error}`)
    return res
  }
  const insert = async (t: string, row: object): Promise<Res> => {
    const res = (await from(t).insert(row).select().single()) as Res
    if (res.error) throw new Error(`demo seed ${t}: ${res.error.message ?? res.error}`)
    return res
  }

  const cats = ((await from('categories').select('*')) as Res).data as any[]
  const cat = (key: string, name: string) => cats.find((c) => c.key === key)?.id ?? cats.find((c) => c.name === name)?.id ?? null

  const bank = (await insert('wallets', { name: 'Demo Bank', type: 'bank', balance: 12000 })).data.id
  const cash = (await insert('wallets', { name: 'Cash', type: 'cash', balance: 15000 })).data.id
  const ewallet = (await insert('wallets', { name: 'Demo E-wallet', type: 'ewallet', balance: 20000 })).data.id
  const savings = (await insert('wallets', { name: 'Demo Savings', type: 'savings', balance: 25000 })).data.id

  const day = (monthsAgo: number, d: number) => new Date(today.getFullYear(), today.getMonth() - monthsAgo, d, 12).toISOString()
  const tx = (wallet: string, amount: number, type: 'income' | 'expense', category: string | null, description: string, date: string) =>
    rpc('transactions_create', { p_wallet_id: wallet, p_amount: amount, p_type: type, p_category_id: category, p_description: description, p_date: date, p_tags: [], p_attachments: [] })

  const food = cat('food', 'Food & Dining')
  const groceries = cat('groceries', 'Groceries')
  const transport = cat('transport', 'Transportation')
  const bills = cat('bills', 'Bills & Utilities')
  const subs = cat('subscriptions', 'Subscription')
  const shopping = cat('shopping', 'Shopping')
  const salary = cat('salary', 'Salary')

  // Three past months plus this month up to today.
  for (let m = 3; m >= 0; m--) {
    const lastDay = m === 0 ? today.getDate() : 28
    const on = (d: number) => (d <= lastDay ? day(m, d) : null)
    const add = async (d: number, ...rest: [string, number, 'income' | 'expense', string | null, string]) => {
      const date = on(d)
      if (date) await tx(rest[0], rest[1], rest[2], rest[3], rest[4], date)
    }
    await add(1, bank, 30000, 'income', salary, 'Salary (demo)')
    await add(15, bank, 30000, 'income', salary, 'Salary (demo)')
    await add(2, bank, 2500, 'expense', bills, 'Power bill (demo)')
    await add(3, bank, 1500, 'expense', bills, 'Internet (demo)')
    await add(5, ewallet, 550, 'expense', subs, 'Streaming (demo)')
    for (const d of [2, 6, 9, 13, 17, 20, 24, 27]) await add(d, cash, 180 + (d % 5) * 40, 'expense', food, 'Lunch (demo)')
    for (const d of [4, 11, 18, 25]) await add(d, bank, 2200 + (d % 3) * 300, 'expense', groceries, 'Supermarket (demo)')
    for (const d of [3, 8, 14, 21, 26]) await add(d, ewallet, 120 + (d % 4) * 30, 'expense', transport, 'Ride (demo)')
    await add(19, ewallet, 1800 + m * 250, 'expense', shopping, 'Online shop (demo)')
    const moveDate = on(16)
    if (moveDate) await rpc('transactions_create', { p_wallet_id: bank, p_to_wallet_id: savings, p_amount: 5000, p_type: 'transfer', p_description: 'Move to savings (demo)', p_date: moveDate, p_tags: [], p_attachments: [] })
  }
  // A few without a category, so the triage inbox has something to show.
  await tx(cash, 95, 'expense', null, 'Snack (demo)', day(0, Math.max(1, today.getDate() - 1)))
  await tx(ewallet, 260, 'expense', null, 'Load (demo)', day(0, Math.max(1, today.getDate() - 2)))

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString()
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1).toISOString()
  if (food) await rpc('budgets_create', { p_name: 'Food & Dining', p_amount: 2500, p_period: 'monthly', p_start_date: monthStart, p_end_date: monthEnd, p_alert_threshold: 80, p_category_ids: [food] })

  await insert('goals', { name: 'Demo emergency fund', target_amount: 60000, linked_wallet_ids: [savings] })

  const due = (d: number) => new Date(today.getFullYear(), today.getMonth() + (d < today.getDate() ? 1 : 0), d, 12).toISOString()
  await rpc('bills_create', { p_name: 'Rent (demo)', p_amount: 9000, p_due_date: due(5), p_is_recurring: true, p_type: 'bill', p_category_id: bills, p_recurring_frequency: 'monthly', p_wallet_id: bank })
  await rpc('bills_create', { p_name: 'Phone plan (demo)', p_amount: 999, p_due_date: due(22), p_is_recurring: true, p_type: 'bill', p_category_id: bills, p_recurring_frequency: 'monthly', p_wallet_id: ewallet })

  // A pay day a week away with a bill before it, so Safe to spend has a road to show.
  const soon = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, 12).toISOString()
  await rpc('bills_create', { p_name: 'Water bill (demo)', p_amount: 650, p_due_date: soon(3), p_is_recurring: true, p_type: 'bill', p_category_id: bills, p_recurring_frequency: 'monthly', p_wallet_id: ewallet })
  await rpc('bills_create', { p_name: 'Next salary (demo)', p_amount: 30000, p_due_date: soon(7), p_is_recurring: true, p_type: 'income', p_category_id: salary, p_recurring_frequency: 'biweekly', p_wallet_id: bank })

  // Something on each shelf of the wishlist, and a few holdings that grew by different amounts.
  const inDays = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, 12).toISOString().slice(0, 10)
  for (const [name, price, priority, target_date] of [
    ['Running shoes (demo)', 3200, 'need', inDays(20)],
    ['Backpack (demo)', 1500, 'need', null],
    ['Headphones (demo)', 4500, 'want', inDays(60)],
    ['New phone (demo)', 68000, 'want', null],
    ['Family trip (demo)', 260000, 'someday', null],
  ] as const) await insert('wishlist_items', { name, price, priority, target_date })
  for (const [name, type, put, value] of [
    ['Demo index fund', 'mutual_funds', 10000, 11600],
    ['Demo bank shares', 'stocks', 8000, 10800],
    ['Demo coin', 'crypto', 5000, 4100],
    ['Demo bond', 'bonds', 12000, 12500],
  ] as const) {
    const row = (await rpc('investments_create', { p_name: name, p_type: type, p_principal_amount: put, p_start_date: day(3, 5), p_currency: 'PHP', p_platform: null, p_wallet_id: null, p_category_id: null, p_maturity_date: null, p_expected_return_rate: null, p_notes: null, p_tags: [] })).data
    await rpc('investments_update_value', { p_id: row.id, p_value: value, p_date: null, p_notes: null })
  }
}
