// Gamified scene rules. Run: npx tsx scripts/test-pet-scene.mts
import { envelopeState, fanFor, homeScene, nestStage, hpTone, hpPct, roadTo, skyFor, daysBetween } from '../utils/pet-scene'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const money = (n: number) => `₱${n}`
const safe = (leftToday: number, perDay: number, short = false, billsDue: { dueDate: string; amount: number; name?: string }[] = []) =>
  ({ leftToday, perDay, short, billsDue, nextIncomeDate: null, days: 10, usable: perDay * 10, billsBefore: 0, nextBill: null, extraBefore: 0, plansDue: [], usableIfPlans: 0 }) as any

check('no answer, no fan', fanFor(null) === null)
check('all of today left: open', fanFor(safe(500, 500)) === 'open')
check('exactly half left: open', fanFor(safe(250, 500)) === 'open')
check('a little left: half', fanFor(safe(100, 500)) === 'half')
check('used up: folded', fanFor(safe(0, 500)) === 'folded')
check('over: folded', fanFor(safe(-50, 500)) === 'folded')
check('short before payday: folded', fanFor(safe(500, 500, true)) === 'folded')
check('nothing usable at all: folded', fanFor(safe(0, 0)) === 'folded')

const s1 = homeScene({ safe: safe(400, 500, false, [{ dueDate: '2026-12-24', amount: 900, name: 'Meralco' }]), name: 'Mango', loggedToday: true, today: '2026-12-23', hour: 9, money })
check('envelope carries the first bill before payday', s1.envelope === 'Meralco' && s1.line!.includes('Meralco'), s1)
check('open fan says how much is free', s1.fan === 'open' && s1.line!.startsWith('₱400 of today'), s1)
const s2 = homeScene({ safe: safe(400, 500, false, [{ dueDate: '2026-12-24', amount: 900 }]), name: 'Mango', loggedToday: true, today: '2026-12-23', hour: 9, money })
check('unnamed bill still shows an envelope', s2.envelope === 'A bill', s2)
const s3 = homeScene({ safe: safe(400, 500), name: 'Mango', loggedToday: false, today: '2026-12-23', hour: 19, money })
check('evening with nothing logged nudges', s3.nudge && s3.line!.endsWith('Nothing logged today yet.'), s3)
const s4 = homeScene({ safe: safe(400, 500), name: 'Mango', loggedToday: false, today: '2026-12-23', hour: 10, money })
check('morning does not nudge', !s4.nudge && s4.envelope === null, s4)
const s5 = homeScene({ safe: null, name: 'Mango', loggedToday: true, today: '2026-12-23', hour: 10, money })
check('no safe-to-spend answer: no line', s5.fan === null && s5.line === null, s5)

check('HP follows what is left today', s1.hp!.pct === 80 && s1.hp!.tone === 'high', s1.hp)
check('the first bill stands across the field', s1.foe!.name === 'Meralco' && s1.foe!.days === 1, s1.foe)
check('no answer: no HP and nobody across', s5.hp === null && s5.foe === null)
check('short on cash: HP is empty', homeScene({ safe: safe(400, 500, true), name: 'M', loggedToday: true, today: '2026-12-23', hour: 9, money }).hp!.pct === 0)
check('HP colours', [100, 51, 50, 21, 20, 0].map(hpTone).join() === 'high,high,mid,mid,low,low')
check('HP stays within the bar', hpPct(-5, 100) === 0 && hpPct(500, 100) === 100 && hpPct(5, 0) === 0)
check('sky by hour', [12, 6, 18, 22, 3].map(skyFor).join() === 'day,dusk,dusk,night,night')
check('days across a month end', daysBetween('2026-12-23', '2027-01-05') === 13)

check('nest stages', [0, 1, 33, 65, 66, 99, 100, 140].map(nestStage).join() === '0,1,2,2,3,3,4,4')
check('nest with bad input', nestStage(NaN) === 0)

check('envelope: paid', envelopeState({ settled: true, dueDays: -3 }) === 'paid')
check('envelope: received', envelopeState({ type: 'income', settled: true, dueDays: 0 }) === 'received')
check('envelope: income to come', envelopeState({ type: 'income', settled: false, dueDays: -2 }) === 'income')
check('envelope: late', envelopeState({ settled: false, dueDays: -1 }) === 'late')
check('envelope: soon', envelopeState({ settled: false, dueDays: 3 }) === 'soon')
check('envelope: later', envelopeState({ settled: false, dueDays: 4 }) === 'later')
check('envelope: no due date', envelopeState({ settled: false, dueDays: null }) === 'later')

const road = roadTo(
  {
    days: 7,
    billsDue: [{ dueDate: '2026-12-26', amount: 1 }, { dueDate: '2026-12-26', amount: 1 }, { dueDate: '2026-12-20', amount: 1 }],
    plansDue: [{ date: '2026-12-30', type: 'expense', low: 1, high: 1 }],
  },
  '2026-12-23'
)
check('road: late bills wait at today, same-day bills share a spot, payday is the end', road.stops.map((s) => [s.at.toFixed(2), s.kind, s.count, s.late].join(':')).join() === '0.00:bill:1:true,0.43:bill:2:false,1.00:plan:1:false', road)
check('road: spots never overlap', roadTo({ days: 30, billsDue: Array.from({ length: 20 }, (_, i) => ({ dueDate: `2026-12-${i + 11}`, amount: 1 })), plansDue: [] }, '2026-12-11').stops.every((s, i, l) => !i || s.at - l[i - 1].at >= 0.17))
check('road: at least a day long', roadTo({ days: 0, billsDue: [], plansDue: [] }, '2026-12-23').days === 1)

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall passed')
