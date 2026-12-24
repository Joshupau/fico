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
  /** Areas of the big lands walked into so far, as `land-area` (utils/world-map.ts). Only for show. */
  found: string[]
  find: (key: string) => void
  /** The first-time tour of the Map was seen or skipped. */
  toured: boolean
  setToured: (toured: boolean) => void
}

export const useWorldStore = create<WorldState>()(
  persist(
    (set) => ({
      spot: null,
      setSpot: (spot) => set({ spot }),
      online: null,
      setOnline: (online) => set({ online }),
      found: [],
      find: (key) => set((s) => (s.found.includes(key) ? s : { found: [...s.found, key] })),
      toured: false,
      setToured: (toured) => set({ toured }),
    }),
    { name: 'fico-world' }
  )
)
