import type { ReactNode } from 'react'
import { create } from 'zustand'
import type { Look } from '@/utils/pet'

/**
 * confetti: a milestone (debt cleared, welcome). coins: money events. check: a serious confirmation.
 */
export type CelebrationKind = 'confetti' | 'coins' | 'check'

/** The pet growing from one shape into the next. */
export interface Evolution {
  from: Look
  to: Look
  wear: string[]
  /** Read when the scene opens, like the title. */
  name: () => string
}

export interface Celebration {
  kind: CelebrationKind
  /** A function is read when the pop-up opens, so a rename while it waits in line shows the new name. */
  title: string | (() => string)
  message?: string
  /** A big figure shown under the message, e.g. the amount. */
  highlight?: string
  /** A small line under the highlight, e.g. "New in the wardrobe: 🧢 Cap". */
  extra?: string
  /** Drawn instead of the mascot, e.g. the pixel pet or a trophy. */
  art?: ReactNode
  /** Plays the full-screen evolution scene instead of the pop-up. */
  evolution?: Evolution
  actionLabel?: string
  onAction?: () => void
}

interface CelebrationState {
  current: Celebration | null
  /** Pop-ups waiting their turn: one opens after the one before it closes. */
  queue: Celebration[]
  celebrate: (celebration: Celebration) => void
  dismiss: () => void
}

export const useCelebrationStore = create<CelebrationState>((set, get) => ({
  current: null,
  queue: [],
  celebrate: (celebration) => (get().current ? set({ queue: [...get().queue, celebration] }) : set({ current: celebration })),
  dismiss: () => {
    const [next, ...rest] = get().queue
    set({ current: null, queue: rest })
    // Let the closing one fade out before the next opens.
    if (next) setTimeout(() => set({ current: next }), 400)
  },
}))

/** Call from anywhere (including mutation callbacks): `celebrate({ kind: 'confetti', title: '…' })`. */
export const celebrate = (celebration: Celebration) => useCelebrationStore.getState().celebrate(celebration)

export const titleOf = (c: Celebration) => (typeof c.title === 'function' ? c.title() : c.title)
