// The weekly world boss. Run: npx tsx scripts/test-world-boss.mts
import { readFileSync } from 'node:fs'
import { MONSTERS } from '../utils/battle'
import { BOSSES, raidCap } from '../utils/bosses'
import { LOOT, lootById } from '../utils/loot'
import { NO_FACTS, XP_PER_WORLD_WEEK, XP_PER_WORLD_WIN, colorLock, evaluate, ownsColor, type PetRow } from '../utils/pet'
import { PLACES, THINGS, START, pathTo } from '../utils/world'
import { WORLD_BOSSES, WORLD_COLOR, WORLD_HP_PER_PLAYER, rewardDay, weekLeft, weekOf, worldBossOf, worldCounted, worldRewards } from '../utils/world-boss'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

check('world boss ids are new', WORLD_BOSSES.every((b) => !MONSTERS.some((m) => m.id === b.id) && !BOSSES.some((x) => x.id === b.id)))
check('each world boss has a world keepsake', WORLD_BOSSES.every((b) => lootById(b.keepsake)?.rarity === 'world'))
check('Starlight is a world color', lootById(WORLD_COLOR)?.kind === 'color' && colorLock(WORLD_COLOR) === 'Beat a world boss' && !ownsColor(WORLD_COLOR, {}) && ownsColor(WORLD_COLOR, { 'loot:starlight': 'x' }))
check('loot ids stay unique', new Set(LOOT.map((l) => l.id)).size === LOOT.length)

// Weeks start on Monday, and the bosses take turns.
check('week of a Wednesday and a Sunday', weekOf('2026-12-23') === '2026-12-21' && weekOf('2026-12-27') === '2026-12-21' && weekOf('2026-12-28') === '2026-12-28')
check('reward day is the Sunday', rewardDay('2026-12-21') === '2026-12-27')
check('bosses rotate: titan, hydra, kraken, titan', ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'].map((w) => worldBossOf(w).id).join() === 'titan,hydra,minkraken,titan')
check('weeks before the first still pick a boss', !!worldBossOf('2026-12-14'))
// SQL: (array[...])[1 + (((week - first) / 7) % 3 + 3) % 3]
const sqlOf = (w: string) => ['titan', 'hydra', 'minkraken'][(((Math.round((Date.parse(w) - Date.parse('2026-12-21')) / 86_400_000 / 7) % 3) + 3) % 3)]
check('rotation matches the SQL', ['2026-12-14', '2026-12-21', '2027-03-01', '2027-06-28'].every((w) => sqlOf(w) === worldBossOf(w).id))
const sql = readFileSync(new URL('../../fico-api/supabase/migrations/0096_world_boss.sql', import.meta.url), 'utf8')
check('SQL share and boss list match', sql.includes(`select ${WORLD_HP_PER_PLAYER} `) && sql.includes(`'titan', 'hydra', 'minkraken'`))
check('SQL never sends a username', !/\.username\b/.test(sql))
check('days left', weekLeft('2026-12-21', '2026-12-23') === '4 days left' && weekLeft('2026-12-21', '2026-12-26') === '1 day left' && weekLeft('2026-12-21', '2026-12-27').startsWith('Sunday'))

// Attacks: within the level cap and 60% of a share.
check('an attack is capped by level', worldCounted(1, 9999, 9999) === Math.min(raidCap(1), 210) && worldCounted(12, 9999, 9999) === 210)
check('an attack never goes below 0 or past the HP left', worldCounted(5, -4, 100) === 0 && worldCounted(5, 80, 30) === 30)

// Rewards: on Sunday, once, and more when it fell.
const ready = [{ week: '2026-12-21', boss: 'titan', won: true }]
check('no reward before Sunday', Object.keys(worldRewards(ready, {}, '2026-12-26')).length === 0)
const got = worldRewards(ready, {}, '2026-12-27')
check('Sunday reward: week, win, keepsake, color', ['world:2026-12-21', 'worldwin:2026-12-21', 'loot:gear', 'loot:starlight'].every((k) => k in got), got)
check('rewards are kept once', Object.keys(worldRewards(ready, got, '2026-12-28')).length === 0)
const stood = worldRewards([{ week: '2026-12-28', boss: 'hydra', won: false }], got, '2027-01-03')
check('a boss that stood pays only the week', Object.keys(stood).join() === 'world:2026-12-28', stood)
const late = worldRewards([{ week: '2026-12-28', boss: 'hydra', won: true }], { ...got, ...stood }, '2027-01-04')
check('falling later on Sunday still adds the win', 'worldwin:2026-12-28' in late && 'loot:hydra-tooth' in late && !('world:2026-12-28' in late))
check('a bad week id is ignored', Object.keys(worldRewards([{ week: 'x', boss: 'titan', won: true }], {}, '2027-01-01')).length === 0)

const row: PetRow = { id: 'p', name: '', wearing: [], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
check('XP for a week helped and a week won', evaluate({ ...row, earned: got }, NO_FACTS, '2026-12-27').xp === XP_PER_WORLD_WEEK + XP_PER_WORLD_WIN && evaluate({ ...row, earned: stood }, NO_FACTS, '2027-01-03').xp === XP_PER_WORLD_WEEK)

// The Lair is on the Map in town, and the pet can walk up to it.
const lair = THINGS.find((t) => t.id === 'lair')!
check('the Lair is in town and opens the page', lair.land === 'meadow' && PLACES.lair.href === '/pet/world-boss')
check('the pet can walk to the Lair', !!pathTo(START, lair.x, lair.y))

if (failures) {
  console.error(`\n${failures} world boss check(s) failed`)
  process.exit(1)
}
console.log('\nall world boss checks passed')
