// Plans with friends (fico-api 0086): the math the screens need, kept apart so it can be tested.
//
// Balances come from the server (paid for others − own shares + paid back − got back). From them we
// work out the fewest "A pays B" steps to settle everyone, split a cost equally to the centavo, and
// how far a plan is toward its target or budget.

export interface Balance {
  id: string
  balance: number
}

export interface Transfer {
  from: string
  to: string
  amount: number
}

const cents = (n: number) => Math.round(n * 100)

/** Fewest payments to bring every balance to zero: the biggest debtor pays the biggest creditor first. */
export function settleUp(balances: Balance[]): Transfer[] {
  const owe = balances.filter((b) => cents(b.balance) < 0).map((b) => ({ id: b.id, left: -cents(b.balance) }))
  const get = balances.filter((b) => cents(b.balance) > 0).map((b) => ({ id: b.id, left: cents(b.balance) }))
  owe.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))
  get.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))
  const out: Transfer[] = []
  let i = 0
  let j = 0
  while (i < owe.length && j < get.length) {
    const amount = Math.min(owe[i].left, get[j].left)
    if (amount > 0) out.push({ from: owe[i].id, to: get[j].id, amount: amount / 100 })
    owe[i].left -= amount
    get[j].left -= amount
    if (owe[i].left === 0) i++
    if (get[j].left === 0) j++
  }
  return out
}

/** Split an amount equally; the odd centavos go to the first people so the shares add up exactly. */
export function splitEqually(amount: number, ids: string[]): Record<string, number> {
  if (!ids.length) return {}
  const total = cents(amount)
  const base = Math.floor(total / ids.length)
  let extra = total - base * ids.length
  const out: Record<string, number> = {}
  for (const id of ids) {
    out[id] = (base + (extra > 0 ? 1 : 0)) / 100
    if (extra > 0) extra--
  }
  return out
}

export const sharesTotal = (shares: Record<string, number>) => Object.values(shares).reduce((s, n) => s + cents(n), 0) / 100

/** The shares add up to the amount (to the centavo) and none is negative. */
export const sharesOk = (amount: number, shares: Record<string, number>) =>
  amount > 0 && Object.keys(shares).length > 0 && Object.values(shares).every((n) => n >= 0) && cents(sharesTotal(shares)) === cents(amount)

/** How far along a plan is: saved toward the target, or spent against the budget. */
export function planProgress(kind: 'save' | 'event', target: number | null, saved: number, spent: number) {
  const done = kind === 'save' ? saved : spent
  if (!target || target <= 0) return { done, target: null, pct: 0, left: null, over: false }
  const left = target - done
  return { done, target, pct: Math.max(0, Math.min(100, (done / target) * 100)), left: Math.max(0, left), over: kind === 'event' && left < 0 }
}

/** How much of my own money a cost I paid was for other people: what they owe me for it. */
export const othersPart = (amount: number, myShare: number) => Math.max(0, cents(amount) - cents(myShare)) / 100

/**
 * What logging a cost in my own wallet does, so it's counted once:
 *  - I paid: my share is an ordinary expense; the rest is money lent to the others (a lending row, so it
 *    isn't spending) that comes back when they settle up with me.
 *  - Someone else paid: nothing leaves my wallet now. It does when I pay them back (a settle-up).
 */
export function walletPlanForCost(paidByMe: boolean, amount: number, myShare: number) {
  if (!paidByMe) return { expense: 0, lent: 0 }
  return { expense: Math.min(cents(myShare), cents(amount)) / 100, lent: othersPart(amount, myShare) }
}
