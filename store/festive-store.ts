import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FestiveState {
  /** Falling snow during the Christmas look (utils/holiday.ts). On by default. */
  snow: boolean
  setSnow: (on: boolean) => void
}

/** Kept on this device: an older phone may want the snow off while a laptop keeps it. */
export const useFestiveStore = create<FestiveState>()(
  persist((set) => ({ snow: true, setSnow: (snow) => set({ snow }) }), { name: 'fico-festive' })
)
