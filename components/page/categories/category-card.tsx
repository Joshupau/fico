'use client'

import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { MoreVertical, Trash2, Edit2, Archive, ArchiveRestore, Hash, ArrowUpRight, ArrowDownLeft } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface CategoryActionsProps {
  id: string
  status?: 'active' | 'archived'
  onEdit?: (id: string) => void
  onArchive?: (id: string) => void
  onUnarchive?: (id: string) => void
  onDelete?: (id: string) => void
  /** Main categories (fixed defaults) can be hidden but not deleted. */
  canDelete?: boolean
  className?: string
}

// Shared by the grid card and the list row. Opened from a tap as well as a hover, since the app
// runs on phones where nothing hovers.
export function CategoryActions({ id, status = 'active', onEdit, onArchive, onUnarchive, onDelete, canDelete = true, className }: CategoryActionsProps) {
  const isArchived = status === 'archived'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={`h-8 w-8 rounded-lg hover:bg-secondary ${className ?? ''}`} aria-label="Category actions">
          <MoreVertical className="w-4 h-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!isArchived && (
          <DropdownMenuItem onClick={() => requestAnimationFrame(() => onEdit?.(id))} className="gap-2">
            <Edit2 className="w-4 h-4" />
            <span>Edit Category</span>
          </DropdownMenuItem>
        )}
        {isArchived ? (
          <DropdownMenuItem onClick={() => onUnarchive?.(id)} className="gap-2">
            <ArchiveRestore className="w-4 h-4" />
            <span>Unarchive</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => onArchive?.(id)} className="gap-2">
            <Archive className="w-4 h-4" />
            <span>Archive</span>
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => requestAnimationFrame(() => onDelete?.(id))}
              className="gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface CategoryCardProps {
  id: string
  name: string
  type: 'income' | 'expense'
  icon?: string
  color?: string
  status?: 'active' | 'archived'
  transactionCount?: number
  isMain?: boolean
  parentName?: string
  /** Its number in the index, like "No. 012". */
  no?: string
  /** False until the category is used once: the entry stays a dark shape. */
  filled?: boolean
  onEdit?: (id: string) => void
  onArchive?: (id: string) => void
  onUnarchive?: (id: string) => void
  onDelete?: (id: string) => void
}

/** One entry of the index: its number, its picture (a dark shape until first used) and how often it was logged. */
export function CategoryCard({
  id,
  name,
  type,
  icon,
  color = '#6366f1', // Default indigo
  status = 'active',
  transactionCount = 0,
  isMain = false,
  parentName,
  no,
  filled = true,
  onEdit,
  onArchive,
  onUnarchive,
  onDelete,
}: CategoryCardProps) {
  const isArchived = status === 'archived'
  const Arrow = type === 'income' ? ArrowUpRight : ArrowDownLeft
  return (
    <article className={cn('game-window relative flex min-w-0 flex-col p-2.5', isArchived && 'opacity-70')}>
      <div className="flex h-8 items-center justify-between gap-1">
        <span className="font-heading text-sm text-muted-foreground">{no}</span>
        <CategoryActions
          id={id}
          status={status}
          onEdit={onEdit}
          onArchive={onArchive}
          onUnarchive={onUnarchive}
          onDelete={onDelete}
          canDelete={!isMain}
          className="hit -mr-1 shrink-0"
        />
      </div>
      <div
        aria-hidden="true"
        className="grid h-18 place-items-center border-2 border-(--ink) text-white"
        style={{ backgroundColor: filled ? color : 'var(--secondary)' }}
      >
        {icon ? (
          <PixelEmoji emoji={icon} className={cn('size-13', !filled && 'opacity-30 brightness-0 dark:invert')} />
        ) : (
          <Hash className={cn('h-8 w-8', !filled && 'text-muted-foreground opacity-50')} />
        )}
      </div>
      <h3 className="mt-2 line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground">{name}</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {transactionCount > 0 ? `${transactionCount} logged` : filled ? 'Used below' : 'Not used yet'}
      </p>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Arrow aria-hidden="true" className={cn('h-3 w-3 shrink-0', type === 'income' ? 'text-success' : 'text-destructive')} />
        <span className="truncate">
          {type === 'income' ? 'Income' : 'Expense'}
          {isMain ? ' · Main' : parentName ? ` · in ${parentName}` : ''}
          {isArchived ? ' · Archived' : ''}
        </span>
      </p>
    </article>
  )
}
