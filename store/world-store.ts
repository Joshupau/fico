import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Spot } from '@/utils/world'

interface WorldState {
  /** Where the pet stands, on this device. Checked by validSpot() before use. */
  spot: Spot | null
  setSpot: (spot: Spot) => void
  /** Walk with other players. Null until the player has been asked. */
  online: boolean | null
  setOnline: (online: boolean) => void
}

export const useWorldStore = create<WorldState>()(persist((set) => ({ spot: null, setSpot: (spot) => set({ spot }), online: null, setOnline: (online) => set({ online }) }), { name: 'fico-world' }))
