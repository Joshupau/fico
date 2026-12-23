import type { WishlistPriority } from '@/types/wishlist'

export const PRIORITIES: { value: WishlistPriority; label: string; tone: string }[] = [
  { value: 'need', label: 'Need it', tone: 'bg-warning/15 text-warning' },
  { value: 'want', label: 'Want it', tone: 'bg-primary/10 text-primary' },
  { value: 'someday', label: 'Someday', tone: 'bg-secondary text-muted-foreground' },
]

/** Only plain web links are shown as links. */
export const safeUrl = (url?: string | null) => (url && /^https?:\/\//i.test(url.trim()) ? url.trim() : null)
