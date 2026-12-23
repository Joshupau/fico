'use client'

// Saving a transaction feeds the pet: a small, tap-to-dismiss scene in place of the plain "Saved!"
// toast. It never blocks anything. The EXP bar only shows on the day's first log, the one that earns XP.

import { useEffect, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { HpBar } from '@/components/pet/hp-bar'
import { PixelPet } from '@/components/pet/pixel-pet'
import { CoinSprite, EnvelopeSprite } from '@/components/pet/pixel-sprites'
import { SCENE_TOAST } from '@/components/ui/app-toaster'
import { playSound } from '@/lib/sound'
import { XP_PER_CHEST, feed, type PetState } from '@/utils/pet'

/** The bar starts to fill once the coin is eaten (fed-coin in globals.css: 160 ms wait + 480 ms arc). */
const EATEN_MS = 700
/** Facing the coin, which comes in from the right. */
const LOOK_AT_COIN = -0.95

/** A little piece of field, the stage of these toasts. */
function Tile({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="relative h-22 w-26 shrink-0 overflow-hidden border-2 border-(--ink) bg-[#BDEBF4]">
      <div className="absolute inset-x-0 bottom-0 h-8 border-t-4 border-[#8FD6A8] bg-[#79CB8C]" />
      {children}
    </div>
  )
}

function FedToast({ state, loggedToday, message }: { state: PetState; loggedToday: boolean; message: string }) {
  const meal = feed(state, loggedToday)
  const [pct, setPct] = useState(meal.from)
  useEffect(() => {
    const t = window.setTimeout(() => setPct(meal.to), EATEN_MS)
    return () => clearTimeout(t)
  }, [meal.to])
  const name = state.name || 'Your pet'
  return (
    <div className="flex items-stretch gap-3">
      <Tile>
        <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={LOOK_AT_COIN} className="fed-pet absolute bottom-1 left-1 h-18 w-18" />
        <span className="fed-coin absolute right-1 top-7">
          <CoinSprite className="h-5 w-auto" />
        </span>
      </Tile>
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <p className="text-sm font-medium leading-snug text-foreground">{message}</p>
        {meal.gain > 0 && (
          <>
            <p className="mt-1 text-xs font-semibold text-muted-foreground">
              {name} gained {meal.gain} XP for today
            </p>
            <HpBar kind="exp" pct={pct} className="mt-1" />
          </>
        )}
      </div>
    </div>
  )
}

export const showFed = (state: PetState, loggedToday: boolean, message: string) => {
  window.setTimeout(() => playSound('coin'), EATEN_MS - 60)
  return toast(<FedToast state={state} loggedToday={loggedToday} message={message} />, { duration: 4500, className: SCENE_TOAST })
}

/** A bill marked paid: its envelope gets stamped while the pet looks on. Income gets its own stamp. */
export const showBillSettled = (state: PetState | null, bill: string, income: boolean) => {
  window.setTimeout(() => playSound('stamp'), 350)
  return toast(
    <div className="flex items-center gap-3">
      <Tile>
        {state && <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={LOOK_AT_COIN} className="fed-pet absolute bottom-1 left-0 h-14 w-14" />}
        <span className="absolute bottom-3 right-1.5 grid">
          <span className="bill-sealed col-start-1 row-start-1">
            <EnvelopeSprite state={income ? 'income' : 'soon'} className="h-9 w-auto" />
          </span>
          <span className="bill-stamped col-start-1 row-start-1">
            <EnvelopeSprite state={income ? 'received' : 'paid'} className="h-9 w-auto" />
          </span>
        </span>
      </Tile>
      <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug text-foreground">{income ? `${bill} is received!` : `${bill} is paid!`}</p>
    </div>,
    { duration: 4500, className: SCENE_TOAST }
  )
}

/** The daily quest chest. */
export const showChest = (name: string, xp: number = XP_PER_CHEST) => {
  playSound('chest')
  return toast(
    <div className="flex items-center gap-3">
      <Tile>
        <PixelPet piece="chest" spin={false} className="fed-pet absolute inset-x-0 bottom-1 mx-auto h-16 w-20" />
        <span className="chest-coin absolute left-1/2 top-8 -ml-2.5">
          <CoinSprite className="h-5 w-auto" />
        </span>
      </Tile>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug text-foreground">The chest is open!</p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          {name} gained {xp} XP and 1 talent point. New quests tomorrow.
        </p>
      </div>
    </div>,
    { duration: 4500, className: SCENE_TOAST }
  )
}
