'use client'

// The pet growing up, staged like a handheld game's evolution: the lights go down, the pet glows, its
// old and new shapes trade places, then the lights come up on the new one. Original art and words.

import { useEffect, useRef, useState } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { PixelPet } from '@/components/pet/pixel-pet'
import { TextBox } from '@/components/pet/text-box'
import { playSound } from '@/lib/sound'
import { titleOf, type Celebration, type Evolution } from '@/store/celebration-store'
import { cn } from '@/lib/utils'

/* Storyboard, ms after the scene opens:
 *    0  lights down, the pet as it was, "… is starting to glow"
 *  900  it turns into a white shape
 * 1250  old and new shapes trade places, 5 times, a little faster each time
 * 2950  lights up on the new pet, sparks once, the news and the button
 * The swaps stay under 1.6 full flashes a second (the safe limit is 3). */
const TIMING = { glow: 900, swaps: [1250, 1650, 2020, 2360, 2670], done: 2950 }
const SPARKS = 12

type Phase = 'before' | 'glow' | 'done'

export function EvolutionScene({ celebration, evolution, onClose }: { celebration: Celebration; evolution: Evolution; onClose: () => void }) {
  const { from, to, wear, name } = evolution
  // Read once, when the scene opens.
  const [title] = useState(() => titleOf(celebration))
  const [who] = useState(name)
  const [phase, setPhase] = useState<Phase>('before')
  const [shape, setShape] = useState<'from' | 'to'>('from')
  const timers = useRef<number[]>([])
  const actionRef = useRef<HTMLButtonElement>(null)
  const done = phase === 'done'

  const finish = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setShape('to')
    setPhase('done')
    playSound('grow')
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    timers.current = [
      window.setTimeout(() => {
        setPhase('glow')
        playSound('glow')
      }, TIMING.glow),
      ...TIMING.swaps.map((at, i) => window.setTimeout(() => setShape(i % 2 ? 'from' : 'to'), at)),
      window.setTimeout(finish, TIMING.done),
    ]
    return () => timers.current.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    if (!done) return
    // A moment later: the button can't take focus until it has turned visible.
    const t = window.setTimeout(() => actionRef.current?.focus({ preventScroll: true }), 60)
    return () => clearTimeout(t)
  }, [done])

  const news = [title, celebration.message, celebration.extra].filter((x): x is string => !!x)
  return (
    <div className="pointer-events-auto fixed inset-x-0 top-0 overflow-hidden bg-[#0B1020]" style={{ height: 'var(--app-h, 100dvh)' }}>
      {/* The day comes back when the pet has grown. */}
      <div aria-hidden="true" className={cn('absolute inset-0 transition-opacity duration-(--dur-sheet)', done ? 'opacity-100' : 'opacity-0')}>
        <div className="absolute inset-x-0 top-0 h-[20%] bg-[#9ADFF2]" />
        <div className="absolute inset-x-0 top-[20%] h-[20%] bg-[#BDEBF4]" />
        <div className="absolute inset-x-0 top-[40%] h-[10%] bg-[#DDF6F3]" />
        <div className="absolute inset-x-0 bottom-0 top-1/2 border-t-8 border-[#8FD6A8] bg-[#79CB8C]" />
      </div>

      <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
      <DialogPrimitive.Description className="sr-only">{news.slice(1).join(' ')}</DialogPrimitive.Description>

      <div className="relative mx-auto flex h-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]">
        <div className="flex h-11 justify-end">
          {!done && (
            <button type="button" onClick={finish} className="h-11 px-4 font-heading text-lg text-white/80 focus-visible:outline-2 focus-visible:outline-white">
              Skip
            </button>
          )}
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          <div className="relative size-72 max-h-full">
            {/* The ground it stands on. */}
            {done && <span aria-hidden="true" className="absolute inset-x-2 -bottom-2 h-14 border-b-8 border-[#4E9E63] bg-[#A6E08F] [clip-path:polygon(14%_0,86%_0,86%_14%,96%_14%,96%_28%,100%_28%,100%_72%,96%_72%,96%_86%,86%_86%,86%_100%,14%_100%,14%_86%,4%_86%,4%_72%,0_72%,0_28%,4%_28%,4%_14%,14%_14%)]" />}
            {(['from', 'to'] as const).map((side) => (
              <PixelPet
                key={side}
                piece={side === 'from' ? from : to}
                wear={wear}
                spin={false}
                className={cn('absolute inset-0', shape !== side && 'invisible', phase === 'glow' && 'brightness-0 invert')}
              />
            ))}
            {done && (
              <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
                {Array.from({ length: SPARKS }, (_, i) => (
                  <span key={i} className="evo-spark" style={{ rotate: `${(i * 360) / SPARKS}deg` }}>
                    <span className={i % 2 ? 'bg-white' : 'bg-[#FFD064]'} />
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>

        <TextBox key={done ? 'after' : 'before'} pages={done ? news : [`${who} is starting to glow...`]} className="mt-4" />
        {/* The button's space is always there, so the box doesn't jump when it appears. */}
        <button
          ref={actionRef}
          type="button"
          onClick={() => {
            celebration.onAction?.()
            onClose()
          }}
          className={cn('mt-5 h-12 w-full shrink-0 bg-primary text-base font-semibold text-primary-foreground', !done && 'invisible')}
        >
          {celebration.actionLabel ?? 'Nice'}
        </button>
        <button type="button" onClick={onClose} className={cn('mt-2 h-11 w-full shrink-0 text-sm font-semibold text-[#0B1020]', (!done || !celebration.onAction) && 'invisible')}>
          Close
        </button>
      </div>
    </div>
  )
}
