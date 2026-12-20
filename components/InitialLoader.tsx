"use client"

import { useEffect, useState } from 'react'
import { PeacockMascot } from '@/components/peacock-mascot'

/**
 * Shown from the server-rendered HTML until the app hydrates: the full animated Fico, hopping
 * (still for reduced motion, via the pk-* rules in globals.css), on the theme's background.
 */
export default function InitialLoader() {
  const [visible, setVisible] = useState(true)
  const [fadingOut, setFadingOut] = useState(false)

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadingOut(true), 0)
    const removeTimer = setTimeout(() => setVisible(false), 300)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(removeTimer)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      id="app-loading"
      role="status"
      aria-label="Loading Fico"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-3 bg-background transition-opacity duration-250 ease-out"
      style={{ opacity: fadingOut ? 0 : 1 }}
    >
      <PeacockMascot pose="happy" className="h-32 w-32" label="" />
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.2s]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:0.4s]" />
      </div>
    </div>
  )
}
