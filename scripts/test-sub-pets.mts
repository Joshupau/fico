// Sub pets: rarities, drops, Shiny, the follower and its small help. Run: npx tsx scripts/test-sub-pets.mts
import { MONSTERS, petMaxHp, startBattle } from '../utils/battle'
import { BOSSES } from '../utils/bosses'
import { NO_FACTS, evaluate, outfit, type PetRow } from '../utils/pet'
import { MAX_ODDS, SUB_PETS, SUB_RARITY, buddyHp, buddyOf, grantSubPet, rollSubPet, subPetOf, subPetsFound, withBuddy, type SubDrop } from '../utils/sub-pets'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const day = '2026-12-23'
const why = (d: SubDrop) => ('why' in d ? d.why : 'found')

check('every monster and boss has exactly one sub pet', [...MONSTERS, ...BOSSES].every((f) => SUB_PETS.filter((s) => s.from === f.id).length === 1) && SUB_PETS.length === MONSTERS.length + BOSSES.length)
check('ids are unique and simple', new Set(SUB_PETS.map((s) => s.id)).size === SUB_PETS.length && SUB_PETS.every((s) => /^[a-z]+$/.test(s.id)))
check('very rare: no sub pet above 6% a win', SUB_PETS.every((s) => s.chance > 0 && s.chance <= 0.06))
check('bosses give better odds than monsters of the same rarity', SUB_PETS.filter((s) => BOSSES.some((b) => b.id === s.from)).every((b) => SUB_PETS.filter((m) => m.rarity === b.rarity && MONSTERS.some((x) => x.id === m.from)).every((m) => b.chance > m.chance)))
check('a rarer sub pet is never easier to find', SUB_PETS.filter((s) => MONSTERS.some((m) => m.id === s.from)).every((a, i, all) => all.slice(i + 1).every((b) => b.chance <= a.chance)))
check('the HP help is always less than one level', Object.values(SUB_RARITY).every((r) => r.hp < petMaxHp(2, false) - petMaxHp(1, false)))

// Drops.
check('no log, no roll', why(rollSubPet('imp', day, {}, false, 'p')) === 'no-log')
const first = rollSubPet('imp', day, {}, true, 'p')
check('one roll per foe a day', Object.keys(first.patch).includes(`subroll:imp:${day}`) && why(rollSubPet('imp', day, first.patch, true, 'p')) === 'rolled')
check('a foe with no sub pet rolls nothing', why(rollSubPet('wraith', day, {}, true, 'p')) === 'none')
check('the same seed and day always roll the same', JSON.stringify(rollSubPet('crab', day, {}, true, 'x')) === JSON.stringify(rollSubPet('crab', day, {}, true, 'x')))

// Long runs: rates near the chances, Shiny rare, owning both stops rolls.
const N = 40000
for (const s of [SUB_PETS[0], SUB_PETS.find((x) => x.rarity === 'legendary')!]) {
  let found = 0
  let shiny = 0
  for (let i = 0; i < N; i++) {
    const d = rollSubPet(s.from, day, {}, true, `pet${i}`)
    if (d.found) {
      found++
      if (d.found.shiny) shiny++
    }
  }
  check(`${s.name} drops near ${s.chance}`, Math.abs(found / N - s.chance) < s.chance * 0.2, found / N)
  check(`${s.name} Shiny is rare`, shiny / Math.max(1, found) < 0.12, shiny / found)
}
const owned = { 'sub:impy': day }
let again = 0
for (let i = 0; i < N; i++) {
  const d = rollSubPet('imp', `2027-01-${String((i % 28) + 1).padStart(2, '0')}`, owned, true, `q${i}`)
  if (d.found) again++
  if (d.found && !d.found.shiny) check('a plain one owned never drops plain again', false)
}
check('once owned, only Shiny can still drop', again > 0 && again / N < 0.06 * 0.3, again / N)
check('owning both: all found', why(rollSubPet('imp', day, { 'sub:impy': day, 'sub:impy:shiny': day }, true, 'p')) === 'all-found')
check('odds are capped', (() => {
  let hit = 0
  for (let i = 0; i < N; i++) if (rollSubPet('imp', day, {}, true, `o${i}`, { odds: 50 }).found) hit++
  return hit / N < SUB_PETS[0].chance * MAX_ODDS * 1.2
})())
check('a reward mark rolls on its own', why(rollSubPet('imp', day, { [`subroll:imp:${day}`]: day }, true, 'p', { mark: `subroll:tower-3:${day}` })) !== 'rolled')
check('grant gives once', Object.keys(grantSubPet('rune', false, day, {})).join() === 'sub:rune' && Object.keys(grantSubPet('rune', false, day, { 'sub:rune': day })).length === 0 && Object.keys(grantSubPet('nope', false, day, {})).length === 0)
check('found list is rarest first', subPetsFound({ 'sub:impy': day, 'sub:rune': day, 'sub:impy:shiny': day }).map((f) => `${f.pet.id}${f.shiny ? '*' : ''}`).join() === 'rune,impy*,impy')

// The follower.
const row: PetRow = { id: 'p', name: '', wearing: ['scarf', 'buddy:rune'], earned: {}, levelSeen: 1, createdAt: '2026-12-01T00:00:00Z' }
check('a follower not owned is dropped', evaluate(row, NO_FACTS, day).buddy === null && !buddyOf(evaluate(row, NO_FACTS, day).drawn))
const s = evaluate({ ...row, earned: { 'sub:rune': day } }, NO_FACTS, day)
check('an owned follower is drawn and read back', s.buddy === 'buddy:rune' && buddyOf(s.drawn)?.pet.id === 'rune' && buddyHp(buddyOf(s.drawn)) === 5)
check('a Shiny follower needs the Shiny', evaluate({ ...row, wearing: ['buddy:rune:shiny'], earned: { 'sub:rune': day } }, NO_FACTS, day).buddy === null)
check('changing clothes or color keeps the follower', outfit([], 'ruby', s.buddy).join() === 'color:ruby,buddy:rune' && outfit(['buddy:impy', 'cap'], 'blue', null).join() === 'cap')
check('a follower is not an outfit', !evaluate({ ...row, wearing: ['buddy:impy'], earned: { 'sub:impy': day } }, NO_FACTS, day).earned.has('dressed'))
check('withBuddy swaps one for another', withBuddy(['cap', 'buddy:impy'], { pet: subPetOf('colossus')!, shiny: true }).join() === 'cap,buddy:rune:shiny' && withBuddy(['buddy:impy'], null).length === 0)
check('the help only comes on logged days', (() => {
  const imp = MONSTERS[0]
  const hp = (logged: boolean) => startBattle(imp, ['peck'], 3, logged, { fedHp: buddyHp(buddyOf(s.drawn)) }).maxHp
  return hp(true) === petMaxHp(3, true) + 5 && hp(false) === petMaxHp(3, false)
})())

if (failures) {
  console.error(`\n${failures} sub pet check(s) failed`)
  process.exit(1)
}
console.log('\nall sub pet checks passed')
