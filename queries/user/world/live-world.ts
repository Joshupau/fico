// The shared Map (fico-api migration 0090): pets of the players in the same room of a land walk around
// together, and up to four fight a boss at the same time. The server says who is in the room and what
// they look like; steps and phrases go phone to phone over a private Supabase Realtime channel.
//
// Realtime counts every message once per listener, so a phone sends where it is at most every
// SEND_MS, and the others walk the pet there tile by tile (hooks/use-live-world.ts).
//
// Demo builds have pretend players who wander about and join your fights.

import { useEffect, useState } from 'react'
import { supabaseServer } from '@/utils/supabase-client'
import { bossById } from '@/utils/bosses'
import type { Land } from '@/utils/page-scenes'
import { REST, isIn, replayTeam, type Seat, type TeamMove } from '@/utils/team-battle'
import { bossThings, canStand, type Dir } from '@/utils/world'

const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

/** What a player can say on the Map. Only these: there is no free text between strangers. */
export const PHRASES = ['Hi!', 'Follow me!', 'Boss time!', 'Good game!']
export const SEND_MS = 700

export interface Player {
  key: string
  name: string
  look: Seat['look']
  wearing: string[]
  level: number
  friend: boolean
}
export interface Look {
  players: Player[]
  parties: { boss: string; count: number }[]
}
export type WorldMessage = { type: 'at' | 'hi'; k: string; x: number; y: number; d: Dir } | { type: 'say'; k: string; n: number } | { type: 'party' }
export interface WorldLink {
  key: string
  send: (m: WorldMessage) => void
  look: () => Promise<Look>
  close: () => void
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const DIRS = ['up', 'down', 'left', 'right']
/** Messages come straight from other phones: anything odd is dropped. */
export function readMessage(type: string, p: any, land: Land): WorldMessage | null {
  if (type === 'party') return { type }
  if (typeof p?.k !== 'string' || p.k.length > 40) return null
  if (type === 'say') return Number.isInteger(p.n) && p.n >= 0 && p.n < PHRASES.length ? { type, k: p.k, n: p.n } : null
  if (type !== 'at' && type !== 'hi') return null
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !DIRS.includes(p.d) || !canStand(land, p.x, p.y)) return null
  return { type, k: p.k, x: p.x, y: p.y, d: p.d }
}

const toPet = (p: any): Omit<Seat, 'leftTurn' | 'hand'> => ({
  name: String(p?.name ?? ''),
  look: (p?.look ?? 'egg') as Seat['look'],
  wearing: Array.isArray(p?.wearing) ? p.wearing.map(String) : [],
  level: Number(p?.level) || 1,
})

async function rpc<T = any>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabaseServer.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

/** Listens on a private channel. `on` also hears when the connection drops. */
async function openChannel(topic: string, onMessage: (type: string, payload: any) => void, onDown?: () => void) {
  await supabaseServer.realtime.setAuth()
  const channel = supabaseServer.channel(topic, { config: { private: true, broadcast: { self: false } } })
  channel.on('broadcast', { event: '*' }, (m: any) => onMessage(String(m.event), m.payload))
  try {
    await new Promise<void>((done, fail) => {
      channel.subscribe((status: string) => {
        if (status === 'SUBSCRIBED') done()
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          fail(new Error(`channel ${status}`))
          onDown?.()
        }
      })
    })
  } catch (e) {
    supabaseServer.removeChannel(channel)
    throw e
  }
  return {
    send: (event: string, payload: object) => void channel.send({ type: 'broadcast', event, payload }),
    close: () => void supabaseServer.removeChannel(channel),
  }
}

/** Go online in a land. `onDown` is called once when the connection is lost. */
export async function openWorld(land: Land, onMessage: (m: WorldMessage) => void, onDown: () => void): Promise<WorldLink> {
  if (demo()) return demoWorld(land, onMessage)
  const { key, room } = await rpc<{ key: string; room: number }>('world_join', { p_land: land })
  let closed = false
  const channel = await openChannel(
    `world:${land}:${room}`,
    (type, payload) => {
      const m = readMessage(type, payload, land)
      if (m && !closed) onMessage(m)
    },
    () => !closed && onDown()
  )
  return {
    key,
    send: ({ type, ...rest }) => channel.send(type, rest),
    look: async () => {
      const r = await rpc<any>('world_look')
      if (!r) throw new Error('not in the world any more')
      return { players: (r.players ?? []).map((p: any) => ({ ...toPet(p), key: String(p.key), friend: !!p.friend })), parties: (r.parties ?? []).map((p: any) => ({ boss: String(p.boss), count: Number(p.count) })) }
    },
    close: () => {
      closed = true
      channel.close()
    },
  }
}

export const leaveWorld = () => (demo() ? Promise.resolve() : rpc('world_leave'))

// --- boss fights together ---------------------------------------------------------------------------

export interface TeamFight {
  id: string
  boss: string
  status: 'lobby' | 'on' | 'ended'
  turn: number
  /** My place in `seats`. */
  me: number
  seats: Seat[]
  moves: TeamMove[]
}

/** Joins the party waiting at this boss, or starts one. `mine` is only used by the demo: the server has the pet card. */
export const joinFight = async (boss: string, mine: Seat): Promise<string> => (demo() ? demoJoin(boss, mine) : rpc<string>('world_fight_join', { p_boss: boss }))
export const startFight = async (id: string) => (demo() ? demoStart(id) : rpc('world_fight_start', { p_fight: id }))
export const playCard = async (id: string, turn: number, card: string) => (demo() ? demoPlay(id, turn, 0, card) : rpc('world_fight_move', { p_fight: id, p_turn: turn, p_card: card }))
export const leaveFight = async () => (demo() ? demoFights.clear() : rpc('world_fight_leave'))

async function loadFight(id: string): Promise<TeamFight | null> {
  if (demo()) return demoFights.get(id) ?? null
  const r = await rpc<any>('world_fight_state', { p_fight: id })
  if (!r) return null
  // Seats can have gaps when someone left the party before the start; the rules count from 0.
  const order: number[] = r.players.map((p: any) => Number(p.seat))
  return {
    id: String(r.id),
    boss: String(r.boss),
    status: r.status,
    turn: Number(r.turn),
    me: order.indexOf(Number(r.me)),
    seats: r.players.map((p: any): Seat => ({ ...toPet(p), hand: Array.isArray(p.hand) ? p.hand.map(String) : [], leftTurn: p.left_turn ?? null })),
    moves: r.moves.map((m: any) => ({ turn: Number(m.turn), seat: order.indexOf(Number(m.seat)), card: m.card ?? null })),
  }
}

/** One fight, kept up to date: the others nudge this phone when they do something, and a slow check covers a missed nudge. */
export function useTeamFight(id: string | null) {
  const [fight, setFight] = useState<TeamFight | null>(null)
  const [missing, setMissing] = useState(false)
  const [nudge, setNudge] = useState<() => void>(() => () => {})
  useEffect(() => {
    if (!id) return
    let stop = false
    let channel: Awaited<ReturnType<typeof openChannel>> | null = null
    let asked = 0
    let shown = 0
    const load = () => {
      const n = ++asked
      return loadFight(id)
        .then((f) => {
          // Answers can come back out of order: an older one never replaces a newer one.
          if (stop || n < shown) return
          shown = n
          if (f) setFight(f)
          else setMissing(true)
        })
        .catch((e) => console.warn('[world] could not load the fight', e?.message ?? e))
    }
    setNudge(() => () => {
      channel?.send('go', {})
      void load()
    })
    void load()
    if (!demo())
      openChannel(`fight:${id}`, () => void load())
        .then((c) => {
          if (stop) return c.close()
          channel = c
          c.send('go', {})
        })
        .catch((e) => console.warn('[world] no live channel, checking every few seconds', e?.message ?? e))
    const poll = window.setInterval(load, demo() ? 400 : 3000)
    const onShow = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      stop = true
      channel?.close()
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [id])
  return { fight, missing, nudge }
}

// --- demo -------------------------------------------------------------------------------------------

const BOTS: (Player & { hand: string[] })[] = [
  { key: 'b1', name: 'Piso', look: 'young', wearing: ['flowers', 'scarf', 'color:rose'], level: 6, friend: true, hand: ['gust', 'piggy', 'list', 'merienda'] },
  { key: 'b2', name: 'Mango', look: 'peacock', wearing: [], level: 9, friend: false, hand: ['fullfan', 'list', 'pockets', 'payday'] },
  { key: 'b3', name: 'Tala', look: 'chick', wearing: ['scarf'], level: 3, friend: false, hand: ['coin', 'list', 'umbrella', 'merienda'] },
]
const rand = (n: number) => Math.floor(Math.random() * n)

function demoWorld(land: Land, onMessage: (m: WorldMessage) => void): WorldLink {
  const boss = bossThings().find((t) => t.land === land)?.id
  const spot = () => {
    for (;;) {
      // Near town, where a demo player starts, so the bots are easy to see on a big land.
      const x = rand(18)
      const y = rand(14)
      if (canStand(land, x, y)) return { x, y }
    }
  }
  const at = new Map(BOTS.map((b) => [b.key, spot()]))
  const tell = (k: string) => onMessage({ type: 'at', k, ...at.get(k)!, d: 'down' })
  const timer = window.setInterval(() => {
    const k = BOTS[rand(BOTS.length)].key
    if (Math.random() < 0.15) return onMessage({ type: 'say', k, n: rand(PHRASES.length) })
    const from = at.get(k)!
    const to = { x: from.x + rand(7) - 3, y: from.y + rand(7) - 3 }
    if (!canStand(land, to.x, to.y)) return
    at.set(k, to)
    tell(k)
  }, 900)
  return {
    key: 'demo-me',
    send: (m) => m.type === 'hi' && window.setTimeout(() => BOTS.forEach((b) => tell(b.key)), 300),
    look: async () => ({ players: BOTS, parties: boss ? [{ boss, count: 1 }] : [] }),
    close: () => clearInterval(timer),
  }
}

const demoFights = new Map<string, TeamFight>()
const demoSet = (id: string, change: (f: TeamFight) => Partial<TeamFight>) => {
  const f = demoFights.get(id)
  if (f) demoFights.set(id, { ...f, ...change(f) })
}
function demoJoin(boss: string, mine: Seat) {
  const id = `demo-${Date.now()}`
  const seat = ({ key: _key, friend: _friend, ...b }: (typeof BOTS)[number]): Seat => ({ ...b, leftTurn: null })
  demoFights.set(id, { id, boss, status: 'lobby', turn: 1, me: 0, seats: [mine], moves: [] })
  BOTS.forEach((b, i) => window.setTimeout(() => demoSet(id, (f) => (f.status === 'lobby' ? { seats: [...f.seats, seat(b)] } : {})), 1200 + i * 1300))
  return id
}
function demoStart(id: string) {
  demoSet(id, () => ({ status: 'on' }))
  demoBots(id)
}
function demoBots(id: string) {
  const f = demoFights.get(id)
  if (!f || f.status !== 'on') return
  const { state } = replayTeam(f.id, bossById(f.boss)!, f.seats, f.moves, f.turn)
  if (state.result !== 'on') return
  f.seats.forEach((s, i) => {
    if (i === f.me || !isIn(s, f.turn)) return
    const can = s.hand.filter((c) => state.uses[i][c] > 0)
    window.setTimeout(() => demoPlay(id, f.turn, i, state.hp[i] === 0 ? REST : (can[rand(can.length)] ?? 'flap')), 1200 + rand(2500))
  })
}
function demoPlay(id: string, turn: number, seat: number, card: string) {
  const f = demoFights.get(id)
  if (!f || f.turn !== turn || f.moves.some((m) => m.turn === turn && m.seat === seat)) return
  const moves = [...f.moves, { turn, seat, card }]
  const done = moves.filter((m) => m.turn === turn).length === f.seats.length
  demoFights.set(id, { ...f, moves, turn: done ? turn + 1 : turn })
  if (done) demoBots(id)
}
