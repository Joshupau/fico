// Plans with friends (fico-api 0086): settle-up steps, equal splits and the wallet rule.
// Run: npx tsx scripts/test-shared-plans.mts
import { othersPart, planProgress, settleUp, sharesOk, splitEqually, walletPlanForCost } from '../utils/shared-plans'

let failed = 0
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`)
}

// Equal split keeps every centavo.
eq('100 / 3', splitEqually(100, ['a', 'b', 'c']), { a: 33.34, b: 33.33, c: 33.33 })
eq('split adds up', sharesOk(100, splitEqually(100, ['a', 'b', 'c'])), true)
eq('custom shares must add up', sharesOk(100, { a: 50, b: 40 }), false)
eq('no one picked', sharesOk(100, {}), false)

// I paid 6000 hotel for 3, Migs paid 2700 bus for 3, Ana paid me back 1000.
const bal = [
  { id: 'me', balance: 6000 - 2000 - 900 - 1000 },
  { id: 'migs', balance: 2700 - 2000 - 900 },
  { id: 'ana', balance: -2000 - 900 + 1000 },
]
eq('balances add to 0', Math.round(bal.reduce((s, b) => s + b.balance, 0) * 100), 0)
eq('settle up', settleUp(bal), [
  { from: 'ana', to: 'me', amount: 1900 },
  { from: 'migs', to: 'me', amount: 200 },
])
eq('all settled', settleUp([{ id: 'a', balance: 0 }, { id: 'b', balance: 0 }]), [])
eq('centavos', settleUp([{ id: 'a', balance: -33.33 }, { id: 'b', balance: -33.33 }, { id: 'c', balance: 66.66 }]), [
  { from: 'a', to: 'c', amount: 33.33 },
  { from: 'b', to: 'c', amount: 33.33 },
])

// Counted once in my own wallets.
eq('I paid: share is spending, rest is lent', walletPlanForCost(true, 3000, 1000), { expense: 1000, lent: 2000 })
eq('someone else paid: nothing now', walletPlanForCost(false, 3000, 1000), { expense: 0, lent: 0 })
eq('paid for others only', othersPart(3000, 0), 3000)

eq('save progress', planProgress('save', 60000, 10500, 0).pct, 17.5)
eq('event over budget', planProgress('event', 1000, 0, 1200).over, true)
eq('no target', planProgress('save', null, 50, 0).target, null)

if (failed) {
  console.error(`${failed} failed`)
  process.exit(1)
}
console.log('all passed')
