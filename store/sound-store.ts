import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SoundState {
  /** Short sounds: coins, hits, chests, steps. On by default: the set was picked on 2026-12-23. */
  effects: boolean
  /** A tune on every game screen. On by default, and quiet when the iPhone is on silent. */
  music: boolean
  setEffects: (on: boolean) => void
  setMusic: (on: boolean) => void
}

/** Kept on this device: a phone and a laptop can differ. */
export const useSoundStore = create<SoundState>()(
  persist((set) => ({ effects: true, music: true, setEffects: (effects) => set({ effects }), setMusic: (music) => set({ music }) }), {
    name: 'fico-sound',
    // Version 1: a phone that saved "off" while the sounds were still being picked starts with them on.
    version: 1,
    migrate: () => ({ effects: true, music: true }) as SoundState,
  })
)
