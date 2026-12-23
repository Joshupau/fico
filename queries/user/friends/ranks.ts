// Most active days board (migration 0085). Server only, like friends. Each row is a pet card and a
// count of days; the server counts the days from when entries were made, so nobody can type their way up,
// and nothing about money (or usernames) ever comes back.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import type { Look } from '@/utils/pet'

export type BoardScope = 'everyone' | 'friends'
export type BoardPeriod = 'month' | 'all'

export interface BoardRow {
  /** Null for you when you're hidden from the Everyone board. Ties share a place. */
  rank: number | null
  petName: string
  look: Look
  wearing: string[]
  level: number
  days: number
  isMe: boolean
}

export interface Board {
  rows: BoardRow[]
  /** Whether you're on the Everyone board. */
  onBoard: boolean
}

export const RANKS_KEY = ['friends', 'ranks']

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

// --- sample board for demo mode -------------------------------------------------------------------

let demoOnBoard = true
const DEMO: Omit<BoardRow, 'rank' | 'isMe'>[] = [
  { petName: 'Mango', look: 'peacock', wearing: ['tophat', 'bowtie'], level: 9, days: 22 },
  { petName: 'Bituin', look: 'young', wearing: ['flowers', 'color:sky'], level: 7, days: 19 },
  { petName: 'Piso', look: 'young', wearing: ['flowers', 'scarf', 'color:rose'], level: 6, days: 17 },
  { petName: 'Lakad', look: 'chick', wearing: ['cap'], level: 4, days: 12 },
  { petName: 'Pip', look: 'chick', wearing: ['cap'], level: 3, days: 9 },
  { petName: 'Kiko', look: 'egg', wearing: [], level: 1, days: 3 },
]
const DEMO_FRIENDS = new Set(['Mango', 'Piso', 'Pip'])

function demoBoard(scope: BoardScope, period: BoardPeriod, me: Omit<BoardRow, 'rank' | 'isMe' | 'days'>): Board {
  const scale = period === 'all' ? 3 : 1
  const others = DEMO.filter((r) => scope === 'everyone' || DEMO_FRIENDS.has(r.petName)).map((r) => ({ ...r, days: r.days * scale, isMe: false }))
  const mine = { ...me, days: 14 * scale, isMe: true }
  const ranked = [...others, ...(scope === 'friends' || demoOnBoard ? [mine] : [])].sort((a, b) => b.days - a.days || b.level - a.level)
  const rows: BoardRow[] = ranked.map((r) => ({ ...r, rank: ranked.findIndex((x) => x.days === r.days) + 1 }))
  if (scope === 'everyone' && !demoOnBoard) rows.push({ ...mine, rank: null })
  return { rows, onBoard: demoOnBoard }
}

// --- reads ---------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
const toRow = (r: any): BoardRow => ({
  rank: r.rank == null ? null : Number(r.rank),
  petName: String(r.pet_name ?? '') || 'Fico',
  look: (r.look ?? 'egg') as Look,
  wearing: Array.isArray(r.wearing) ? r.wearing.map(String) : [],
  level: Number(r.level) || 1,
  days: Number(r.days) || 0,
  isMe: !!r.is_me,
})

/** Null when the board isn't on the server yet (or there's no server). */
async function loadBoard(scope: BoardScope, period: BoardPeriod, me: Omit<BoardRow, 'rank' | 'isMe' | 'days'>): Promise<Board | null> {
  if (demo()) return demoBoard(scope, period, me)
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('social_leaderboard', { p_scope: scope, p_period: period })
  if (error) {
    console.warn('[ranks] could not load', error.message)
    return null
  }
  const list = (data ?? []) as any[]
  const mine = list.find((r) => r.is_me)
  return { rows: list.map(toRow), onBoard: mine?.on_board !== false }
}

/** `me` is only used by the demo board; the real one comes from your pet card on the server. */
export const useBoard = (scope: BoardScope, period: BoardPeriod, me: Omit<BoardRow, 'rank' | 'isMe' | 'days'>) =>
  useQuery({ queryKey: [...RANKS_KEY, scope, period, ...(demo() ? [me.petName, me.level] : [])], queryFn: () => loadBoard(scope, period, me), retry: 1, staleTime: 60_000 })

// --- changes -------------------------------------------------------------------------------------

export const useSetOnBoard = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (show: boolean) => {
      if (demo()) {
        demoOnBoard = show
        return
      }
      const { error } = await supabaseServer.rpc('social_set_on_board', { p_show: show })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RANKS_KEY }),
  })
}
