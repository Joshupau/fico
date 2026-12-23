import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Spot } from '@/utils/world'

interface WorldState {
  /** Where the pet stands, on this device. Checked by validSpot() before use. */
  spot: Spot | null
  setSpot: (spot: Spot) => void
}

export const useWorldStore = create<WorldState>()(persist((set) => ({ spot: null, setSpot: (spot) => set({ spot }) }), { name: 'fico-world' }))
