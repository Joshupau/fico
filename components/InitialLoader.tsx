"use client"

import { useEffect, useState } from 'react'
import { FicoLoading } from '@/components/ui/fico-loading'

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
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-background transition-opacity duration-250 ease-out"
      style={{ opacity: fadingOut ? 0 : 1 }}
    >
      <FicoLoading />
    </div>
  )
}
