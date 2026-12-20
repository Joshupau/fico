// Wallet merge, delete and archived_at (fico-api 0076): balances before and after, links moved,
// possible duplicates flagged, refusals. Runs the real schema in PGlite.
// Run: npx tsx scripts/test-wallet-merge.mts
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
const wallet = async (name: string, balance: number, type = 'bank') =>
  (await from('wallets').insert({ name, type, balance }).select().single()).data.id as string
const balanceOf = async (id: string) => {
  const { data } = await from('wallets').select('balance').eq('id', id)
  return data?.[0] ? Number(data[0].balance) : null
}
const day = (d: string) => new Date(`${d}T12:00:00Z`).toISOString()
const create = (args: object) => rpc('transactions_create', { p_date: day('2026-10-01'), ...args })

// --- archived_at follows status ---
const old = await wallet('Old BDO', 1000)
await from('wallets').update({ status: 'archived' }).eq('id', old)
let row = (await from('wallets').select('archived_at').eq('id', old)).data[0]
check('archiving sets archived_at', !!row.archived_at, row)
await from('wallets').update({ status: 'active' }).eq('id', old)
row = (await from('wallets').select('archived_at').eq('id', old)).data[0]
check('unarchiving clears archived_at', row.archived_at === null, row)

// --- delete: empty wallet with a leftover balance (the BDO/Cash case) ---
const empty = await wallet('Empty Cash', 796, 'cash')
const del = await rpc('wallets_delete', { p_id: empty })
check('deletes a wallet with no transactions', !del.error && del.data.balance == 796, del)
check('deleted wallet is gone', (await balanceOf(empty)) === null)

// --- merge preview and apply ---
const src = await wallet('Source', 0)
const tgt = await wallet('Target', 2000)
const third = await wallet('Third', 5000)
await create({ p_wallet_id: src, p_amount: 300, p_type: 'income', p_description: 'Refund' })
await create({ p_wallet_id: src, p_amount: 100, p_type: 'expense', p_description: 'Lunch', p_date: day('2026-10-02') })
await create({ p_wallet_id: tgt, p_amount: 100, p_type: 'expense', p_description: 'Lunch again', p_date: day('2026-10-03') })
await create({ p_wallet_id: third, p_to_wallet_id: src, p_amount: 50, p_type: 'transfer' })
// Source now holds 300 - 100 + 50 = 250 from transactions; add 40 that no transaction explains.
await from('wallets').update({ balance: 290 }).eq('id', src)
const rule = (await from('rules').insert({ match_value: 'lunch', set_wallet_id: src }).select().single()).data.id
const goal = (await from('goals').insert({ name: 'Trip', target_amount: 1000, linked_wallet_ids: [src, tgt] }).select().single()).data?.id

const preview = await rpc('wallets_merge', { p_source: src, p_target: tgt })
check('preview works', !preview.error, preview)
const p = preview.data
check('preview: 3 transactions, effect 250, leftover 40', p.transactions === 3 && Number(p.movedEffect) === 250 && Number(p.leftover) === 40, p)
check('preview: after = 1900 + 250 when leftover dropped', Number(p.target.balanceAfter) === 2150, p.target)
check('preview: flags the 100 expense 1 day from the target one', p.possibleDuplicates.length === 1 && Number(p.possibleDuplicates[0].amount) === 100, p.possibleDuplicates)
check('preview changes nothing', (await balanceOf(src)) === 290 && (await balanceOf(tgt)) === 1900)

const keep = await rpc('wallets_merge', { p_source: src, p_target: tgt, p_keep_leftover: true })
check('preview with leftover kept: 2190', Number(keep.data.target.balanceAfter) === 2190, keep.data)

const applied = await rpc('wallets_merge', { p_source: src, p_target: tgt, p_apply: true })
check('merge applies', !applied.error && applied.data.applied === true, applied)
check('target balance is 2150', (await balanceOf(tgt)) === 2150)
check('third wallet untouched', (await balanceOf(third)) === 4950)
check('source wallet deleted', (await balanceOf(src)) === null)
const moved = (await from('transactions').select('id, wallet_id, to_wallet_id, tags, description')).data
check('no transaction points at the source', moved.every((t: { wallet_id: string; to_wallet_id: string }) => t.wallet_id !== src && t.to_wallet_id !== src), moved)
const flagged = moved.filter((t: { tags: string[] }) => t.tags?.includes('possible duplicate'))
check('one moved row tagged possible duplicate', flagged.length === 1 && flagged[0].description === 'Lunch', flagged)
check('rule repointed', (await from('rules').select('set_wallet_id').eq('id', rule)).data[0].set_wallet_id === tgt)
if (goal) {
  const g = (await from('goals').select('linked_wallet_ids').eq('id', goal)).data[0]
  check('goal keeps one copy of the target', g.linked_wallet_ids.length === 1 && g.linked_wallet_ids[0] === tgt, g)
} else check('goal insert for test', false, 'goal not created')
const rec = (await rpc('wallets_reconcile')).data.find((w: { walletId: string }) => w.walletId === tgt)
check('target reconciles: stored minus transactions = its own 2000 opening', Number(rec.difference) === 2000, rec)

// --- refusals ---
const del2 = await rpc('wallets_delete', { p_id: tgt })
check('delete refuses a wallet with transactions', !!del2.error && /Merge/.test(del2.error.message), del2)
const card = (await from('wallets').insert({ name: 'Card', type: 'credit_card', balance: 0, credit_limit: 1000 }).select().single()).data.id
const mix = await rpc('wallets_merge', { p_source: card, p_target: tgt })
check('refuses card into bank', !!mix.error, mix)
const a = await wallet('A', 100)
const b = await wallet('B', 100)
await create({ p_wallet_id: a, p_to_wallet_id: b, p_amount: 10, p_type: 'transfer' })
const between = await rpc('wallets_merge', { p_source: a, p_target: b })
check('refuses when transfers run between the two', !!between.error && /transfer/.test(between.error.message), between)
const same = await rpc('wallets_merge', { p_source: a, p_target: a })
check('refuses merging into itself', !!same.error, same)

await actAs(OTHER)
const theirs = await rpc('wallets_merge', { p_source: a, p_target: b })
check("another user can't merge my wallets", !!theirs.error, theirs)
const theirDel = await rpc('wallets_delete', { p_id: third })
check("another user can't delete my wallet", !!theirDel.error, theirDel)
await actAs(UID)
check('my wallet survives', (await balanceOf(third)) === 4950)

console.log(failures ? `\n${failures} failed` : '\nall passed')
process.exit(failures ? 1 : 0)
