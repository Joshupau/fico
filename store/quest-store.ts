import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QuestMark } from '@/utils/quests'

interface QuestState {
  /** The local day the marks belong to, yyyy-mm-dd. Marks from another day don't count. */
  day: string
  marks: QuestMark[]
  mark: (day: string, mark: QuestMark) => void
}

export const useQuestStore = create<QuestState>()(
  persist(
    (set, get) => ({
      day: '',
      marks: [],
      mark: (day, mark) => {
        const marks = get().day === day ? get().marks : []
        if (get().day !== day || !marks.includes(mark)) set({ day, marks: marks.includes(mark) ? marks : [...marks, mark] })
      },
    }),
    { name: 'fico-quests' }
  )
)
