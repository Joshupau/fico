'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { buildPiece, renderStack, silhouette, posedCached, FRAMES } from '@/lib/pixel-fico/engine'
import { cn } from '@/lib/utils'

export type Fan = 'open' | 'half' | 'folded'
export type PixelPiece = 'egg' | 'chick' | 'young' | 'peacock' | 'coin' | 'wallet' | 'chest' | 'piggy' | 'card' | 'growth' | 'shield' | 'mount'

interface PixelPetProps {
  piece: PixelPiece
  wear?: string[]
  /** A dark silhouette, for trophies not earned yet. */
  locked?: boolean
  /** Turn slowly on its own (off for reduced motion). */
  spin?: boolean
  /** Drag or use the arrow keys to turn it. */
  turnable?: boolean
  /** How far the tail is spread (young and adult peacock only). */
  fan?: Fan
  /** The turn it rests at, in radians (0 faces you; the default is a three-quarter view). */
  facing?: number
  /**
   * Draw the pet on its mount (a `ride:` entry in `wear`). Off: the mount is left out, as on Home or in battle.
   * The pet keeps the size it has in this box on foot, and the mount spills out around it, so riding never
   * makes the pet bigger. `fit` shrinks pet and mount together to fit the box instead (a card or a pop-up).
   */
  ride?: boolean | 'fit'
  /**
   * Changes on every step the pet takes (its tile, say). Each change plays half a walk cycle: the
   * front foot reaches, the body rises as it passes, and it settles back to breathing when it stops.
   */
  step?: string | number
  /** How long one step takes, so the stride keeps time with the slide across the tile. */
  stepMs?: number
  /** Play an attack or a flinch once (a new `key` plays it again), then go back to breathing. */
  act?: { pose: 'attack' | 'hurt'; key: string | number } | null
  /** Sets the size: the art fills the box's height, centred. */
  className?: string
  style?: CSSProperties
  label?: string
}

const SQUASH = 0.75

type Vol = { W: number; D: number; H: number; v: Uint8Array; _bounds?: { r: number; top: number } }

/** Widest voxel from the vertical axis, and the highest filled slice. Cached on the volume. */
/**
 * Frame a piece tightly, whatever its turn: the widest voxel from the centre, the tallest slice and the
 * ground shadow. Pieces of every size then fill their box the same way. `open` is the shape to measure.
 */
function frame(vol: Vol, open: Vol = vol) {
  const S = Math.ceil(Math.hypot(vol.W, vol.D)) + 2
  const BW = S + 4
  const BH = Math.ceil(S) + Math.ceil(vol.H * 2.6) + 12
  const b = bounds(open)
  const cx = (BW - 1) / 2
  const cy0 = BH - 6 - (S * SQUASH) / 2
  const shadowR = Math.max(vol.W, vol.D) * 0.42
  // Room for the poses: a stride or a lunge reaches a few voxels past the resting shape.
  const halfW = Math.ceil(Math.max(b.r, shadowR)) + 4
  const srcX = Math.max(0, Math.floor(cx - halfW))
  const srcW = Math.min(BW - srcX, halfW * 2 + 1)
  const bottom = Math.min(BH, Math.ceil(cy0 + Math.max(b.r * SQUASH, shadowR * SQUASH * 0.9)) + 2)
  const srcY = Math.max(0, Math.floor(cy0 - b.top - b.r * SQUASH) - 4)
  return { S, BW, BH, cx, cy0, srcX, srcW, srcY, srcH: bottom - srcY }
}

function bounds(vol: Vol) {
  if (vol._bounds) return vol._bounds
  const { W, D, H, v } = vol
  const ox = (W - 1) / 2
  const oy = (D - 1) / 2
  let r = 0
  let top = 0
  for (let z = 0; z < H; z++)
    for (let y = 0; y < D; y++)
      for (let x = 0; x < W; x++) {
        if (!v[(z * D + y) * W + x]) continue
        r = Math.max(r, Math.hypot(x - ox, y - oy))
        top = z
      }
  vol._bounds = { r: r + 1, top }
  return vol._bounds
}
const STEPS = 72
const START = 0.45

/**
 * Sprite-stacked pixel Fico (or a trophy piece), drawn on a canvas that turns. The pet and its mount
 * have bones (lib/pixel-fico/rig.ts): they breathe and blink when still, step when `step` changes,
 * and lunge or flinch on `act`. It only redraws when the turn or the pose frame changes, and stops
 * while off screen (Ionic keeps old pages mounted). Reduced motion keeps it still.
 */
export function PixelPet({ piece, wear = [], locked, spin = true, turnable, fan = 'open', facing = START, ride = false, step, stepMs = 170, act, className, style, label }: PixelPetProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The mount only shows where riding makes sense (the Map, rooms, the Stable): elsewhere it is left out.
  const wearKey = (ride || piece === 'mount' ? wear : wear.filter((w) => !w.startsWith('ride:'))).join(',')
  // Read by the running loop, so stopping keeps the pet facing the way it is instead of snapping back.
  const spinRef = useRef(spin)
  const startRef = useRef<(() => void) | null>(null)

  // The way it should face: it turns there over a few frames instead of snapping.
  const facingRef = useRef(facing)
  // Steps and acts, read by the running loop.
  const gait = useRef({ n: 0, at: -1e9, ms: stepMs, key: step })
  const actRef = useRef<{ pose: 'attack' | 'hurt'; at: number; key: string | number } | null>(null)

  useEffect(() => {
    spinRef.current = spin
    if (spin) startRef.current?.()
  }, [spin])

  useEffect(() => {
    facingRef.current = facing
    startRef.current?.()
  }, [facing])

  useEffect(() => {
    const g = gait.current
    g.ms = stepMs
    if (g.key === step) return
    g.key = step
    g.n++
    g.at = performance.now()
    startRef.current?.()
  }, [step, stepMs])

  useEffect(() => {
    if (!act || actRef.current?.key === act.key) return
    actRef.current = { pose: act.pose, key: act.key, at: performance.now() }
    startRef.current?.()
  }, [act])

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const worn = wearKey ? wearKey.split(',') : []
    const vol = buildPiece(piece, worn, fan)
    // A folded tail is framed like the open one, so the bird keeps its size when the fan changes.
    const { S, BW, BH, cx, cy0, srcX, srcW, srcY, srcH } = frame(vol, fan === 'open' ? vol : buildPiece(piece, worn, 'open'))
    // On a mount, size by the pet alone, so it is drawn just as big as when it walks in the same box.
    const onFoot = ride === true && piece !== 'mount' && worn.some((w) => w.startsWith('ride:'))
      ? frame(buildPiece(piece, worn.filter((w) => !w.startsWith('ride:')), 'open'))
      : null
    const art = document.createElement('canvas')
    art.width = BW
    art.height = BH
    const actx = art.getContext('2d')!
    const img = actx.createImageData(BW, BH)
    const ctx = canvas.getContext('2d')!

    let scale = 1
    const layout = () => {
      const dpr = window.devicePixelRatio || 1
      const h = box.clientHeight || 120
      const w = box.clientWidth || h
      const f = onFoot ? Math.min(w / onFoot.srcW, h / onFoot.srcH) : Math.min(w / srcW, h / srcH)
      scale = Math.max(1, Math.ceil(f * dpr))
      canvas.width = srcW * scale
      canvas.height = srcH * scale
      canvas.style.width = `${srcW * f}px`
      canvas.style.height = `${srcH * f}px`
      ctx.imageSmoothingEnabled = false
      lastKey = ''
    }

    let angle = facingRef.current
    let vel = 0
    let last = performance.now()
    let lastKey = ''
    let raf = 0
    let timer = 0
    let visible = true
    let dragging = false
    // Each pet breathes on its own beat, and blinks every few seconds.
    const beat = Math.random() * 2400
    let nextBlink = performance.now() + 1500 + Math.random() * 3000
    const IDLE_MS = 600
    const ACT_MS = 130
    const BLINK_MS = 140

    /** What to draw now: the pose, its frame, whether the eyes are shut, and when that next changes. */
    const frameAt = (now: number): { pose: 'idle' | 'walk' | 'attack' | 'hurt'; f: number; blink: boolean; next: number; busy: boolean } => {
      if (reduce || locked || !vol.rig) return { pose: 'idle', f: 0, blink: false, next: Infinity, busy: false }
      const a = actRef.current
      if (a) {
        const f = Math.floor((now - a.at) / ACT_MS)
        if (f < FRAMES[a.pose]) return { pose: a.pose, f, blink: a.pose === 'hurt', next: a.at + (f + 1) * ACT_MS, busy: true }
        actRef.current = null
      }
      const g = gait.current
      const since = now - g.at
      // A step: contact for the first half, passing for the second. Feet stay apart briefly after the
      // last step, then it settles, so stopping has a little weight.
      if (since < g.ms * 1.25) {
        const half = since < g.ms / 2 ? 0 : 1
        return { pose: 'walk', f: (g.n % 2) * 2 + half, blink: false, next: g.at + (half ? g.ms * 1.25 : g.ms / 2), busy: true }
      }
      if (now >= nextBlink + BLINK_MS) nextBlink = now + 2600 + Math.random() * 3200
      const t = now + beat
      const f = Math.floor(t / IDLE_MS) % FRAMES.idle
      const blink = now >= nextBlink && now < nextBlink + BLINK_MS
      const next = Math.min(now + (IDLE_MS - (t % IDLE_MS)), blink ? nextBlink + BLINK_MS : nextBlink)
      return { pose: 'idle', f, blink, next, busy: false }
    }

    const draw = (now: number) => {
      const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      const step = Math.round((a / (Math.PI * 2)) * STEPS) % STEPS
      const fr = frameAt(now)
      const key = `${step}|${fr.pose}|${fr.f}|${fr.blink}`
      if (key !== lastKey) {
        lastKey = key
        renderStack(posedCached(vol, fr.pose, fr.f, fr.blink), (step / STEPS) * Math.PI * 2, SQUASH, 1, vol.H, img, BW, BH)
        if (locked) silhouette(img.data)
        actx.putImageData(img, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(art, srcX, srcY, srcW, srcH, 0, 0, srcW * scale, srcH * scale)
      }
      return fr
    }

    const turning = () => {
      const d = Math.atan2(Math.sin(facingRef.current - angle), Math.cos(facingRef.current - angle))
      return Math.abs(d) > 0.01 ? d : 0
    }
    const loop = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const spinning = spinRef.current && !reduce
      if (!dragging) {
        if (Math.abs(vel) > 0.0005) {
          angle += vel
          vel *= 0.92
        } else if (spinning) angle += dt * 0.9 * (locked ? 0.3 : 1)
        else if (!turnable) {
          // Turn toward where it is going, quickly at first and easing in, like a head turning.
          const d = turning()
          angle = reduce || Math.abs(d) < 0.02 ? facingRef.current : angle + d * Math.min(1, dt * 16)
        }
      }
      const fr = draw(now)
      if (!visible) return
      // Smooth frames while turning, spinning or being dragged; otherwise wake only when the pose
      // changes (a few times a second), which keeps a map full of pets cheap on a phone.
      const moving = dragging || Math.abs(vel) > 0.0005 || spinning || (!turnable && turning() !== 0)
      if (moving) raf = requestAnimationFrame(loop)
      else if (fr.next !== Infinity) timer = window.setTimeout(() => start(), Math.max(16, fr.next - performance.now() + 1))
    }
    const start = () => {
      window.clearTimeout(timer)
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }

    startRef.current = start
    layout()
    draw(performance.now())
    const ro = new ResizeObserver(() => {
      layout()
      lastKey = ''
      draw(performance.now())
    })
    ro.observe(box)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
    })
    io.observe(box)
    start()

    // Drag or arrow keys to turn.
    let lastX = 0
    let lastT = 0
    const down = (e: PointerEvent) => {
      dragging = true
      lastX = e.clientX
      lastT = performance.now()
      vel = 0
      canvas.setPointerCapture(e.pointerId)
      start()
    }
    const move = (e: PointerEvent) => {
      if (!dragging) return
      const now = performance.now()
      const dx = e.clientX - lastX
      angle -= dx * 0.018
      vel = ((-dx * 0.018) / Math.max(8, now - lastT)) * 16
      lastX = e.clientX
      lastT = now
    }
    const up = () => {
      dragging = false
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') angle += Math.PI / 12
      else if (e.key === 'ArrowRight') angle -= Math.PI / 12
      else return
      e.preventDefault()
      start()
    }
    if (turnable) {
      canvas.addEventListener('pointerdown', down)
      canvas.addEventListener('pointermove', move)
      canvas.addEventListener('pointerup', up)
      canvas.addEventListener('pointercancel', up)
      canvas.addEventListener('keydown', key)
    }

    return () => {
      startRef.current = null
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('keydown', key)
    }
  }, [piece, wearKey, locked, turnable, fan, ride])

  return (
    <div ref={boxRef} className={cn('flex items-end justify-center', className)} style={style}>
      <canvas
        ref={canvasRef}
        className={cn('block [image-rendering:pixelated]', turnable && 'cursor-grab touch-pan-y focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:cursor-grabbing')}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        tabIndex={turnable ? 0 : undefined}
      />
    </div>
  )
}
