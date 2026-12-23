import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SoundState {
  /** Short sounds: coins, hits, chests, steps. Off until the final set is picked. */
  effects: boolean
  /** A tune on the Map and in battles. Off until turned on, so nothing plays by surprise. */
  music: boolean
  setEffects: (on: boolean) => void
  setMusic: (on: boolean) => void
}

/** Kept on this device: a phone and a laptop can differ. */
export const useSoundStore = create<SoundState>()(
  persist((set) => ({ effects: false, music: false, setEffects: (effects) => set({ effects }), setMusic: (music) => set({ music }) }), { name: 'fico-sound' })
)
