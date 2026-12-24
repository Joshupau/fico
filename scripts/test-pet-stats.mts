// Pet stats sheet: the numbers shown match what a solo fight starts with. Run: npx tsx scripts/test-pet-stats.mts
import { MONSTERS, STARTER_HAND, startBattle, petMaxHp } from '../utils/battle'
import { buddyHp, buddyOf } from '../utils/sub-pets'
import { rideHelp, rideOf } from '../utils/mounts'
import { petStats } from '../utils/pet-stats'
import { NO_PERKS } from '../utils/talents'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

// Same options battle-view.tsx passes for a solo fight.
const fight = (s: { level: number; drawn: string[]; perks: typeof NO_PERKS }, logged: boolean) =>
  startBattle(MONSTERS[0], STARTER_HAND, s.level, logged, {
    fedHp: s.perks.fedHp + buddyHp(buddyOf(s.drawn)) + rideHelp(rideOf(s.drawn)).hp,
    guard: s.perks.guard + (logged ? rideHelp(rideOf(s.drawn)).block : 0),
  })

const perks = { ...NO_PERKS, fedHp: 6, guard: 6 }
const cases = [
  { level: 1, drawn: [], perks: NO_PERKS },
  { level: 5, drawn: ['buddy:impy', 'ride:pony'], perks: NO_PERKS },
  { level: 12, drawn: ['buddy:impy:shiny', 'ride:yak'], perks },
  { level: 7, drawn: ['ride:stag'], perks },
]
for (const c of cases) {
  for (const logged of [true, false]) {
    const st = petStats(c, logged)
    const b = fight(c, logged)
    check(`HP matches the fight (lv ${c.level}, ${c.drawn.join('+') || 'plain'}, logged ${logged})`, st.hp === b.maxHp, { st: st.hp, fight: b.maxHp })
    check(`block matches the fight (lv ${c.level}, logged ${logged})`, st.block === (b.guard ?? 0), { st: st.block, fight: b.guard })
    check('parts add up', st.hpParts.reduce((s, p) => s + p.value, 0) === st.hp)
  }
}
check('friend battles use level and logging only', petStats(cases[2], true).friendHp === petMaxHp(12, true))
check('on foot is not faster', petStats(cases[0], true).speedPct === 0 && petStats(cases[1], true).speedPct > 0)
check('a legendary mount is faster than a common one', petStats(cases[2], true).speedPct > petStats(cases[1], true).speedPct)
check('hit grows with level', petStats(cases[2], true).hit > petStats(cases[1], true).hit)

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall pet stats checks passed')
