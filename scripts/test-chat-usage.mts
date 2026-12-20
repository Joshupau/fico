// Fico chat tables and the daily allowance (fico-api 0078): the 20-a-day cap, giving a turn back,
// per-user separation, and that the browser role can read but not write messages or usage.
// 0078 is online only, so it is applied here on top of the offline schema.
// Run: npx tsx scripts/test-chat-usage.mts
import { existsSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { LOCAL_EXTRAS_STATEMENTS, LOCAL_PRELUDE_STATEMENTS, LOCAL_SCHEMA_STATEMENTS } from '../lib/local/schema.generated'

const MIGRATION = '../fico-api/supabase/migrations/0078_fico_chat.sql'
if (!existsSync(MIGRATION)) {
  console.log('skip: ../fico-api not found')
  process.exit(0)
}

const UID = '11111111-1111-1111-1111-111111111111'
const OTHER = '22222222-2222-2222-2222-222222222222'
const db = new PGlite()
for (const s of [...LOCAL_PRELUDE_STATEMENTS, ...LOCAL_SCHEMA_STATEMENTS, ...LOCAL_EXTRAS_STATEMENTS]) await db.exec(s)
// Supabase gives the browser role these on every project; PGlite does not.
await db.exec('grant usage on schema public, auth to authenticated; grant execute on all functions in schema public, auth to authenticated; grant select on public.profiles to authenticated')
await db.exec(readFileSync(MIGRATION, 'utf8'))
await db.exec(`set session_replication_role = replica;
  insert into auth.users (id, email) values ('${UID}', 'a@b.c'), ('${OTHER}', 'x@y.z');
  insert into public.profiles (id, username) values ('${UID}', 'tester'), ('${OTHER}', 'other');
  set session_replication_role = origin`)

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
type Count = { allowed: boolean; used: number; limit: number }
const count = async (owner: string, delta: number, limit = 20) =>
  (await db.query<{ r: Count }>(`select public.ai_chat_count($1, $2, $3) as r`, [owner, delta, limit])).rows[0].r

// --- the cap ---
let last: Count | undefined
for (let i = 0; i < 20; i++) last = await count(UID, 1)
check('20 turns are allowed', last?.allowed === true && last.used === 20, last)
const over = await count(UID, 1)
check('the 21st is refused', over.allowed === false && over.used === 20, over)

// --- giving a turn back after a failed model call ---
const back = await count(UID, -1)
check('a failed turn is given back', back.used === 19, back)
check('then one more is allowed', (await count(UID, 1)).allowed === true)
check('and the cap holds again', (await count(UID, 1)).allowed === false)

// --- users are counted apart ---
const other = await count(OTHER, 1)
check('another user starts at 1', other.allowed && other.used === 1, other)

// --- refusing a bad delta ---
let threw = false
try { await count(UID, 5) } catch { threw = true }
check('rejects a delta other than 1 or -1', threw)

// --- what the browser role may do ---
const thread = (await db.query<{ id: string }>(
  `insert into public.chat_threads (owner_id, title) values ($1, 'Mine') returning id`, [UID])).rows[0].id
await db.query(`insert into public.chat_threads (owner_id, title) values ($1, 'Theirs')`, [OTHER])
await db.query(`insert into public.chat_messages (thread_id, owner_id, role, content) values ($1, $2, 'user', 'hi')`, [thread, UID])

await db.exec(`select set_config('app.user_id', '${UID}', false); set role authenticated`)
const seen = await db.query<{ title: string }>(`select title from public.chat_threads`)
check('sees only own threads', seen.rows.length === 1 && seen.rows[0].title === 'Mine', seen.rows)
const msgs = await db.query(`select id from public.chat_messages`)
check('reads own messages', msgs.rows.length === 1, msgs.rows)
const usage = await db.query<{ messages: number }>(`select messages from public.ai_usage`)
check('reads only own usage', usage.rows.length === 1 && usage.rows[0].messages === 20, usage.rows)

const refused = async (sql: string, params: unknown[] = []) => {
  try { await db.query(sql, params); return false } catch { return true }
}
check('cannot write a message', await refused(
  `insert into public.chat_messages (thread_id, owner_id, role, content) values ($1, $2, 'assistant', 'forged')`, [thread, UID]))
check('cannot change usage', await refused(`update public.ai_usage set messages = 0`)
  || (await db.query(`select 1 from public.ai_usage where messages = 0`)).rows.length === 0)
check('cannot call the counter', await refused(`select public.ai_chat_count($1, -1, 20)`, [UID]))
await db.query(`update public.chat_threads set title = 'Renamed' where id = $1`, [thread])
check('can rename own thread', (await db.query<{ title: string }>(`select title from public.chat_threads where id = $1`, [thread])).rows[0].title === 'Renamed')
check('cannot change other columns', await refused(`update public.chat_threads set owner_id = $1 where id = $2`, [OTHER, thread]))
await db.query(`delete from public.chat_threads where id = $1`, [thread])
check('deleting a thread removes its messages', (await db.query(`select 1 from public.chat_messages`)).rows.length === 0)
await db.exec(`reset role`)

console.log(failures ? `\n${failures} FAIL` : '\nall chat usage checks passed')
process.exit(failures ? 1 : 0)
