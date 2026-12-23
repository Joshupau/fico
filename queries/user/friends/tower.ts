// Endless tower (fico-api migration 0097). Online only, like raids. The server keeps each player's best
// floor and today's tries, and counts floors one at a time inside the caps in utils/tower.ts. The board
// shows pet cards and floors only: never money, never usernames.

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { supabaseServer } from '@/utils/supabase-client'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { TOWER_TRIES, climbAllowed, startFloor, towerCap } from '@/utils/tower'
import type { Look, PetRow } from '@/utils/pet'

export const TOWER_KEY = ['tower']

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
// Written out so production builds drop the sample tower (see lib/demo/demo.ts).
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

export interface TowerState {
  best: number
  /** Where the next try starts. */
  start: number
  triesLeft: number
  loggedToday: boolean
  /** The highest floor the server will count at this level. */
  cap: number
}

export type TowerScope = 'everyone' | 'friends'
export interface TowerRow {
  rank: number | null
  petName: string
  look: Look
  wearing: string[]
  level: number
  floor: number
  isMe: boolean
}

// --- sample tower for demo mode --------------------------------------------------------------------

const demoTower = { best: 7, used: 0, run: null as null | { id: string; start: number; reached: number } }
const DEMO_ROWS: Omit<TowerRow, 'rank' | 'isMe'>[] = [
  { petName: 'Mango', look: 'peacock', wearing: ['tophat', 'bowtie'], level: 9, floor: 34 },
  { petName: 'Bituin', look: 'young', wearing: ['flowers', 'color:sky'], level: 7, floor: 26 },
  { petName: 'Piso', look: 'young', wearing: ['flowers', 'scarf', 'color:rose'], level: 6, floor: 21 },
  { petName: 'Lakad', look: 'chick', wearing: ['cap'], level: 4, floor: 15 },
  { petName: 'Kiko', look: 'egg', wearing: [], level: 1, floor: 4 },
]
const DEMO_FRIENDS = new Set(['Mango', 'Piso'])

// --- reads ---------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
async function loadState(level: number): Promise<TowerState | null> {
  if (demo()) return { best: demoTower.best, start: startFloor(demoTower.best), triesLeft: TOWER_TRIES - demoTower.used, loggedToday: true, cap: towerCap(level) }
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('tower_state')
  if (error) {
    console.warn('[tower] could not load', error.message)
    return null
  }
  const r = (Array.isArray(data) ? data[0] : data) as any
  if (!r) return null
  return { best: Number(r.best) || 0, start: Number(r.start_floor) || 1, triesLeft: Number(r.tries_left) || 0, loggedToday: !!r.logged_today, cap: Number(r.cap) || towerCap(1) }
}

/** `level` is only used by demo mode; the server works out the level itself. */
export const useTowerState = (level: number) => useQuery({ queryKey: [...TOWER_KEY, 'state', ...(demo() ? [level] : [])], queryFn: () => loadState(level), retry: 1, staleTime: 20_000 })

async function loadBoard(scope: TowerScope, me: Omit<TowerRow, 'rank' | 'isMe' | 'floor'>): Promise<TowerRow[] | null> {
  if (demo()) {
    const rows = [...DEMO_ROWS.filter((r) => scope === 'everyone' || DEMO_FRIENDS.has(r.petName)).map((r) => ({ ...r, isMe: false })), { ...me, floor: demoTower.best, isMe: true }].sort((a, b) => b.floor - a.floor)
    return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.floor === r.floor) + 1 }))
  }
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('tower_board', { p_scope: scope })
  if (error) {
    console.warn('[tower] could not load the board', error.message)
    return null
  }
  return ((data ?? []) as any[]).map((r) => ({
    rank: r.rank == null ? null : Number(r.rank),
    petName: String(r.pet_name ?? '') || 'Fico',
    look: (r.look ?? 'egg') as Look,
    wearing: Array.isArray(r.wearing) ? r.wearing.map(String) : [],
    level: Number(r.level) || 1,
    floor: Number(r.floor) || 0,
    isMe: !!r.is_me,
  }))
}

export const useTowerBoard = (scope: TowerScope, me: Omit<TowerRow, 'rank' | 'isMe' | 'floor'>) =>
  useQuery({ queryKey: [...TOWER_KEY, 'board', scope, ...(demo() ? [me.petName, me.level] : [])], queryFn: () => loadBoard(scope, me), retry: 1, staleTime: 60_000 })

// --- a try ---------------------------------------------------------------------------------------

/** Readable reasons for what the server turns down. */
export function towerError(e: unknown): string {
  const m = String((e as any)?.message ?? '')
  if (m.includes('log something')) return 'Log something today to climb the tower.'
  if (m.includes('no tries')) return 'No tries left today. Come back tomorrow.'
  if (m.includes('too high')) return 'That floor is too high for your level for now. Level up to climb on.'
  if (m.includes('try is over')) return 'This try is over.'
  return 'Couldn\u2019t reach the tower. Check your connection and try again.'
}

/** Starts a try: uses one of today's tries and says which floor it starts on. */
export async function startTry(): Promise<{ id: string; start: number }> {
  if (demo()) {
    if (demoTower.used >= TOWER_TRIES) throw new Error('no tries left today')
    demoTower.used++
    const start = startFloor(demoTower.best)
    demoTower.run = { id: `demo-${demoTower.used}`, start, reached: start - 1 }
    return { id: demoTower.run.id, start }
  }
  const { data, error } = await supabaseServer.rpc('tower_start')
  if (error) throw error
  const r = (Array.isArray(data) ? data[0] : data) as any
  return { id: String(r.run_id), start: Number(r.start_floor) || 1 }
}

// The server counts a floor no sooner than 8 seconds after the last one. A quick fight waits a little.
const MIN_GAP = 8_500
let lastClimb = 0

/** Tells the server a floor was cleared. Returns the best floor after it. */
export async function climbFloor(run: string, floor: number, level: number): Promise<number> {
  if (demo()) {
    const r = demoTower.run
    if (!r || r.id !== run || !climbAllowed(r, floor, level)) throw new Error('too high for this try')
    r.reached = floor
    demoTower.best = Math.max(demoTower.best, floor)
    return demoTower.best
  }
  const wait = lastClimb + MIN_GAP - Date.now()
  if (wait > 0) await new Promise((ok) => setTimeout(ok, wait))
  lastClimb = Date.now()
  const { data, error } = await supabaseServer.rpc('tower_climb', { p_run: run, p_floor: floor })
  if (error) throw error
  return Number(data) || floor
}

export async function endTry(run: string) {
  if (demo()) {
    demoTower.run = null
    return
  }
  await supabaseServer.rpc('tower_end', { p_run: run })
}

/** Called when a try starts, so the floor-gap timer starts with it. */
export const markTryStart = () => {
  lastClimb = Date.now()
}

export const useRefreshTower = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: TOWER_KEY })
}

/** The first win of a logged day counts as the day's win, the same as any battle. No XP or cards beyond that. */
export function saveTowerWin(queryClient: QueryClient) {
  const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
  if (!pet) return
  const today = format(new Date(), 'yyyy-MM-dd')
  const key = `win:${today}`
  if (key in pet.earned) return
  savePet(queryClient, { earned: { ...pet.earned, [key]: today } }).catch(() => toast.error('Could not save the win. Check your connection and try again.'))
}
