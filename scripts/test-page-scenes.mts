// Wishlist shop, Investments garden, Categories index and Trail map rules. Run: npx tsx scripts/test-page-scenes.mts
import { LANDS, affordable, entryNo, filledEntries, gainPctOf, growthFor, landAt, wareFor } from '../utils/page-scenes'
import { MAX_LEVEL, lookFor } from '../utils/pet'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

const names: Record<string, string> = { 'iPhone 17': 'phone', 'New running shoes': 'shoe', 'Sapatos ni Nanay': 'shoe', 'Trip to Baguio': 'plane', 'Wireless headphones': 'headphones', 'Gaming laptop': 'laptop', 'Smartwatch': 'watch', 'Carpet': 'gift', 'Birthday surprise': 'gift', '': 'gift', 'PS5': 'game', 'Standing desk': 'house' }
for (const [n, w] of Object.entries(names)) check(`"${n}" is a ${w}`, wareFor(n) === w, wareFor(n))

check('no answer yet, no claim', affordable(100, null) === null)
check('no price, no claim', affordable(0, 500) === null)
check('exactly enough fits', affordable(500, 500)!.fits === true)
check('a peso short does not fit', affordable(501, 500)!.fits === false && affordable(501, 500)!.short === 1)
check('short on bills: nothing covered', affordable(500, -200)!.pct === 0 && affordable(500, -200)!.short === 500)
check('never over 100%', affordable(10, 1e6)!.pct === 100)

check('gain counts returns', gainPctOf(1000, 1000, 50) === 5)
check('nothing put in: 0%', gainPctOf(0, 500, 0) === 0)
const stages = [[-40, 'droop'], [-10, 'droop'], [-9.9, 'sprout'], [0, 'sprout'], [1, 'leafy'], [10, 'bush'], [25, 'bloom'], [400, 'bloom']] as const
for (const [g, s] of stages) check(`${g}% is ${s}`, growthFor(g, false) === s, growthFor(g, false))
check('sold is picked whatever it made', growthFor(-50, true) === 'picked' && growthFor(50, true) === 'picked')
check('a broken number is a sprout', growthFor(NaN, false) === 'sprout')

check('entry numbers', entryNo(0) === 'No. 001' && entryNo(123) === 'No. 124')
const list = [{ id: 'food' }, { id: 'lunch', parentId: 'food', transactionCount: 3 }, { id: 'travel', transactionCount: 0 }, { id: 'odd', parentId: 'gone', transactionCount: 1 }]
const filled = filledEntries(list)
check('used, and its main one, are filled in', filled.has('lunch') && filled.has('food') && filled.has('odd'))
check('unused is not, and a missing parent is not counted', !filled.has('travel') && filled.size === 3, [...filled])

for (let l = 1; l <= MAX_LEVEL; l++) check(`level ${l} is in one land`, LANDS.filter((x) => l >= x.from && l <= x.to).length === 1)
for (const l of LANDS.slice(1)) check(`${l.name} starts where the pet grows`, lookFor(l.from) !== lookFor(l.from - 1))
check('past the end stays on the summit', landAt(99).id === 'summit')

console.log(failures ? `\n${failures} failed` : '\nall page scene checks passed')
process.exit(failures ? 1 : 0)
