// Main and sub categories (migration 0077). A main category is one of the fixed defaults: it has a
// `key` and no parent. A user's own category sits under one main through `parentId`. Before 0077 is
// on the server no row has a key, so nothing is a main and every list stays flat as before.

export type CategoryLike = {
  id?: string
  _id?: string
  name?: string
  type?: string
  key?: string | null
  parentId?: string | null
}

export const categoryId = (c: CategoryLike) => String(c._id ?? c.id ?? '')

export const isMainCategory = (c: CategoryLike) => !!c.key && !c.parentId

/** True once the server has fixed main categories, so forms can ask for one. */
export const hasMainCategories = (list: CategoryLike[]) => list.some(isMainCategory)

export type CategoryGroup<T extends CategoryLike> = { main: T | null; subs: T[] }

/**
 * Groups a list by main category, mains in name order with their subs under them. Categories with
 * no main (made before 0077, or whose main is hidden) come last in a group with `main: null`.
 */
export function groupCategories<T extends CategoryLike>(list: T[]): CategoryGroup<T>[] {
  const byName = (a: T, b: T) => (a.name ?? '').localeCompare(b.name ?? '')
  const mains = list.filter(isMainCategory).sort(byName)
  const mainIds = new Set(mains.map(categoryId))
  const groups: CategoryGroup<T>[] = mains.map((main) => ({
    main,
    subs: list.filter((c) => c.parentId === categoryId(main)).sort(byName),
  }))
  const loose = list.filter((c) => !isMainCategory(c) && !(c.parentId && mainIds.has(c.parentId))).sort(byName)
  if (loose.length) groups.push({ main: null, subs: loose })
  return groups
}

/** The list in picker order: each main followed by its subs, then anything without a main. */
export function pickerOrder<T extends CategoryLike>(list: T[]): T[] {
  if (!hasMainCategories(list)) return list
  return groupCategories(list).flatMap((g) => (g.main ? [g.main, ...g.subs] : g.subs))
}

/** The user's own categories that still need a main: not a main themselves and no parent. */
export const unplacedCategories = <T extends CategoryLike>(list: T[]) =>
  hasMainCategories(list) ? list.filter((c) => !c.key && !c.parentId) : []
