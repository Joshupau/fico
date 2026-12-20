// Puts the categories someone actually uses first, so the one they want is usually already on screen
// when they add a transaction. Most used first; ties and unused ones keep the list's own order.

/* eslint-disable @typescript-eslint/no-explicit-any */
const idOf = (c: any): string => String(c?._id ?? c?.id ?? '')
const categoryIdOf = (t: any): string => {
  const c = t?.categoryId ?? t?.category_id ?? t?.category
  return String(c && typeof c === 'object' ? c._id ?? c.id ?? '' : c ?? '')
}

export function orderByUse<C>(categories: C[], recent: unknown[]): C[] {
  const uses = new Map<string, number>()
  for (const t of recent) {
    const id = categoryIdOf(t)
    if (id) uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  if (uses.size === 0) return categories
  return categories
    .map((c, i) => ({ c, i, n: uses.get(idOf(c)) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.c)
}
/* eslint-enable @typescript-eslint/no-explicit-any */
