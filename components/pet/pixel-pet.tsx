'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { buildPiece, renderStack, silhouette } from '@/lib/pixel-fico/engine'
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
  /** Draw the pet on its mount (a `ride:` entry in `wear`). Off: the mount is left out, as on Home or in battle. */
  ride?: boolean
  /** Sets the size: the art fills the box's height, centred. */
  className?: string
  style?: CSSProperties
  label?: string
}

const SQUASH = 0.75

type Vol = { W: number; D: number; H: number; v: Uint8Array; _bounds?: { r: number; top: number } }

/** Widest voxel from the vertical axis, and the highest filled slice. Cached on the volume. */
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
 * Sprite-stacked pixel Fico (or a trophy piece), drawn on a canvas that turns. It only redraws
 * when the turn reaches a new step, and stops while off screen (Ionic keeps old pages mounted).
 */
export function PixelPet({ piece, wear = [], locked, spin = true, turnable, fan = 'open', facing = START, ride = false, className, style, label }: PixelPetProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The mount only shows where riding makes sense (the Map, rooms, the Stable): elsewhere it is left out.
  const wearKey = (ride || piece === 'mount' ? wear : wear.filter((w) => !w.startsWith('ride:'))).join(',')
  // Read by the running loop, so stopping keeps the pet facing the way it is instead of snapping back.
  const spinRef = useRef(spin)
  const startRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    spinRef.current = spin
    if (spin) startRef.current?.()
  }, [spin])

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const vol = buildPiece(piece, wearKey ? wearKey.split(',') : [], fan)
    const S = Math.ceil(Math.hypot(vol.W, vol.D)) + 2
    const BW = S + 4
    const BH = Math.ceil(S) + Math.ceil(vol.H * 2.6) + 12
    // Frame the piece tightly, whatever its turn: the widest voxel from the centre, the tallest slice
    // and the ground shadow. Pieces of every size then fill their box the same way.
    // A folded tail is framed like the open one, so the bird keeps its size when the fan changes.
    const b = bounds(fan === 'open' ? vol : buildPiece(piece, wearKey ? wearKey.split(',') : [], 'open'))
    const cx = (BW - 1) / 2
    const cy0 = BH - 6 - (S * SQUASH) / 2
    const shadowR = Math.max(vol.W, vol.D) * 0.42
    const halfW = Math.ceil(Math.max(b.r, shadowR)) + 2
    const srcX = Math.max(0, Math.floor(cx - halfW))
    const srcW = Math.min(BW - srcX, halfW * 2 + 1)
    const bottom = Math.min(BH, Math.ceil(cy0 + Math.max(b.r * SQUASH, shadowR * SQUASH * 0.9)) + 2)
    const srcY = Math.max(0, Math.floor(cy0 - b.top - b.r * SQUASH) - 2)
    const srcH = bottom - srcY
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
      const f = Math.min(w / srcW, h / srcH)
      scale = Math.max(1, Math.ceil(f * dpr))
      canvas.width = srcW * scale
      canvas.height = srcH * scale
      canvas.style.width = `${srcW * f}px`
      canvas.style.height = `${srcH * f}px`
      ctx.imageSmoothingEnabled = false
      lastStep = -1
    }

    let angle = facing
    let vel = 0
    let lastStep = -1
    let raf = 0
    let visible = true
    let last = performance.now()
    let dragging = false

    const draw = () => {
      const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      const step = Math.round((a / (Math.PI * 2)) * STEPS) % STEPS
      if (step === lastStep) return
      lastStep = step
      renderStack(vol, (step / STEPS) * Math.PI * 2, SQUASH, 1, vol.H, img, BW, BH)
      if (locked) silhouette(img.data)
      actx.putImageData(img, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(art, srcX, srcY, srcW, srcH, 0, 0, srcW * scale, srcH * scale)
    }

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!dragging) {
        if (Math.abs(vel) > 0.0005) {
          angle += vel
          vel *= 0.92
        } else if (spinRef.current && !reduce) angle += dt * 0.9 * (locked ? 0.3 : 1)
      }
      draw()
      // Stop when nothing can move (a still pet, not being dragged); a drag or arrow key starts it again.
      const idle = !dragging && Math.abs(vel) <= 0.0005 && !(spinRef.current && !reduce)
      raf = visible && !idle ? requestAnimationFrame(loop) : 0
    }
    const start = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }

    startRef.current = start
    layout()
    draw()
    const ro = new ResizeObserver(() => {
      layout()
      draw()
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
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('keydown', key)
    }
  }, [piece, wearKey, locked, turnable, fan, facing])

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
