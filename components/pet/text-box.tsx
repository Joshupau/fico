'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const MS_PER_LETTER = 22
/** Pages already typed out since the app opened. They show whole the next time, so nobody waits twice. */
const typed = new Set<string>()

/**
 * A handheld game's text box: the message types itself out, a tap finishes it, and the next tap
 * turns to the next page. The whole message is always there for screen readers, and the box keeps
 * the height of its longest page so nothing below moves.
 */
export function TextBox({ pages, speaker, loading, className }: { pages: string[]; speaker?: string; loading?: boolean; className?: string }) {
  const [page, setPage] = useState(0)
  const [done, setDone] = useState(false)
  const lineRef = useRef<HTMLSpanElement>(null)
  const index = pages.length ? page % pages.length : 0
  const text = loading ? '' : (pages[index] ?? '')
  const finish = useRef<() => void>(() => {})

  useEffect(() => {
    const el = lineRef.current
    if (!el || !text) return
    const whole = () => {
      typed.add(text)
      el.textContent = text
      setDone(true)
    }
    if (typed.has(text) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      whole()
      return
    }
    setDone(false)
    el.textContent = ''
    const letters = [...text]
    const start = performance.now()
    let frame = 0
    // Written straight to the node: typing never goes through React state.
    const tick = (now: number) => {
      const n = Math.floor((now - start) / MS_PER_LETTER)
      if (n >= letters.length) return whole()
      el.textContent = letters.slice(0, n).join('')
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    finish.current = () => {
      cancelAnimationFrame(frame)
      whole()
    }
    return () => cancelAnimationFrame(frame)
  }, [text])

  const more = pages.length > 1
  return (
    <button
      type="button"
      onClick={() => (done ? more && setPage(index + 1) : finish.current())}
      aria-label={loading ? 'Loading' : `${speaker ? speaker + ': ' : ''}${pages.join(' ')}`}
      className={cn('game-window relative block w-full px-4 pb-4 pt-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary', className)}
    >
      {speaker && <span className="block font-heading text-base leading-none text-primary">{speaker}</span>}
      <span aria-hidden="true" className="mt-1.5 grid text-[15px] leading-relaxed text-foreground">
        {/* Invisible copies hold the height of the longest page. */}
        {(pages.length ? pages : [' ']).map((p, i) => (
          <span key={i} className="invisible col-start-1 row-start-1">{p}</span>
        ))}
        {loading ? <span className="col-start-1 row-start-1">...</span> : <span ref={lineRef} className="col-start-1 row-start-1" />}
      </span>
      {more && done && <span aria-hidden="true" className="game-bob absolute bottom-1.5 right-3 text-xs leading-none text-destructive">▼</span>}
    </button>
  )
}
