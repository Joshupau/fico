'use client'

import { useSoundStore } from '@/store/sound-store'
import { cn } from '@/lib/utils'

/** Sound and music switches, for the corner of a game screen. */
export function SoundButtons({ className }: { className?: string }) {
  const { effects, music, setEffects, setMusic } = useSoundStore()
  const chip = (on: boolean) =>
    cn('h-11 border-2 border-(--ink) px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', on ? 'bg-primary/15 text-foreground' : 'bg-card text-muted-foreground')
  return (
    <div className={cn('flex gap-2', className)}>
      <button type="button" aria-pressed={effects} onClick={() => setEffects(!effects)} className={chip(effects)}>
        Sounds {effects ? 'on' : 'off'}
      </button>
      <button type="button" aria-pressed={music} onClick={() => setMusic(!music)} className={chip(music)}>
        Music {music ? 'on' : 'off'}
      </button>
    </div>
  )
}
