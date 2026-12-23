import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface BattleHandState {
  /** Ids of the cards picked for the next battle, on this device. Checked by validHand() before use. */
  hand: string[]
  setHand: (hand: string[]) => void
}

export const useBattleHand = create<BattleHandState>()(persist((set) => ({ hand: [], setHand: (hand) => set({ hand }) }), { name: 'fico-battle-hand' }))
