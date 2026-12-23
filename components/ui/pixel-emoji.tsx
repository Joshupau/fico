'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const SIZE = 18

/**
 * An emoji redrawn as pixel art, so a category's or a template's picture matches the rest of the app. It is painted
 * large, then averaged down to an 18 x 18 grid with hard edges. Decorative: the name is always written beside it.
 */
export function PixelEmoji({ emoji, className }: { emoji: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const out = ref.current?.getContext('2d')
    const big = document.createElement('canvas')
    big.width = big.height = SIZE * 6
    const ctx = big.getContext('2d')
    if (!out || !ctx) return
    ctx.font = `${SIZE * 4.7}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(emoji, big.width / 2, big.height / 2 + SIZE * 0.3)
    out.clearRect(0, 0, SIZE, SIZE)
    out.imageSmoothingEnabled = true
    out.imageSmoothingQuality = 'high'
    out.drawImage(big, 0, 0, SIZE, SIZE)
    const img = out.getImageData(0, 0, SIZE, SIZE)
    for (let i = 0; i < img.data.length; i += 4) {
      const solid = img.data[i + 3] > 110
      img.data[i + 3] = solid ? 255 : 0
      // Fewer shades, as a small palette would have.
      if (solid) for (let k = 0; k < 3; k++) img.data[i + k] = Math.min(255, Math.round(img.data[i + k] / 36) * 36)
    }
    out.putImageData(img, 0, 0)
  }, [emoji])
  return <canvas ref={ref} width={SIZE} height={SIZE} aria-hidden="true" className={cn('inline-block size-[1.4em] shrink-0 align-[-0.3em] [image-rendering:pixelated]', className)} />
}
