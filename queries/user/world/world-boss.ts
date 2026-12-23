// The weekly world boss (fico-api migration 0096): every Fico player fights one shared boss from Monday
// to Sunday. Online only, like raids. Players see pet cards only, never usernames or money. The server
// checks that you logged today, keeps each attack within what your level can deal, and says which weeks'
// rewards are ready (from their Sunday). Rules in utils/world-boss.ts.

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { supabaseServer } from '@/utils/supabase-client'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import type { Look, PetRow } from '@/utils/pet'
import { WORLD_HP_PER_PLAYER, weekOf, worldBossOf, worldCounted, worldRewards, type WorldReward } from '@/utils/world-boss'

export const WORLD_BOSS_KEY = ['world-boss']

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
// Written out so production builds drop the sample boss (see lib/demo/demo.ts).
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

export interface WorldHelper {
  rank: number
  me: boolean
  friend: boolean
  petName: string
  look: Look
  wearing: string[]
  level: number
  damage: number
  days: number
}

export interface WorldBossWeek {
  week: string
  boss: string
  hp: number
  maxHp: number
  helpers: number
  status: 'open' | 'won'
  wonAt: string | null
  today: string
  hitToday: boolean
  loggedToday: boolean
  myDamage: number
  myDays: number
  top: WorldHelper[]
  rewards: WorldReward[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const toWeek = (d: any): WorldBossWeek => ({
  week: String(d.week),
  boss: String(d.boss),
  hp: Number(d.hp) || 0,
  maxHp: Number(d.max_hp) || 1,
  helpers: Number(d.helpers) || 0,
  status: d.status === 'won' ? 'won' : 'open',
  wonAt: d.won_at ?? null,
  today: String(d.today),
  hitToday: !!d.hit_today,
  loggedToday: !!d.logged_today,
  myDamage: Number(d.my_damage) || 0,
  myDays: Number(d.my_days) || 0,
  top: (Array.isArray(d.top) ? d.top : []).map(
    (h: any): WorldHelper => ({
      rank: Number(h.rank) || 0,
      me: !!h.me,
      friend: !!h.friend,
      petName: String(h.pet_name ?? ''),
      look: (h.look ?? 'egg') as Look,
      wearing: Array.isArray(h.wearing) ? h.wearing.map(String) : [],
      level: Number(h.level) || 1,
      damage: Number(h.damage) || 0,
      days: Number(h.days) || 0,
    })
  ),
  rewards: (Array.isArray(d.rewards) ? d.rewards : []).map((r: any): WorldReward => ({ week: String(r.week), boss: String(r.boss), won: !!r.won })),
})

// --- sample week for demo mode ---------------------------------------------------------------------

const todayStr = () => format(new Date(), 'yyyy-MM-dd')
function demoStart(): WorldBossWeek {
  const today = todayStr()
  const week = weekOf(today)
  const others: WorldHelper[] = [
    { rank: 1, me: false, friend: true, petName: 'Mango', look: 'young', wearing: ['flowers', 'color:mint'], level: 7, damage: 412, days: 3, },
    { rank: 2, me: false, friend: false, petName: 'Bituin', look: 'peacock', wearing: ['crown', 'color:aurora'], level: 10, damage: 388, days: 2 },
    { rank: 3, me: false, friend: false, petName: 'Kiko', look: 'chick', wearing: ['scarf'], level: 4, damage: 205, days: 3 },
    { rank: 4, me: false, friend: false, petName: 'Tala', look: 'chick', wearing: ['cap', 'color:ruby'], level: 3, damage: 131, days: 2 },
  ]
  const helpers = 6
  const dealt = others.reduce((s, h) => s + h.damage, 0) + 140
  return {
    week,
    boss: worldBossOf(week).id,
    hp: helpers * WORLD_HP_PER_PLAYER - dealt,
    maxHp: helpers * WORLD_HP_PER_PLAYER,
    helpers,
    status: 'open',
    wonAt: null,
    today,
    hitToday: false,
    loggedToday: true,
    myDamage: 0,
    myDays: 0,
    top: others,
    rewards: [{ week: weekOf(format(new Date(Date.now() - 7 * 86_400_000), 'yyyy-MM-dd')), boss: 'minkraken', won: true }],
  }
}
let demoWeek: WorldBossWeek | null = null

async function load(): Promise<WorldBossWeek | null> {
  if (demo()) return (demoWeek ??= demoStart())
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('world_boss_state')
  if (error) throw error
  return toWeek(data)
}

export const useWorldBoss = () => useQuery({ queryKey: WORLD_BOSS_KEY, queryFn: load, retry: 1, staleTime: 20_000, refetchInterval: 60_000 })

/** Puts the ready rewards into the pet's `earned` map, once. Returns what was new, for the reward note. */
export async function keepWorldRewards(queryClient: QueryClient, week: WorldBossWeek): Promise<WorldReward[]> {
  const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
  if (!pet) return []
  const patch = worldRewards(week.rewards, pet.earned, week.today)
  if (!Object.keys(patch).length) return []
  await savePet(queryClient, { earned: { ...pet.earned, ...patch } })
  return week.rewards.filter((r) => `world:${r.week}` in patch || `worldwin:${r.week}` in patch)
}

// --- the day's attack ----------------------------------------------------------------------------

export type WorldHitResult = { result: 'hit'; damage: number; hp: number; maxHp: number; status: WorldBossWeek['status'] } | { result: 'already' | 'no_log' | 'over' }

async function hit(damage: number, level: number): Promise<WorldHitResult> {
  if (demo()) {
    const w = (demoWeek ??= demoStart())
    if (w.hitToday) return { result: 'already' }
    const dealt = worldCounted(level, damage, w.hp)
    const hp = w.hp - dealt
    const status = hp <= 0 ? 'won' : 'open'
    const me: WorldHelper = { rank: 0, me: true, friend: false, petName: 'You', look: 'chick', wearing: [], level, damage: w.myDamage + dealt, days: w.myDays + 1 }
    const top = [...w.top.filter((h) => !h.me), me].sort((a, b) => b.damage - a.damage).map((h, i) => ({ ...h, rank: i + 1 }))
    demoWeek = { ...w, hp, status, hitToday: true, myDamage: w.myDamage + dealt, myDays: w.myDays + 1, top }
    return { result: 'hit', damage: dealt, hp, maxHp: w.maxHp, status }
  }
  const { data, error } = await supabaseServer.rpc('world_boss_hit', { p_damage: Math.max(0, Math.round(damage)) })
  if (error) throw error
  const d = data as any
  return d.result === 'hit'
    ? { result: 'hit', damage: Number(d.damage) || 0, hp: Number(d.hp) || 0, maxHp: Number(d.max_hp) || 1, status: d.status === 'won' ? 'won' : 'open' }
    : { result: d.result }
}

export function useWorldBossHit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ damage, level }: { damage: number; level: number }) => hit(damage, level),
    onSettled: () => queryClient.invalidateQueries({ queryKey: WORLD_BOSS_KEY }),
  })
}
