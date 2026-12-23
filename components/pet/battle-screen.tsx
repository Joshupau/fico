'use client'

// Battles take the whole screen: no top bar, tab bar, plus button or chat button, like a handheld game
// switching to its battle scene. Drawn into <body> so no page layout (or Ionic's page containment) can
// clip it. Only while the page that opened it is the one on screen: leaving by the back gesture hides it.

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

/** `fill` makes the inside exactly one screen tall instead of scrolling, for the Map: its land stretches into the room left. */
export function BattleScreen({ children, label = 'Battle', fill = false }: { children: ReactNode; label?: string; fill?: boolean }) {
  const { pathname } = useLocation()
  const [home] = useState(pathname)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  // Nothing behind it should scroll on a phone.
  const shown = mounted && pathname === home
  useEffect(() => {
    if (!shown) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = before
    }
  }, [shown])
  if (!shown) return null
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={label} className={cn('fixed inset-0 z-[60] overscroll-contain bg-background text-foreground', fill ? 'overflow-hidden' : 'overflow-y-auto')}>
      <div
        className={cn(
          'mx-auto max-w-3xl px-4 pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-6',
          fill ? 'flex h-full flex-col pb-[calc(env(safe-area-inset-bottom)+0.75rem)]' : 'pb-[calc(env(safe-area-inset-bottom)+1.5rem)]',
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
