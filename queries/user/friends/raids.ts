// Raids (fico-api migration 0089): up to four friends fight one boss over three days. Online only, like
// friends. Members see each other's pet card only, never money. The server checks that you logged today,
// keeps each round's damage within what your level can deal, and picks the loot when the boss falls.

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabaseServer } from '@/utils/supabase-client'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { bossById, raidCounted } from '@/utils/bosses'
import type { Look, PetRow } from '@/utils/pet'

export const RAIDS_KEY = ['raids']

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
// Written out so production builds drop the sample raid (see lib/demo/demo.ts).
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

export interface RaidMember {
  me: boolean
  leader: boolean
  state: 'invited' | 'joined'
  username: string
  petName: string
  look: Look
  wearing: string[]
  level: number
  damage: number
  hitToday: boolean
}

export interface Raid {
  id: string
  boss: string
  hp: number
  maxHp: number
  status: 'open' | 'won' | 'ended'
  endsAt: string
  wonAt: string | null
  isLeader: boolean
  myState: 'invited' | 'joined'
  myLoot: string[]
  hitToday: boolean
  members: RaidMember[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const toRaid = (r: any): Raid => ({
  id: String(r.id),
  boss: String(r.boss),
  hp: Number(r.hp) || 0,
  maxHp: Number(r.max_hp) || 1,
  status: r.status,
  endsAt: String(r.ends_at),
  wonAt: r.won_at ?? null,
  isLeader: !!r.is_leader,
  myState: r.my_state,
  myLoot: Array.isArray(r.my_loot) ? r.my_loot.map(String) : [],
  hitToday: !!r.hit_today,
  members: (Array.isArray(r.members) ? r.members : []).map(
    (m: any): RaidMember => ({
      me: !!m.me,
      leader: !!m.leader,
      state: m.state,
      username: String(m.username ?? ''),
      petName: String(m.pet_name ?? ''),
      look: (m.look ?? 'egg') as Look,
      wearing: Array.isArray(m.wearing) ? m.wearing.map(String) : [],
      level: Number(m.level) || 1,
      damage: Number(m.damage) || 0,
      hitToday: !!m.hit_today,
    })
  ),
})

// --- sample raid for demo mode ---------------------------------------------------------------------

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString()
let demoRaids: Raid[] = [
  {
    id: 'demo-raid',
    boss: 'golem',
    hp: 214,
    maxHp: 480,
    status: 'open',
    endsAt: inDays(2),
    wonAt: null,
    isLeader: false,
    myState: 'joined',
    myLoot: [],
    hitToday: false,
    members: [
      { me: false, leader: true, state: 'joined', username: 'mika', petName: 'Mango', look: 'young', wearing: ['flowers', 'color:mint'], level: 7, damage: 151, hitToday: true },
      { me: true, leader: false, state: 'joined', username: 'you', petName: 'Pip', look: 'chick', wearing: ['cap'], level: 4, damage: 0, hitToday: false },
      { me: false, leader: false, state: 'joined', username: 'jun', petName: 'Kiko', look: 'chick', wearing: ['scarf', 'color:ruby'], level: 3, damage: 115, hitToday: false },
    ],
  },
]

async function loadRaids(): Promise<Raid[] | null> {
  if (demo()) return demoRaids
  if (!enabledBackend()) return null
  const { data, error } = await supabaseServer.rpc('raid_list')
  if (error) throw error
  return (Array.isArray(data) ? data : []).map(toRaid)
}

export const useRaids = () => useQuery({ queryKey: RAIDS_KEY, queryFn: loadRaids, retry: 1, staleTime: 20_000, refetchInterval: 30_000 })

/** Puts the server's raid loot into the pet's `earned` map, once. Quiet when there is nothing new. */
export async function keepRaidLoot(queryClient: QueryClient, raids: Raid[]) {
  const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
  if (!pet) return
  const day = new Date().toISOString().slice(0, 10)
  const fresh = raids.flatMap((r) => r.myLoot).filter((id) => !(`loot:${id}` in pet.earned))
  if (!fresh.length) return
  await savePet(queryClient, { earned: { ...pet.earned, ...Object.fromEntries(fresh.map((id) => [`loot:${id}`, day])) } })
}

// --- changes -------------------------------------------------------------------------------------

export type HitResult = { result: 'hit'; damage: number; hp: number; status: Raid['status']; loot: string[] } | { result: 'already' | 'no_log' | 'over' | 'not_member' }

async function hit(raid: string, damage: number, level: number): Promise<HitResult> {
  if (demo()) {
    const r = demoRaids.find((x) => x.id === raid)!
    const dealt = raidCounted(bossById(r.boss)!, level, damage, r.hp)
    const hp = r.hp - dealt
    const won = hp <= 0
    const loot = won ? [`crest-${r.boss}`, 'aurora'] : []
    demoRaids = demoRaids.map((x) =>
      x.id === raid ? { ...x, hp, status: won ? 'won' : 'open', hitToday: true, myLoot: loot, members: x.members.map((m) => (m.me ? { ...m, damage: m.damage + dealt, hitToday: true } : m)) } : x
    )
    return { result: 'hit', damage: dealt, hp, status: won ? 'won' : 'open', loot }
  }
  const { data, error } = await supabaseServer.rpc('raid_hit', { p_raid: raid, p_damage: Math.max(0, Math.round(damage)) })
  if (error) throw error
  const d = data as any
  return d.result === 'hit' ? { result: 'hit', damage: Number(d.damage) || 0, hp: Number(d.hp) || 0, status: d.status, loot: Array.isArray(d.loot) ? d.loot.map(String) : [] } : { result: d.result }
}

export function useRaidHit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ raid, damage, level }: { raid: string; damage: number; level: number }) => hit(raid, damage, level),
    onSettled: () => queryClient.invalidateQueries({ queryKey: RAIDS_KEY }),
  })
}

async function start(boss: string, friendships: string[]): Promise<string> {
  if (demo()) {
    const b = bossById(boss)!
    const id = `demo-${Date.now()}`
    demoRaids = [
      { id, boss, hp: b.raidHp, maxHp: b.raidHp, status: 'open', endsAt: inDays(3), wonAt: null, isLeader: true, myState: 'joined', myLoot: [], hitToday: false, members: [{ me: true, leader: true, state: 'joined', username: 'you', petName: 'Pip', look: 'chick', wearing: [], level: 4, damage: 0, hitToday: false }] },
      ...demoRaids.map((r) => ({ ...r, status: 'ended' as const })),
    ]
    return id
  }
  const { data, error } = await supabaseServer.rpc('raid_start', { p_boss: boss, p_friendships: friendships })
  if (error) throw error
  return String(data)
}

export function useStartRaid() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ boss, friendships }: { boss: string; friendships: string[] }) => start(boss, friendships),
    onSettled: () => queryClient.invalidateQueries({ queryKey: RAIDS_KEY }),
  })
}

export function useRaidRespond() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ raid, accept }: { raid: string; accept: boolean }): Promise<string> => {
      if (demo()) return 'joined'
      const { data, error } = await supabaseServer.rpc('raid_respond', { p_raid: raid, p_accept: accept })
      if (error) throw error
      return String(data)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: RAIDS_KEY }),
  })
}

export function useRaidLeave() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (raid: string) => {
      if (demo()) {
        demoRaids = demoRaids.filter((r) => r.id !== raid)
        return
      }
      const { error } = await supabaseServer.rpc('raid_leave', { p_raid: raid })
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: RAIDS_KEY }),
  })
}

/** Friendly words for errors the server raises. */
export function raidError(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? '')
  if (msg.includes('already in a raid')) return 'You are already in a raid. Finish or leave it first.'
  if (msg.includes('not friends')) return 'You can only bring friends.'
  if (msg.includes('at most four')) return 'A raid party is at most four.'
  return 'Could not reach the raid. Check your connection and try again.'
}
