import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface PetSpinState {
  /** The pet turns slowly on its own on the Pet and Dress up pages. */
  spin: boolean
  setSpin: (on: boolean) => void
}

/** Kept on this device, like the sound switches. */
export const usePetSpinStore = create<PetSpinState>()(persist((set) => ({ spin: true, setSpin: (spin) => set({ spin }) }), { name: 'fico-pet-spin' }))
