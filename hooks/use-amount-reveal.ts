'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSettingsStore } from '@/store/settings-store'

/** A single amount tapped open stays visible this long. */
export const REVEAL_ONE_MS = 10_000
/** "Show amounts" for a whole page stays on this long. */
export const REVEAL_ALL_MS = 30_000

/**
 * Visible for `ms`, then hidden again. Also hides the moment the app goes to the background, so a
 * revealed amount is never what shows when it comes back.
 */
export function useTimedReveal(ms: number): [boolean, () => void] {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (!revealed) return
    const timer = window.setTimeout(() => setRevealed(false), ms)
    const onHide = () => document.visibilityState === 'hidden' && setRevealed(false)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [revealed, ms])

  const toggle = useCallback(() => setRevealed((v) => !v), [])
  return [revealed, toggle]
}

/**
 * Page-level "show amounts". "Hide amounts when I open the app" is read once, when the page
 * mounts: changing it in Settings takes effect next time, and never reveals what is already on
 * screen. With it on, a reveal turns itself off after REVEAL_ALL_MS.
 */
export function useRevealAll(): [boolean, () => void] {
  const [startHidden] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  const [timed, toggleTimed] = useTimedReveal(REVEAL_ALL_MS)
  const [plain, setPlain] = useState(true)
  const togglePlain = useCallback(() => setPlain((v) => !v), [])
  return startHidden ? [timed, toggleTimed] : [plain, togglePlain]
}

/**
 * "Hide amounts when I open the app", read once when the component mounts. Use it instead of
 * reading the setting live: turning the setting off in Settings must never reveal what is already
 * on screen, and turning it on applies the next time a page opens.
 */
export function useHiddenOnOpen(): boolean {
  const [hidden] = useState(() => useSettingsStore.getState().hideAmountsOnOpen)
  return hidden
}
