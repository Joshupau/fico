'use client'

// How walking feels on the Map and in rooms: the first step from standing eases in (the pet has to get
// going), later steps glide at an even pace, a little dust kicks up from the tile it leaves, and the
// camera follows on a soft spring instead of sliding in lockstep. The stride itself (feet, body, head,
// tail) is the pet's rig, played by PixelPet's `step` prop.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

/** Ease in on the first step after standing still, then glide. */
const START = 'cubic-bezier(0.5, 0, 0.9, 0.7)'

/** The slide timing for a walker at (x, y): eased in from standing, linear while walking on. */
export function useStepTiming(x: number, y: number, stepMs: number): CSSProperties {
  const last = useRef({ key: `${x},${y}`, at: -1e9, timing: 'linear' })
  const key = `${x},${y}`
  const l = last.current
  if (l.key !== key) {
    const now = typeof performance === 'undefined' ? 0 : performance.now()
    l.timing = now - l.at > stepMs * 1.4 ? START : 'linear'
    l.key = key
    l.at = now
  }
  return { transitionDuration: `${stepMs}ms`, transitionTimingFunction: l.timing }
}

/**
 * Two small pixel puffs where the walker's feet left the ground, on the tile it just stepped off.
 * Place it in the same layer as the walker. Hidden with reduced motion (see .step-dust in globals.css).
 */
export function StepDust({ x, y, tile, dir, big }: { x: number; y: number; tile: number; dir: string; /** A mount: wider puffs. */ big?: boolean }) {
  const prev = useRef<{ x: number; y: number } | null>(null)
  const [puff, setPuff] = useState<{ x: number; y: number; n: number; dx: number } | null>(null)
  useEffect(() => {
    const p = prev.current
    prev.current = { x, y }
    if (!p || (p.x === x && p.y === y) || Math.abs(p.x - x) + Math.abs(p.y - y) > 1) return
    setPuff((q) => ({ x: p.x, y: p.y, n: (q?.n ?? 0) + 1, dx: x - p.x }))
  }, [x, y])
  if (!puff) return null
  const s = big ? 1.5 : 1
  return (
    <span
      key={puff.n}
      aria-hidden="true"
      className="step-dust pointer-events-none absolute"
      style={{ zIndex: puff.y * 2 + 2, left: puff.x * tile + tile / 2, top: puff.y * tile + tile - 6, ['--dx' as string]: `${-puff.dx * 6 * s}px` } as CSSProperties}
      data-dir={dir}
    >
      <i style={{ width: 4 * s, height: 4 * s, left: -9 * s }} />
      <i style={{ width: 3 * s, height: 3 * s, left: 5 * s, animationDelay: '40ms' }} />
    </span>
  )
}

/**
 * A camera that follows a target on a critically damped spring: it starts gently, catches up while
 * walking and settles without overshoot. It writes the transform straight to `ref`, so React does not
 * re-render on every frame, and it stops when it has arrived. Reduced motion jumps straight there.
 */
export function useSpringCamera(ref: RefObject<HTMLElement | null>, tx: number, ty: number, jumpKey: string) {
  const cur = useRef<{ x: number; y: number; vx: number; vy: number; key: string } | null>(null)
  const target = useRef({ x: tx, y: ty })
  const raf = useRef(0)
  target.current = { x: tx, y: ty }
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const c = cur.current
    // First frame, a new land or room, or reduced motion: no glide.
    if (!c || c.key !== jumpKey || reduce) {
      cur.current = { x: tx, y: ty, vx: 0, vy: 0, key: jumpKey }
      el.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`
      return
    }
    if (raf.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const s = cur.current!
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      // Stiffness picked so the camera trails the pet by about half a tile while it walks.
      const w = 11
      for (const [p, v, t] of [['x', 'vx', target.current.x], ['y', 'vy', target.current.y]] as const) {
        const a = w * w * (t - s[p]) - 2 * w * s[v]
        s[v] += a * dt
        s[p] += s[v] * dt
      }
      el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`
      const done = Math.abs(target.current.x - s.x) < 0.5 && Math.abs(target.current.y - s.y) < 0.5 && Math.abs(s.vx) < 5 && Math.abs(s.vy) < 5
      if (done) {
        s.x = target.current.x
        s.y = target.current.y
        s.vx = s.vy = 0
        el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`
        raf.current = 0
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [ref, tx, ty, jumpKey])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
}

/** True for a moment after `key` changes: the walker is mid-step. */
export function useWalking(key: string, stepMs: number): boolean {
  const [walking, setWalking] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setWalking(true)
    const t = window.setTimeout(() => setWalking(false), stepMs * 1.4)
    return () => window.clearTimeout(t)
  }, [key, stepMs])
  return walking
}
