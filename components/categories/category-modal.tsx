"use client"
import React, { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import toast from 'react-hot-toast'
import { 
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useBaselineExcludedCategoryIds,
  useCreateCategory,
  useListCategories,
  useSetCategoryExcludeFromBaseline,
  useSetCategoryParent,
  useUpdateCategory,
} from '@/queries/user/category/categories'
import { Loader2 } from '@/components/ui/icons'
import { categoryId, groupCategories, isMainCategory, type CategoryLike } from '@/lib/category-groups'

const categorySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(['income', 'expense']),
  color: z.string().optional(),
  icon: z.string().optional(),
  excludeFromBaseline: z.boolean().optional(),
  parentId: z.string().optional(),
})

type CategoryFormValues = z.infer<typeof categorySchema>

type CategorySeed = {
  id: string
  name?: string
  type?: 'income' | 'expense'
  color?: string
  icon?: string
  key?: string | null
  parentId?: string | null
}

type MainOption = CategoryLike & { icon?: string; color?: string }

export default function CategoryModal({ open, onClose, category }: { open: boolean; onClose: () => void; category?: CategorySeed | null }) {
  const { data: listResponse, refetch } = useListCategories({ limit: '200' })
  const { mutate: setParent, isPending: isMoving } = useSetCategoryParent()
  const { mutate: createCategory, isPending } = useCreateCategory()
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory()
  const { data: excludedIds = [] } = useBaselineExcludedCategoryIds()
  const { mutate: setExcludeFromBaseline } = useSetCategoryExcludeFromBaseline()
  const isEdit = !!category
  const editingMain = !!category && isMainCategory(category)
  const allCategories = useMemo<MainOption[]>(() => {
    const data = listResponse?.data as { items?: MainOption[] } | MainOption[] | undefined
    return Array.isArray(data) ? data : data?.items ?? []
  }, [listResponse])
  const wasExcluded = !!category && excludedIds.includes(category.id)
  
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      type: 'expense',
      color: '#6366f1',
      icon: '📂',
    },
  })

  useEffect(() => {
    if (!open) return

    if (category) {
      form.reset({
        name: category.name || '',
        type: category.type || 'expense',
        color: category.color || '#6366f1',
        icon: category.icon || '📂',
        excludeFromBaseline: wasExcluded,
      })
      return
    }

    form.reset({
      name: '',
      type: 'expense',
      color: '#6366f1',
      icon: '📂',
      excludeFromBaseline: false,
      parentId: '',
    })
  }, [open, category, form, wasExcluded])

  // Pick a main category for everything the user adds (migration 0077). Mains themselves stay on top.
  const type = form.watch('type')
  const parentId = form.watch('parentId') || ''
  const mains = useMemo(
    () => groupCategories(allCategories.filter((c) => c.type === type)).flatMap((g) => (g.main ? [g.main] : [])),
    [allCategories, type]
  )
  const askForMain = mains.length > 0 && !editingMain

  useEffect(() => {
    if (open && category) form.setValue('parentId', category.parentId ?? '')
  }, [open, category, form])

  const pickMain = (id: string) => {
    form.setValue('parentId', id, { shouldValidate: true })
    form.clearErrors('parentId')
    if (isEdit) return
    const main = mains.find((m) => categoryId(m) === id)
    if (main?.icon) form.setValue('icon', main.icon)
    if (main?.color) form.setValue('color', main.color)
  }

  // Saved separately from the category itself, so it also works for the default categories.
  const saveExcludeFromBaseline = (id: string | undefined, data: CategoryFormValues, current: boolean) => {
    const exclude = data.type === 'expense' && !!data.excludeFromBaseline
    if (id && exclude !== current) setExcludeFromBaseline({ id, exclude })
  }

  const onSubmit = (data: CategoryFormValues) => {
    if (askForMain && !data.parentId) {
      form.setError('parentId', { message: 'Pick the main category it belongs to' })
      return
    }
    if (isEdit && category) {
      // Moving under another main is its own call; a default category can't move (it is a main).
      const moveTo = askForMain && data.parentId && data.parentId !== (category.parentId ?? '') ? data.parentId : null
      updateCategory({
        id: category.id,
        name: data.name,
        color: data.color,
        icon: data.icon,
      }, {
        // Editing a default category saves it as the user's own copy, which has a new id.
        onSuccess: (response) => {
          const savedId = response?.data?.id ?? category.id
          saveExcludeFromBaseline(savedId, data, wasExcluded)
          if (moveTo) setParent({ id: savedId, parentId: moveTo })
          toast.success('Category updated successfully')
          refetch()
          form.reset()
          onClose()
        },
        onError: (error: any) => {
          toast.error(error?.response?.data?.message || 'Failed to update category')
        }
      })
      return
    }

    createCategory({ name: data.name, type: data.type, color: data.color, icon: data.icon, parentId: data.parentId || null }, {
      onSuccess: (response) => {
        saveExcludeFromBaseline(response?.data?.id, data, false)
        toast.success('Category created successfully')
        refetch()
        form.reset()
        onClose()
      },
      onError: (error: any) => {
        toast.error(error?.response?.data?.message || 'Failed to create category')
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <SheetContent className="sm:max-w-xl" showCloseButton={false}>
        <SheetHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <SheetTitle>{isEdit ? 'Edit Category' : 'Create New Category'}</SheetTitle>
              <SheetDescription>Manage the label, color, and icon for a category.</SheetDescription>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="max-md:hidden rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label="Close"
            >
              X
            </button>
          </div>
        </SheetHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Name</label>
            <Input 
              {...form.register('name')} 
              placeholder="e.g. Groceries, Salary..." 
              className="bg-secondary/30"
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Type</label>
            <Select 
              onValueChange={(value) => { form.setValue('type', value as 'income' | 'expense'); form.setValue('parentId', '') }}
              defaultValue={form.getValues('type')}
              disabled={isEdit}
            >
              <SelectTrigger className="bg-secondary/30 w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="expense">Expense</SelectItem>
                <SelectItem value="income">Income</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {askForMain && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Main category</label>
              <Select value={parentId} onValueChange={pickMain}>
                <SelectTrigger className="bg-secondary/30 w-full" aria-invalid={!!form.formState.errors.parentId}>
                  <SelectValue placeholder="Where does it belong?" />
                </SelectTrigger>
                <SelectContent>
                  {mains.map((m) => (
                    <SelectItem key={categoryId(m)} value={categoryId(m)}>
                      {m.icon ? `${m.icon} ` : ''}{m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.parentId ? (
                <p className="text-xs text-destructive">{form.formState.errors.parentId.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Reports add it up under this main category.</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium focus:outline-none">Color</label>
              <div className="flex items-center gap-2">
                <Input 
                  type="color" 
                  {...form.register('color')} 
                  className="h-10 w-full p-1 bg-secondary/30 border-none cursor-pointer"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Icon (Emoji)</label>
              <Input 
                {...form.register('icon')} 
                placeholder="📂" 
                className="bg-secondary/30"
              />
            </div>
          </div>

          {form.watch('type') === 'expense' && (
            <div className="bg-secondary/20 p-4 rounded-xl border border-border/50">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Leave out of baseline</p>
                  <p className="text-xs text-muted-foreground">For spending that isn&apos;t part of a normal month, like travel or ATM cash.</p>
                </div>
                <Switch
                  checked={!!form.watch('excludeFromBaseline')}
                  onCheckedChange={(checked) => form.setValue('excludeFromBaseline', checked)}
                />
              </div>
            </div>
          )}

          <SheetFooter className="px-0 pt-4 border-t-0">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isPending || isUpdating || isMoving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || isUpdating} className="min-w-[100px]">
              {isPending || isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Save Category' : 'Create Category'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

