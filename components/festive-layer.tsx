'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { flakeAt, flakeCount, isChristmasTime, makeFlake, stepFlake, type Flake } from '@/utils/holiday'
import { useFestiveStore } from '@/store/festive-store'

/** Battles are full screen with nothing else showing, and the chats are for reading: no snow there. */
const NO_SNOW = ['/pet/battle', '/pet/live', '/pet/team', '/chat', '/pet/chat']

/**
 * True during the Christmas look, checked again every hour so it ends on its own. Read after the first
 * render, so the static page and the app agree. `setClass` also turns `html.xmas` on or off.
 */
export function useChristmas(setClass = false) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const check = () => {
      const now = isChristmasTime()
      setOn(now)
      if (setClass) document.documentElement.classList.toggle('xmas', now)
    }
    check()
    const id = window.setInterval(check, 60 * 60 * 1000)
    return () => window.clearInterval(id)
  }, [setClass])
  return on
}

/**
 * Falling pixel snow over the whole app during the Christmas look. Taps go straight through it, it
 * draws about 30 times a second, stops while the app is hidden, and is off for reduced motion and
 * when the user turns Snowfall off in Settings.
 */
export function Snowfall() {
  const on = useChristmas(true)
  const snow = useFestiveStore((s) => s.snow)
  const { pathname } = useLocation()
  const [still, setStill] = useState(true)
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const show = on && snow && !still && !NO_SNOW.includes(pathname)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!show || !canvas || !ctx) return
    let w = 0
    let h = 0
    let flakes: Flake[] = []
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const want = flakeCount(w, h)
      flakes = flakes.slice(0, want)
      while (flakes.length < want) flakes.push(makeFlake(w, h))
    }
    size()
    window.addEventListener('resize', size)

    let raf = 0
    let last = performance.now()
    let drawn = 0
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      if (t - drawn < 32) return
      drawn = t
      const dt = Math.min(0.1, (t - last) / 1000)
      last = t
      const dark = document.documentElement.classList.contains('dark')
      ctx.clearRect(0, 0, w, h)
      flakes = flakes.map((f) => stepFlake(f, dt, w, h))
      for (const f of flakes) {
        const { x, y } = flakeAt(f)
        ctx.globalAlpha = f.alpha
        // On the light theme a white flake would vanish, so it gets an icy edge.
        ctx.fillStyle = dark ? '#FFFFFF' : '#8FA9C9'
        ctx.fillRect(x, y, f.size, f.size)
        if (!dark && f.size > 2) {
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(x + 1, y + 1, f.size - 2, f.size - 2)
        }
      }
      ctx.globalAlpha = 1
    }
    const start = () => {
      cancelAnimationFrame(raf)
      if (document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    start()
    document.addEventListener('visibilitychange', start)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
      document.removeEventListener('visibilitychange', start)
    }
  }, [show])

  if (!show) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[45] h-full w-full" />
}
