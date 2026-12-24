// The Christmas look's dates and snowfall. Run: npx tsx scripts/test-holiday.mts
import { FESTIVE_SOUNDS, SOUNDS, soundFor, type SoundName } from '../lib/sound'
import { flakeAt, flakeCount, isChristmasTime, makeFlake, stepFlake } from '../utils/holiday'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

check('on from 1 December', isChristmasTime(new Date(2026, 11, 1, 0, 0)) && isChristmasTime(new Date(2026, 11, 24)))
check('still on New Year and Three Kings', isChristmasTime(new Date(2027, 0, 1)) && isChristmasTime(new Date(2027, 0, 6, 23, 59)))
check('off after 6 January', !isChristmasTime(new Date(2027, 0, 7)))
check('off in November and the rest of the year', !isChristmasTime(new Date(2026, 10, 30, 23, 59)) && !isChristmasTime(new Date(2026, 5, 15)))

check('few flakes on a phone, more on a PC, never a blizzard', flakeCount(390, 844) === 37 && flakeCount(1440, 900) === 110 && flakeCount(100, 100) === 24)
const rand = seeded(7)
const flakes = Array.from({ length: 500 }, () => makeFlake(390, 844, rand))
check('flakes are 2-4 px pixels', flakes.every((f) => [2, 3, 4].includes(f.size)))
check('flakes start on screen', flakes.every((f) => f.x >= 0 && f.x <= 390 && f.y >= 0 && f.y <= 844))
check('bigger flakes fall faster (nearer)', flakes.filter((f) => f.size === 4).every((f) => f.speed > 40) && flakes.filter((f) => f.size === 2).every((f) => f.speed < 47))
check('soft, never fully white', flakes.every((f) => f.alpha >= 0.45 && f.alpha <= 0.9))
let f = { ...flakes[0], y: 100 }
const next = stepFlake(f, 1, 390, 844, rand)
check('falls by its speed each second', Math.abs(next.y - (100 + f.speed)) < 1e-9)
f = { ...f, y: 845 + f.size }
const back = stepFlake(f, 0.016, 390, 844, rand)
check('one that falls off the bottom comes back at the top', back.y < 0)
const at = flakeAt(flakes[3])
check('drawn on whole pixels', Number.isInteger(at.x) && Number.isInteger(at.y))

// --- Christmas sounds ---------------------------------------------------------------------------
const festive = Object.keys(FESTIVE_SOUNDS) as SoundName[]
check('every bells sound replaces a real sound', festive.length >= 10 && festive.every((n) => n in SOUNDS))
check('bells in season, the usual sounds after', soundFor('coin', new Date(2026, 11, 24)) === FESTIVE_SOUNDS.coin && soundFor('coin', new Date(2027, 0, 7)) === SOUNDS.coin)
check('battle hits keep their usual sound', soundFor('hit', new Date(2026, 11, 24)) === SOUNDS.hit && soundFor('bump', new Date(2026, 11, 24)) === SOUNDS.bump)
const notes = festive.flatMap((n) => FESTIVE_SOUNDS[n]!.map((x) => [n, x] as const))
check('bells notes are playable', notes.every(([, [, a, b, at, len, vol]]) => a > 0 && b > 0 && at >= 0 && len > 0 && vol > 0 && vol <= 0.3), notes.find(([, [, a, b, at, len, vol]]) => !(a > 0 && b > 0 && at >= 0 && len > 0 && vol > 0 && vol <= 0.3)))
const longest = (n: SoundName) => Math.max(...(FESTIVE_SOUNDS[n] ?? []).map(([, , , at, len]) => at + len))
const usual = (n: SoundName) => Math.max(...(SOUNDS[n] as [string, number, number, number, number, number][]).map(([, , , at, len]) => at + len))
check('bells are about as long as the usual sound', festive.every((n) => longest(n) <= usual(n) + 0.5), festive.map((n) => [n, longest(n), usual(n)]))
check('taps stay short', longest('select') <= 0.15 && longest('step') <= 0.06)

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall holiday checks passed')
