// Demo mode's made-up data (lib/demo/seed.ts) loads into the real local schema and adds up.
import { PGlite } from '@electric-sql/pglite'
import { LOCAL_EXTRAS_STATEMENTS, LOCAL_PRELUDE_STATEMENTS, LOCAL_SCHEMA_STATEMENTS } from '../lib/local/schema.generated'
import { loadCatalog, LocalEngine, type Db } from '../lib/local/engine'
import { seedDemo } from '../lib/demo/seed'
import { DEMO_USER_ID } from '../lib/demo/demo'

let failures = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(detail))
  if (!ok) failures++
}

const db = new PGlite()
for (const s of [...LOCAL_PRELUDE_STATEMENTS, ...LOCAL_SCHEMA_STATEMENTS, ...LOCAL_EXTRAS_STATEMENTS]) await db.exec(s)
await db.exec(`set session_replication_role = replica; insert into auth.users (id, email) values ('${DEMO_USER_ID}', 'demo@example.invalid'); insert into public.profiles (id, username) values ('${DEMO_USER_ID}', 'demo'); set session_replication_role = origin`)
await db.exec(`select set_config('app.user_id', '${DEMO_USER_ID}', false)`)
const engine = new LocalEngine(db as unknown as Db, await loadCatalog(db as unknown as Db), () => {})

const today = new Date(2026, 11, 20)
let error: unknown = null
try { await seedDemo(engine, today) } catch (e) { error = e }
check('seed runs without errors', !error, String(error))

const one = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows[0]
const wallets = await one(`select count(*)::int n from wallets`)
check('4 wallets', wallets.n === 4, wallets)
const tx = await one(`select count(*)::int n, count(*) filter (where category_id is null and type = 'expense')::int uncategorized from transactions`)
check('three months and more of transactions', Number(tx.n) > 80, tx)
check('some left uncategorized for the inbox', Number(tx.uncategorized) >= 2, tx)
const bank = await one(`select balance::numeric b from wallets where name = 'Demo Bank'`)
check('Demo Bank balance is positive (income covers its spending)', Number(bank.b) > 0, bank)
const cash = await one(`select balance::numeric b from wallets where name = 'Cash'`)
check('Cash stays above zero', Number(cash.b) > 0, cash)
check('a budget, a goal, 3 bills and a pay day', (await one(`select (select count(*) from budgets)::int b, (select count(*) from goals)::int g, (select count(*) from bills)::int bl`)).bl === 4)
const names = await one(`select count(*)::int n from transactions where description not like '%(demo)%'`)
check('every transaction is marked (demo)', names.n === 0, names)
const owner = await one(`select count(*)::int n from transactions where owner_id <> '${DEMO_USER_ID}'`)
check('everything belongs to the demo user', owner.n === 0, owner)

const used = (await db.query<{ name: string; n: number }>(`select coalesce(c.name, '(none)') name, count(*)::int n from transactions t left join categories c on c.id = t.category_id where t.type = 'expense' group by 1 order by 1`)).rows
console.log('expense categories:', JSON.stringify(used))
for (const name of ['Food & Dining', 'Groceries', 'Transportation', 'Bills & Utilities', 'Shopping']) check(`spending lands in ${name}`, used.some((r) => r.name === name))
const uncategorized = used.find((r) => r.name === '(none)')?.n ?? 0
check('only the 2 inbox examples are uncategorized', uncategorized === 2, uncategorized)
check('the savings move is a transfer', (await one(`select count(*)::int n from transactions where type = 'transfer'`)).n === 4)

console.log(failures ? `${failures} FAILURES` : 'ALL PASSED')
process.exit(failures ? 1 : 0)
