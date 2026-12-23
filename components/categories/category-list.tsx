'use client'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { EmptyState } from '@/components/peacock-mascot'
import React, { useState, useMemo } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Plus, Hash, LayoutGrid, List } from '@/components/ui/icons'
import CategoryModal from './category-modal'
import {
  useListCategories,
  useArchiveCategory,
  useUnarchiveCategory,
  useDeleteCategory,
} from '@/queries/user/category/categories'
import { useTopCategories } from '@/queries/user/transaction/transaction'
import { CategoryCard, CategoryActions } from '@/components/page/categories/category-card'
import { DeleteCategoryDialog } from '@/components/page/categories/delete-category-dialog'
import { PlaceCategoriesSheet } from '@/components/page/categories/place-categories-sheet'
import { HpBar } from '@/components/pet/hp-bar'
import { entryNo, filledEntries } from '@/utils/page-scenes'
import { groupCategories, hasMainCategories, isMainCategory, unplacedCategories } from '@/lib/category-groups'

interface CategoryViewModel {
  id: string
  name: string
  type: 'income' | 'expense'
  icon?: string
  color?: string
  status?: 'active' | 'archived'
  transactionCount?: number
  key?: string | null
  parentId?: string | null
  isMain?: boolean
  parentName?: string
}

interface CategoryApiItem {
  _id?: string
  id?: string
  name?: string
  type?: string
  icon?: string
  color?: string
  status?: string
  key?: string | null
  parentId?: string | null
}

const normalizeCategory = (
  category: CategoryApiItem,
  index: number,
  transactionCountByCategoryId: Record<string, number>
): CategoryViewModel => {
  const resolvedId = category._id ?? category.id ?? `category-${index}`

  return {
    id: resolvedId,
    name: category.name || 'Untitled Category',
    type: (category.type === 'income' ? 'income' : 'expense') as 'income' | 'expense',
    icon: category.icon,
    color: category.color,
    status: (category.status === 'archived' ? 'archived' : 'active') as 'active' | 'archived',
    transactionCount: transactionCountByCategoryId[resolvedId] ?? 0,
    key: category.key ?? null,
    parentId: category.parentId ?? null,
    isMain: isMainCategory(category),
  }
}

export default function CategoryList({ searchQuery = '' }: { searchQuery?: string }) {
  const [open, setOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<CategoryViewModel | null>(null)
  const [deletingCategory, setDeletingCategory] = useState<CategoryViewModel | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [statusView, setStatusView] = useState<'active' | 'archived'>('active')
  const [placing, setPlacing] = useState(false)

  const { data: activeResponse, isLoading: activeLoading } = useListCategories({ limit: '200' })
  const { data: archivedResponse, isLoading: archivedLoading } = useListCategories({ limit: '200', status: 'archived' })
  const categoryResponse = statusView === 'archived' ? archivedResponse : activeResponse
  const isLoading = statusView === 'archived' ? archivedLoading : activeLoading
  const { mutate: archiveCategory } = useArchiveCategory()
  const { mutate: unarchiveCategory } = useUnarchiveCategory()
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory()
  const { data: expenseBreakdownResponse, isSuccess: expenseCounted } = useTopCategories({ period: 'all', type: 'expense' })
  const { data: incomeBreakdownResponse, isSuccess: incomeCounted } = useTopCategories({ period: 'all', type: 'income' })

  const transactionCountByCategoryId = useMemo(() => {
    const rows = [
      ...(expenseBreakdownResponse?.data?.breakdown ?? []),
      ...(incomeBreakdownResponse?.data?.breakdown ?? []),
    ]
    return rows.reduce((acc: Record<string, number>, row: any) => {
      if (row.categoryId) acc[row.categoryId] = row.count
      return acc
    }, {})
  }, [expenseBreakdownResponse, incomeBreakdownResponse])

  const toViewModels = (response: typeof activeResponse) => {
    const responseData = response?.data as
      | CategoryApiItem[]
      | { items?: CategoryApiItem[]; categories?: CategoryApiItem[] }
      | undefined
    const items = Array.isArray(responseData)
      ? responseData
      : responseData?.items ?? responseData?.categories ?? []
    return items.map((category, categoryIndex) => normalizeCategory(category, categoryIndex, transactionCountByCategoryId))
  }

  const activeCategories = useMemo(
    () => {
      const list = toViewModels(activeResponse)
      const names = new Map(list.map((c) => [c.id, c.name]))
      return list.map((c) => ({ ...c, parentName: c.parentId ? names.get(c.parentId) : undefined }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeResponse, transactionCountByCategoryId]
  )

  const categories = useMemo(() => {
    const all = statusView === 'archived' ? toViewModels(categoryResponse) : activeCategories
    const query = searchQuery.trim().toLowerCase()
    return query ? all.filter((c) => c.name.toLowerCase().includes(query)) : all
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusView, categoryResponse, activeCategories, searchQuery, transactionCountByCategoryId])

  const archivedCount = useMemo(() => toViewModels(archivedResponse).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [archivedResponse])

  const findCategory = (id: string) => categories.find((c) => c.id === id) ?? null

  // Grouped under main categories (0077) on the plain active view; search and archived stay flat.
  const grouped = statusView === 'active' && !searchQuery.trim() && hasMainCategories(activeCategories)
  const groups = useMemo(() => (grouped ? groupCategories(categories) : []), [grouped, categories])
  const unplaced = useMemo(() => unplacedCategories(activeCategories), [activeCategories])
  const mains = useMemo(() => activeCategories.filter((c) => c.isMain), [activeCategories])

  // The index: numbers follow the order on screen, and stay with their entry while searching.
  const filled = useMemo(() => filledEntries(activeCategories), [activeCategories])
  const counted = expenseCounted && incomeCounted
  const numbers = useMemo(() => {
    const order = hasMainCategories(activeCategories) ? groupCategories(activeCategories).flatMap((g) => (g.main ? [g.main, ...g.subs] : g.subs)) : activeCategories
    return new Map(order.map((c, i) => [c.id, entryNo(i)]))
  }, [activeCategories])

  const renderCategory = (c: CategoryViewModel, inGroup = false) =>
    viewMode === 'grid' ? (
      <CategoryCard
        key={c.id}
        {...c}
        parentName={inGroup ? undefined : c.parentName}
        no={numbers.get(c.id)}
        // Until the counts are in, nothing is shown as unused.
        filled={!counted || c.status === 'archived' || filled.has(c.id)}
        {...actions}
      />
    ) : (
      <div
        key={c.id}
        className={`p-4 bg-card border border-border rounded-xl flex justify-between items-center hover:border-primary/30 transition-ui ${
          c.status === 'archived' ? 'opacity-70' : ''
        } ${inGroup && !c.isMain ? 'ml-6' : ''}`}
      >
        <div className="flex items-center gap-4 min-w-0">
          <div
            className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-white"
            style={{ backgroundColor: c.color }}
          >
            {c.icon ? <PixelEmoji emoji={c.icon} className="size-8" /> : <Hash className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-foreground truncate">{c.name}</div>
            <div className="text-xs text-muted-foreground capitalize truncate">
              {c.isMain ? 'Main · ' : ''}{c.type}{c.status === 'archived' ? ' · Archived' : ''}
              {!inGroup && c.parentName ? ` · in ${c.parentName}` : ''}
            </div>
          </div>
        </div>
        <CategoryActions id={c.id} status={c.status} canDelete={!c.isMain} {...actions} />
      </div>
    )

  const listClass = viewMode === 'grid' ? 'grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-5' : 'space-y-3'

  const handleArchive = (categoryId: string) => {
    archiveCategory(
      { id: categoryId },
      { onSuccess: () => toast.success('Category archived. It stays on past transactions.') }
    )
  }

  const handleUnarchive = (categoryId: string) => {
    unarchiveCategory({ id: categoryId }, { onSuccess: () => toast.success('Category restored') })
  }

  const handleDelete = (replacementId: string | null) => {
    if (!deletingCategory) return
    deleteCategory(
      { id: deletingCategory.id, replacementId },
      {
        onSuccess: () => {
          toast.success('Category deleted')
          setDeletingCategory(null)
        },
      }
    )
  }

  const actions = {
    onEdit: (id: string) => setSelectedCategory(findCategory(id)),
    onArchive: handleArchive,
    onUnarchive: handleUnarchive,
    onDelete: (id: string) => setDeletingCategory(findCategory(id)),
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2 bg-secondary/50 p-1 rounded-xl">
          <Button
            size="sm"
            variant={statusView === 'active' ? 'secondary' : 'ghost'}
            className="h-8 rounded-md"
            onClick={() => setStatusView('active')}
          >
            Active
          </Button>
          <Button
            size="sm"
            variant={statusView === 'archived' ? 'secondary' : 'ghost'}
            className="h-8 rounded-md"
            onClick={() => setStatusView('archived')}
          >
            Archived{archivedCount > 0 ? ` (${archivedCount})` : ''}
          </Button>
        </div>
        <div className="flex items-center gap-2 bg-secondary/50 p-1 rounded-xl">
          <Button
            size="icon"
            variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
            className="h-8 w-8 rounded-md"
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            className="h-8 w-8 rounded-md"
            onClick={() => setViewMode('list')}
          >
            <List className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {statusView === 'active' && counted && activeCategories.length > 0 && (
        <div className="game-window px-4 py-3">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-heading text-lg leading-tight text-foreground">Index</span>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {filled.size} of {activeCategories.length} filled in
            </span>
          </p>
          <HpBar kind="exp" tag="" pct={(filled.size / activeCategories.length) * 100} className="mt-2" />
          <p className="mt-1.5 text-xs text-muted-foreground">An entry fills in the first time you log with it.</p>
        </div>
      )}

      {statusView === 'active' && unplaced.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {unplaced.length === 1 ? '1 category needs a main category' : `${unplaced.length} categories need a main category`}
            </p>
            <p className="text-xs text-muted-foreground">So reports can add them up with the rest.</p>
          </div>
          <Button size="sm" className="rounded-full" onClick={() => setPlacing(true)}>
            Place them
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className={viewMode === 'grid' ? "grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-5" : "space-y-3"}>
          {[...Array(6)].map((_, index) => (
            <div key={index} className="h-32 rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : grouped && viewMode === 'grid' && categories.length > 0 ? (
        // The index runs straight through: each main category, then the ones under it.
        <div className={listClass}>
          {groups.flatMap((g) => (g.main ? [g.main, ...g.subs] : g.subs)).map((c) => renderCategory(c))}
        </div>
      ) : grouped && categories.length > 0 ? (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.main?.id ?? 'unplaced'} aria-label={g.main ? g.main.name : 'Not placed yet'}>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
                {g.main ? <>{g.main.icon && <PixelEmoji emoji={g.main.icon} />} {g.main.name}</> : 'Not placed yet'}
                {g.main && <span className="ml-2 text-xs font-normal capitalize">{g.main.type}</span>}
              </h2>
              <div className={listClass}>
                {(g.main ? [g.main, ...g.subs] : g.subs).map((c) => renderCategory(c, true))}
              </div>
            </section>
          ))}
        </div>
      ) : categories.length > 0 ? (
        <div className={listClass}>
          {categories.map((c) => renderCategory(c))}
        </div>
      ) : statusView === 'archived' || searchQuery.trim() ? (
        <div className="px-6 py-12 bg-card/30 border border-dashed border-border rounded-2xl">
          <EmptyState
            pose="advisor"
            title={searchQuery.trim() ? 'No matching categories' : 'No archived categories'}
            description={searchQuery.trim() ? 'Try a different name.' : 'Categories you archive show up here, ready to bring back.'}
          />
        </div>
      ) : (
        <div className="px-6 py-12 bg-card/30 border border-dashed border-border rounded-2xl">
          <EmptyState pose="advisor" title="No categories found in your account" description="Categories help you see where your money goes.">
            <Button size="lg" className="rounded-full px-8" onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create First Category
            </Button>
          </EmptyState>
        </div>
      )}

      <CategoryModal open={open} onClose={() => setOpen(false)} />
      <CategoryModal open={!!selectedCategory} onClose={() => setSelectedCategory(null)} category={selectedCategory} />
      <DeleteCategoryDialog
        open={!!deletingCategory}
        onOpenChange={(nextOpen) => !nextOpen && setDeletingCategory(null)}
        onConfirm={handleDelete}
        categoryName={deletingCategory?.name ?? ''}
        transactionCount={deletingCategory?.transactionCount ?? 0}
        replacements={activeCategories.filter((c) => c.type === deletingCategory?.type && c.id !== deletingCategory?.id)}
        isDeleting={isDeleting}
      />
      <PlaceCategoriesSheet open={placing} onClose={() => setPlacing(false)} unplaced={unplaced} mains={mains} />
    </div>
  )
}

