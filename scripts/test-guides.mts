// Map guides and directions: every target exists and can be reached, and the next step follows the pet.
// Run: npx tsx scripts/test-guides.mts
import { MONSTERS } from '../utils/battle'
import { BOSSES } from '../utils/bosses'
import { GUIDES, TOUR, nextStep, thingById, type StepFacts } from '../utils/guides'
import { seasonFor } from '../utils/seasons'
import { landOf, spotBeside } from '../utils/world'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

check('tour is short', TOUR.length >= 3 && TOUR.length <= 6)
check('guide ids are unique', new Set(GUIDES.map((g) => g.id)).size === GUIDES.length)
for (const g of GUIDES) {
  check(`${g.id}: has pages`, g.pages.length > 0 && g.pages.length <= 4)
  check(`${g.id}: pages fit the text box`, g.pages.every((p) => p.length <= 130), g.pages.map((p) => p.length))
  if (g.thing) {
    const t = thingById(g.thing)
    check(`${g.id}: target ${g.thing} is on the Map`, !!t)
    check(`${g.id}: a tile beside ${g.thing}`, !!t && !!spotBeside(t))
  }
  if (g.href) check(`${g.id}: page link has a label`, !!g.hrefLabel)
}
for (const id of [...MONSTERS.map((m) => m.id), ...BOSSES.map((b) => b.id), 'daily', 'season', 'tower', seasonFor().boss.id]) {
  const t = thingById(id)
  check(`${id} can be shown on the Map`, !!t && !!spotBeside(t))
}

const fresh: StepFacts = { name: 'Bit', level: 1, beaten: [], bosses: [], dayCounted: false, dailyToday: false }
check('not logged: log first', nextStep(fresh).href === '/dashboard?add=expense')
check('logged: daily monster', nextStep({ ...fresh, dayCounted: true }).thing === 'daily')
const day = { ...fresh, dayCounted: true, dailyToday: true }
check('then the first monster', nextStep(day).thing === MONSTERS[0].id)
const meadow = MONSTERS.filter((m) => landOf(m.id) === 'meadow').map((m) => m.id)
const golem = BOSSES.find((b) => b.land === 'meadow')!
check('meadow done: its boss', nextStep({ ...day, level: 2, beaten: meadow }).thing === golem.id, nextStep({ ...day, level: 2, beaten: meadow }))
const locked = nextStep({ ...day, level: 2, beaten: meadow, bosses: [golem.id] })
check('next land closed: tower and the level', locked.thing === 'tower' && /level 3/.test(locked.line), locked)
const all = { ...day, level: 12, beaten: MONSTERS.map((m) => m.id), bosses: BOSSES.map((b) => b.id) }
check('all beaten: season gate', nextStep(all).thing === 'season')
check('season won too: tower', nextStep({ ...all, bosses: [...all.bosses, seasonFor().boss.id] }).thing === 'tower')
// Every step points somewhere real.
for (let i = 0; i <= MONSTERS.length; i++) {
  const s = nextStep({ ...day, level: 12, beaten: MONSTERS.slice(0, i).map((m) => m.id), bosses: BOSSES.map((b) => b.id) })
  check(`step after ${i} beaten points somewhere`, !!s.href || (!!s.thing && !!thingById(s.thing)), s)
}

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall guide checks passed')
