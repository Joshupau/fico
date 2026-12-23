'use client'

import { Link } from 'react-router-dom'
import { MyPetAvatar } from '@/components/pet/my-pet'
import { FlameSprite } from '@/components/pet/pixel-sprites'
import { usePetGame } from '@/hooks/use-pet-game'
import { fillStyle } from '@/lib/motion'

/**
 * The game status in the top bar of every page: the pet's face, level, XP and streak. Opens the
 * pet. It only shows what usePetGame works out; nothing is saved from here. `compact` is for pages
 * with a back arrow and a title, where only the face and level fit.
 */
export function PetHud({ compact = false }: { compact?: boolean }) {
  const { state } = usePetGame()
  const name = state?.name || 'Fico'
  const label = state
    ? `${name}, level ${state.level}, ${state.isMax ? 'top level' : `${state.intoLevel} of ${state.levelSpan} XP`}, ${state.streak}-day streak. Open your pet`
    : 'Open your pet'
  return (
    <Link to="/pet" aria-label={label} className="hit flex min-w-0 items-center gap-2.5">
      <span className="relative shrink-0">
        <MyPetAvatar className="h-9 w-9 rounded-none border-2 border-(--ink)" />
        {state && compact && (
          <span className="absolute -bottom-1 -right-1.5 bg-(--ink) px-1 text-[10px] font-bold leading-[14px] text-white">{state.level}</span>
        )}
      </span>
      {state && !compact && (
        <>
          <span className="min-w-0">
            <span className="flex items-baseline gap-1.5 leading-none">
              <span className="max-w-24 truncate font-heading text-sm font-bold text-foreground">{name}</span>
              <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">Lv {state.level}</span>
            </span>
            <span className="mt-1.5 block h-2.5 w-24 overflow-hidden border-2 border-(--ink) bg-secondary">
              <span className="fill-bar block h-full bg-success" style={fillStyle(state.pct)} />
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-foreground">
            <FlameSprite lit={state.streak > 0} className="h-5 w-4" />
            {state.streak}
          </span>
        </>
      )}
    </Link>
  )
}
