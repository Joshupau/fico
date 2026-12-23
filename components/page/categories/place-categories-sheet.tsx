'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Loader2 } from '@/components/ui/icons'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSetCategoryParent } from '@/queries/user/category/categories'

type Option = { id: string; name: string; type: 'income' | 'expense'; icon?: string }

interface PlaceCategoriesSheetProps {
  open: boolean
  onClose: () => void
  /** The user's categories that have no main category yet. */
  unplaced: Option[]
  mains: Option[]
}

// Categories made before main categories existed (migration 0077) are placed one by one here.
// Nothing moves until Save, and only the rows given a main are changed.
export function PlaceCategoriesSheet({ open, onClose, unplaced, mains }: PlaceCategoriesSheetProps) {
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const { mutateAsync: setParent } = useSetCategoryParent()

  useEffect(() => {
    if (open) setPicks({})
  }, [open])

  const chosen = Object.entries(picks).filter(([, parentId]) => parentId)

  const save = async () => {
    setSaving(true)
    const placed: string[] = []
    try {
      for (const [id, parentId] of chosen) {
        await setParent({ id, parentId })
        placed.push(id)
      }
      toast.success(placed.length === 1 ? 'Category placed' : `${placed.length} categories placed`)
      onClose()
    } catch {
      // The failed one keeps its pick, so Save can be tried again for what's left.
      setPicks((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !placed.includes(id))))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <SheetContent className="sm:max-w-xl" showCloseButton={false}>
        <SheetHeader>
          <SheetTitle>Place your categories</SheetTitle>
          <SheetDescription>
            Pick a main category for each one. Their transactions stay as they are; reports add them up under the main.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          {unplaced.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {c.icon ? `${c.icon} ` : ''}
                  {c.name}
                </p>
                <p className="text-xs capitalize text-muted-foreground">{c.type}</p>
              </div>
              <Select value={picks[c.id] ?? ''} onValueChange={(v) => setPicks((p) => ({ ...p, [c.id]: v }))}>
                <SelectTrigger className="w-44 shrink-0 bg-secondary/30" aria-label={`Main category for ${c.name}`}>
                  <SelectValue placeholder="Pick a main" />
                </SelectTrigger>
                <SelectContent>
                  {mains
                    .filter((m) => m.type === c.type)
                    .map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.icon ? `${m.icon} ` : ''}
                        {m.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <SheetFooter className="px-6 pb-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Later
          </Button>
          <Button type="button" onClick={save} disabled={saving || chosen.length === 0} className="min-w-[100px]">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : chosen.length > 1 ? `Save ${chosen.length}` : 'Save'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
