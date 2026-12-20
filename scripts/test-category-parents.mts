// Main categories with stable keys and user sub-categories (fico-api 0077). Runs the real schema in PGlite.
// Run: npx tsx scripts/test-category-parents.mts
import { PGlite } from '@electric-sql/pglite'
import { LOCAL_EXTRAS_STATEMENTS, LOCAL_PRELUDE_STATEMENTS, LOCAL_SCHEMA_STATEMENTS } from '../lib/local/schema.generated'
import { loadCatalog, LocalEngine, type Db } from '../lib/local/engine'
import { recordingBuilder } from '../lib/local/builder'

const UID = '11111111-1111-1111-1111-111111111111'
const OTHER = '22222222-2222-2222-2222-222222222222'
const db = new PGlite()
for (const s of [...LOCAL_PRELUDE_STATEMENTS, ...LOCAL_SCHEMA_STATEMENTS, ...LOCAL_EXTRAS_STATEMENTS]) await db.exec(s)
await db.exec(`set session_replication_role = replica;
  insert into auth.users (id, email) values ('${UID}', 'a@b.c'), ('${OTHER}', 'x@y.z');
  insert into public.profiles (id, username) values ('${UID}', 'tester'), ('${OTHER}', 'other');
  set session_replication_role = origin`)
const actAs = (id: string) => db.exec(`select set_config('app.user_id', '${id}', false)`)
await actAs(UID)

const engine = new LocalEngine(db as unknown as Db, await loadCatalog(db as unknown as Db), () => {})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (t: string) => recordingBuilder([], (c) => engine.execute('table', t, c)) as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (n: string, args: object = {}) => recordingBuilder([['rpc-args', [args]]], (c) => engine.execute('rpc', n, c)) as any
let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const q = async (sql: string) => (await db.query(sql)).rows as Record<string, unknown>[]

// --- keys on the defaults ---
const globals = await q(`select key, name, type from public.categories where owner_id is null`)
check('25 default categories', globals.length === 25, globals.length)
check('every default has a key', globals.every((g) => g.key), globals.filter((g) => !g.key))
check('Debt & Lending exists for both types', globals.filter((g) => g.name === 'Debt & Lending').length === 2)
const keyId = async (key: string, owner: string | null = null) =>
  (await q(`select id from public.categories where key = '${key}' and owner_id ${owner ? `= '${owner}'` : 'is null'}`))[0]?.id as string

// --- create under a main ---
const food = await keyId('food')
const snacks = await rpc('categories_create', { p_name: 'Snacks', p_type: 'expense', p_parent_id: food })
check('creates a sub-category under a main', !snacks.error && snacks.data.parent_id === food, snacks.error)
check('sub-category takes the main icon when none given', snacks.data?.icon === '🍽️', snacks.data?.icon)
const wrongType = await rpc('categories_create', { p_name: 'Bonus', p_type: 'income', p_parent_id: food })
check('refuses income under an expense main', !!wrongType.error, wrongType)
const underSub = await rpc('categories_create', { p_name: 'Chips', p_type: 'expense', p_parent_id: snacks.data.id })
check('refuses a sub-category under a sub-category', !!underSub.error, underSub)
const legacy = await rpc('categories_create', { p_name: 'Gadgets', p_type: 'expense' })
check('older apps can still create without a parent', !legacy.error && legacy.data.parent_id === null, legacy.error)

// --- place an older category ---
const shopping = await keyId('shopping')
const placed = await rpc('categories_set_parent', { p_id: legacy.data.id, p_parent_id: shopping })
check('moves an older category under a main', !placed.error && placed.data.parent_id === shopping, placed.error)
const mainUnder = await rpc('categories_set_parent', { p_id: food, p_parent_id: shopping })
check('cannot move a main category', !!mainUnder.error, mainUnder)

// --- main categories cannot be deleted ---
const delMain = await rpc('categories_delete', { p_id: food })
check('refuses to delete a main category', !!delMain.error && /main/i.test(delMain.error.message), delMain)
check('refusing did not copy the defaults', (await q(`select owns_categories from public.profiles where id = '${UID}'`))[0].owns_categories === false)

// --- making defaults one's own keeps keys and sub-categories ---
const tx = await rpc('transactions_create', {
  p_wallet_id: (await from('wallets').insert({ name: 'Cash', type: 'cash', balance: 100 }).select().single()).data.id,
  p_amount: 20, p_type: 'expense', p_description: 'Chips', p_category_id: snacks.data.id, p_date: new Date().toISOString(),
})
check('logs a transaction in the sub-category', !tx.error, tx.error)
const archived = await rpc('categories_archive', { p_id: food })
check('archives (hides) a main category', !archived.error && archived.data.status === 'archived', archived.error)
const myFood = await keyId('food', UID)
check('the user copy keeps the key', !!myFood && myFood === archived.data.id, { myFood, archived: archived.data?.id })
const snackRow = (await q(`select parent_id, status from public.categories where id = '${snacks.data.id}'`))[0]
check('sub-category moved under the user copy', snackRow.parent_id === myFood, snackRow)
check('archiving a main archives its sub-categories', snackRow.status === 'archived', snackRow)
const myKeys = await q(`select count(*)::int n from public.categories where owner_id = '${UID}' and key is not null`)
check('user has a copy of all 25 mains', myKeys[0].n === 25, myKeys[0])
const txCat = (await q(`select category_id from public.transactions where id = '${tx.data.id ?? tx.data}'`))[0]
check('transaction stays in the sub-category', txCat?.category_id === snacks.data.id, txCat)

// --- after owning: parents must be the user's own mains ---
const globalParent = await rpc('categories_create', { p_name: 'Coffee', p_type: 'expense', p_parent_id: food })
check('refuses a shared main once the user has copies', !!globalParent.error, globalParent)
const ownParent = await rpc('categories_create', { p_name: 'Coffee', p_type: 'expense', p_parent_id: myFood })
check('accepts the user own main', !ownParent.error, ownParent.error)

// --- another user cannot use someone else's main ---
await actAs(OTHER)
const foreign = await rpc('categories_create', { p_name: 'Tea', p_type: 'expense', p_parent_id: myFood })
check("refuses another user's main", !!foreign.error, foreign)
const foreignMove = await rpc('categories_set_parent', { p_id: snacks.data.id, p_parent_id: food })
check("cannot move another user's category", !!foreignMove.error, foreignMove)

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED')
process.exit(failures ? 1 : 0)
