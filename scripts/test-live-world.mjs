// The shared Map's server side (fico-api migration 0090) in a throwaway in-memory database: who sees
// whom, who may listen, and boss fights together. Run: node scripts/test-live-world.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { bootLocalDb } from './test-local-schema.mjs'

let failures = 0
const check = (label, ok, extra) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const db = await bootLocalDb()
// The server-only pieces the social migrations expect, then those migrations as they are.
await db.exec(`
  do $$ begin create publication supabase_realtime; exception when others then null; end $$;
  create schema if not exists realtime;
  create table realtime.messages (id bigserial primary key, topic text, extension text);
  alter table realtime.messages enable row level security;
  grant usage on schema realtime, public, auth to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant usage on all sequences in schema realtime to authenticated;
  create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
`)
const dir = join('..', 'fico-api', 'supabase', 'migrations')
for (const f of readdirSync(dir).filter((x) => /^00(80|81|82|84|90)_/.test(x)).sort()) {
  try {
    await db.exec(readFileSync(join(dir, f), 'utf8'))
  } catch (e) {
    check(`${f} applies`, false, e.message)
  }
}
await db.exec(readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith('0090_'))), 'utf8'))
check('0090 can be applied twice', true)

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const act = async (n) => db.exec(`select set_config('app.user_id', '${id(n)}', false)`)
const one = async (sql, args) => Object.values((await db.query(sql, args)).rows[0] ?? {})[0]
const as = async (n, sql, args) => (await act(n), one(sql, args))
const fails = async (n, sql, args) => {
  try {
    await as(n, sql, args)
    return null
  } catch (e) {
    return e.message
  }
}
for (let n = 1; n <= 30; n++) {
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id(n), `p${n}@example.invalid`, { username: `player${n}` }])
  await db.query(`insert into profiles (id, username, email) values ($1, $2, $3) on conflict (id) do nothing`, [id(n), `player${n}`, `p${n}@example.invalid`]).catch(() => db.query(`insert into profiles (id, username) values ($1, $2) on conflict (id) do nothing`, [id(n), `player${n}`]))
  await db.query(`insert into pet_cards (owner_id, pet_name, look, level, hand) values ($1, $2, 'young', 5, '{coin,list,merienda,umbrella}') on conflict (owner_id) do update set pet_name = excluded.pet_name, look = excluded.look, level = excluded.level, hand = excluded.hand`, [id(n), `Pet${n}`])
}
const join_ = (n, land = 'meadow') => as(n, 'select world_join($1)', [land])
const look = (n) => as(n, 'select world_look()')
const state = (n, f) => as(n, 'select world_fight_state($1)', [f])
const move = (n, f, turn, card) => as(n, 'select world_fight_move($1, $2, $3)', [f, turn, card])

// --- the map
const a = await join_(1)
await join_(2)
const seen = await look(1)
check('two players in a land see each other', a.room === 1 && seen.players.length === 1 && seen.players[0].name === 'Pet2', seen)
check('others see the pet card and nothing else', Object.keys(seen.players[0]).sort().join() === 'friend,key,level,look,name,wearing', seen.players[0])
check('the key is not the account id', seen.players[0].key !== id(2))
await join_(3, 'grove')
check('another land is another place', (await look(3)).players.length === 0)
await db.query(`insert into social_blocks (owner_id, other_id, kind) values ($1, $2, 'block')`, [id(2), id(4)])
await join_(4)
check('blocked players do not see each other, either way', (await look(4)).players.every((p) => p.name !== 'Pet2') && (await look(2)).players.every((p) => p.name !== 'Pet4'))
for (let n = 5; n <= 13; n++) await join_(n)
check('a room holds 12, the next goes to a new one', (await join_(14)).room === 2)
await db.query(`insert into friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted')`, [id(14), id(15)])
await as(5, 'select world_leave()')
check('friends end up in the same room', (await join_(15)).room === 2 && (await look(15)).players[0].friend === true)
await db.query(`update world_players set seen_at = now() - interval '2 minutes' where user_id = $1`, [id(6)])
check('someone who went away is not shown', (await look(1)).players.every((p) => p.name !== 'Pet6'))
check('signed out: nothing', /not signed in/.test((await (async () => { await db.exec(`select set_config('app.user_id', '', false)`); try { await one('select world_look()') } catch (e) { return e.message } })()) ?? ''))

// --- channels
const listen = async (n, topic, sql = 'select 1 from realtime.messages') => {
  await act(n)
  await db.query(`select set_config('realtime.topic', $1, false)`, [topic])
  await db.exec('set role authenticated')
  try {
    return (await db.query(sql, sql.includes('$1') ? [topic] : [])).affectedRows || (await db.query('select 1 from realtime.messages')).rows.length
  } catch (e) {
    return 0
  } finally {
    await db.exec('reset role')
  }
}
await db.exec(`insert into realtime.messages (topic, extension) values ('x', 'broadcast')`)
const send = `insert into realtime.messages (topic, extension) values ($1, 'broadcast')`
check('players of a room can listen and send there', (await listen(1, 'world:meadow:1')) > 0 && (await listen(1, 'world:meadow:1', send)) > 0)
check('nobody else can', !(await listen(3, 'world:meadow:1')) && !(await listen(3, 'world:meadow:1', send)) && !(await listen(20, 'world:meadow:1')))
const direct = await (async () => { await act(1); await db.exec('set role authenticated'); try { return (await db.query('select * from world_players')).rows.length } catch { return 0 } finally { await db.exec('reset role') } })()
check('the tables cannot be read directly', direct === 0, direct)

// --- fights together
check('you have to be in the land of the boss', /not at this boss/.test(await fails(1, `select world_fight_join('ogre')`)))
const f1 = await as(1, `select world_fight_join('golem')`)
check('others in the room hear a party is waiting', (await look(7)).parties[0]?.boss === 'golem', await look(7))
check('a second player lands in the same party', (await as(2, `select world_fight_join('golem')`)) === f1)
const f4 = await as(4, `select world_fight_join('golem')`)
check('a blocked player gets another party', f4 !== f1)
await as(7, `select world_fight_join('golem')`)
await as(8, `select world_fight_join('golem')`)
const f9 = await as(9, `select world_fight_join('golem')`)
check('a party is at most four', f9 !== f1 && (await state(1, f1)).players.length === 4, await state(1, f1))
check('only the leader starts it', /leader/.test(await fails(2, 'select world_fight_start($1)', [f1])))
await as(1, 'select world_fight_start($1)', [f1])
check('a stranger sees nothing of the fight', (await state(20, f1)) === null)
check('fight channel: only its players', (await listen(2, `fight:${f1}`)) > 0 && !(await listen(9, `fight:${f1}`)))
check('nobody joins once it is on', (await as(10, `select world_fight_join('golem')`)) !== f1)

await move(1, f1, 1, 'list')
const peek = (await state(2, f1)).moves[0]
check('others see that I am ready, not my card', peek.seat === 0 && peek.card === null && (await state(1, f1)).moves[0].card === 'list', peek)
check('only cards in my hand', /not in hand/.test(await fails(2, 'select world_fight_move($1, 1, $2)', [f1, 'fullfan'])))
await move(1, f1, 1, 'coin')
check('a card cannot be changed', (await state(1, f1)).moves[0].card === 'list')
await move(2, f1, 1, 'coin')
await move(7, f1, 1, 'flap')
await move(8, f1, 1, 'rest')
let s = await state(1, f1)
check('the turn goes on when everyone has played', s.turn === 2 && s.moves.length === 4 && s.moves.every((m) => m.card), s)
await move(1, f1, 1, 'coin')
check('a card for an old turn does nothing', (await state(1, f1)).moves.length === 4)

await as(8, 'select world_fight_leave()')
for (const n of [1, 2, 7]) await move(n, f1, 2, 'coin')
s = await state(1, f1)
check('leaving does not hold up the others', s.turn === 3 && s.players[3].left_turn === 2, s)
await move(1, f1, 3, 'coin')
await move(7, f1, 3, 'coin')
await as(7, 'select world_fight_leave()')
s = await state(1, f1)
check('leaving after playing keeps the card for that turn', s.players[2].left_turn === 4 && s.turn === 3, s)
const late = () => db.query(`update world_fights set turn_from = now() - interval '50 seconds' where id = $1`, [f1])
await late()
s = await state(1, f1)
check('a quiet player gets a Little Flap', s.turn === 4 && s.moves.some((m) => m.turn === 3 && m.seat === 1 && m.card === 'flap'), s)
await move(1, f1, 4, 'coin')
await late()
s = await state(1, f1)
check('quiet twice: out, and the fight goes on', s.turn === 5 && s.players[1].left_turn === 4, s)
await as(1, 'select world_fight_leave()')
check('the last one out ends it', (await one('select status from world_fights where id = $1', [f1])) === 'ended')

await db.query(`update world_fight_players set seen_at = now() - interval '30 seconds' where fight_id = $1`, [f9])
const f11 = await as(11, `select world_fight_join('golem')`)
check('a party left behind is not joined', f11 !== f9, { f9, f11 })
const f12 = await as(12, `select world_fight_join('golem')`)
await as(11, `select world_fight_leave()`)
check('when the leader leaves, the next can start', f12 === f11 && (await fails(12, 'select world_fight_start($1)', [f12])) === null && (await state(12, f12)).status === 'on')

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall live world checks passed')
process.exit(0)
