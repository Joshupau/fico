// Mounts: rarities, drops, Shiny, riding, speed and the small fight help. Run: npx tsx scripts/test-mounts.mts
import { petMaxHp } from '../utils/battle'
import { BOSSES } from '../utils/bosses'
import { MOUNTS, MOUNT_RARITY, mountOfBoss, mountOfLand, ownsMount, rideHelp, rideOf, rideStepMs, rideTag, rollMount, giftMount, type MountDrop } from '../utils/mounts'
import { NO_FACTS, evaluate, outfit, type PetRow } from '../utils/pet'
import { SUB_RARITY } from '../utils/sub-pets'
import { LANDS } from '../utils/page-scenes'
import { PLACES, THINGS } from '../utils/world'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const day = '2026-12-24'
const why = (d: MountDrop) => ('why' in d ? d.why : 'found')

check('ids are unique and simple', new Set(MOUNTS.map((m) => m.id)).size === MOUNTS.length && MOUNTS.every((m) => /^[a-z]+$/.test(m.id)))
check('every land has one wild mount', LANDS.every((l) => MOUNTS.filter((m) => 'wild' in m.from && m.from.wild === l.id).length === 1))
check('every land boss carries one mount', BOSSES.every((b) => MOUNTS.filter((m) => 'boss' in m.from && m.from.boss === b.id).length === 1))
check('very rare: no mount above 6% a find', MOUNTS.every((m) => ('gift' in m.from ? m.chance === 0 : m.chance > 0) && m.chance <= 0.06))
check('rarer rarities are faster', ['common', 'uncommon', 'rare', 'epic', 'legendary'].every((r, i, all) => i === 0 || MOUNT_RARITY[r as 'rare'].speed < MOUNT_RARITY[all[i - 1] as 'rare'].speed))
// Fair levels: the best mount plus the best sub pet stay under one level (HP, with a block counted as HP).
const levelHp = petMaxHp(2, false) - petMaxHp(1, false)
check('mount + sub pet help stay under one level', Object.values(MOUNT_RARITY).every((m) => m.hp + m.block + Math.max(...Object.values(SUB_RARITY).map((s) => s.hp)) < levelHp + 4))
check('a mount alone is under one level', Object.values(MOUNT_RARITY).every((m) => m.hp + m.block < levelHp))

// Drops.
check('no log, no roll', why(rollMount({ wild: 'meadow' }, day, {}, false, 'p')) === 'no-log')
const first = rollMount({ wild: 'meadow' }, day, {}, true, 'p')
check('one roll per land a day', `mountroll:wild-meadow:${day}` in first.patch && why(rollMount({ wild: 'meadow' }, day, first.patch, true, 'p')) === 'rolled')
check('one roll per boss a day', why(rollMount({ boss: 'golem' }, day, rollMount({ boss: 'golem' }, day, {}, true, 'p').patch, true, 'p')) === 'rolled')
check('a boss with no mount rolls nothing', why(rollMount({ boss: 'wraith' }, day, {}, true, 'p')) === 'none')
check('the same seed and day always roll the same', JSON.stringify(rollMount({ wild: 'grove' }, day, {}, true, 'x')) === JSON.stringify(rollMount({ wild: 'grove' }, day, {}, true, 'x')))
const N = 30000
let found = 0
let shiny = 0
for (let i = 0; i < N; i++) {
  const d = rollMount({ wild: 'meadow' }, day, {}, true, `seed${i}`)
  if (d.found) found++
  if (d.found?.shiny) shiny++
}
const rate = found / N
check('find rate is close to the chance', Math.abs(rate - mountOfLand('meadow')!.chance) < 0.008, rate)
check('Shiny is rare', shiny / Math.max(1, found) < 0.12, shiny / found)
const both = { 'mount:yak': day, 'mount:yak:shiny': day }
check('owning both stops the rolls', why(rollMount({ boss: 'colossus' }, day, both, true, 'p')) === 'all-found')
check('season boss carries the reindeer', mountOfBoss('yeti')?.id === 'reindeer')
check('the fog keeps a motorcycle and the dragon a car', MOUNTS.some((m) => m.shape === 'moto' && 'foe' in m.from && m.from.foe === 'fog') && MOUNTS.some((m) => m.shape === 'car' && 'foe' in m.from && m.from.foe === 'dragon'))
check('a monster mount rolls once a day', why(rollMount({ foe: 'dragon' }, day, rollMount({ foe: 'dragon' }, day, {}, true, 'p').patch, true, 'p')) === 'rolled' && why(rollMount({ foe: 'imp' }, day, {}, true, 'p')) === 'none')

// Riding.
const earned = { 'mount:pony': day }
check('rideOf reads the tag', rideOf(['ride:pony'], earned)?.mount.id === 'pony' && rideOf(['ride:pony:shiny'], earned) === null && rideOf(['ride:pony'])?.mount.id === 'pony')
check('rideTag round trip', rideTag(rideOf(['ride:yak:shiny'])) === 'ride:yak:shiny' && rideTag(null) === null)
check('walking speed with no mount', rideStepMs(170, null) === 170 && rideStepMs(170, { mount: mountOfLand('meadow')!, shiny: false }) < 170)
check('no mount, no help', rideHelp(null).hp === 0 && rideHelp(null).block === 0)
check('outfit keeps the ride and drops old rides from clothes', JSON.stringify(outfit(['hat', 'ride:goat'], 'blue', 'buddy:impy', 'ride:pony')) === JSON.stringify(['hat', 'buddy:impy', 'ride:pony']))
const pet: PetRow = { id: 'p', name: 'Fico', wearing: ['ride:pony', 'ride:yak'], earned, created_at: '2026-12-01T00:00:00Z' } as unknown as PetRow
const st = evaluate(pet, NO_FACTS, day)
check('evaluate keeps only an owned ride', st.ride === 'ride:pony' && st.drawn.includes('ride:pony') && !st.drawn.includes('ride:yak'))
check('a ride is not "dressed"', !st.fresh.includes('dressed'))
check('ownsMount', ownsMount('pony', false, earned) && !ownsMount('pony', true, earned))

// The Stable is a place in town.
check('the Stable is on the Map', THINGS.some((t) => t.kind === 'place' && t.id === 'stable') && PLACES.stable.href === '/pet/stable')

// Santa's Sleigh: a gift for opening Fico on December 25, any year, kept once given.
const g = giftMount('2026-12-25', {})
check('Dec 25 gives the sleigh', g?.mount.id === 'sleigh' && g.patch['mount:sleigh'] === '2026-12-25')
check('no gift on other days', giftMount('2026-12-24', {}) === null && giftMount('2026-12-26', {}) === null)
check('no second sleigh', giftMount('2027-12-25', { 'mount:sleigh': '2026-12-25' }) === null)
check('next Christmas gives it to anyone who missed it', giftMount('2027-12-25', {})?.mount.id === 'sleigh')
check('the sleigh stays within mount limits (Epic, not the top)', MOUNTS.find((m) => m.id === 'sleigh')?.rarity === 'epic')
check('a gift never rolls', rollMount({ foe: 'sleigh' }, '2026-12-25', {}, true, 'p').found === null)

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall mount checks passed')
