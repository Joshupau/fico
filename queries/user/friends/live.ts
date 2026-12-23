// Live friend battles (migration 0082): one friend challenges, the other accepts, then both play a
// card each turn. The server keeps the challenge and the moves; Supabase Realtime tells each phone
// when something changes, and both phones replay the moves with utils/live-pvp.ts to show the same
// battle. Online only, like the rest of friends (supabaseServer).
//
// Demo builds have a pretend friend who accepts after a moment and picks cards at random.

import { useEffect, useState } from 'react'
import { supabaseServer } from '@/utils/supabase-client'
import { handOf, type LiveMove, type Side } from '@/utils/live-pvp'

export type MatchStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'done'

export interface LiveMatch {
  id: string
  status: MatchStatus
  challengerId: string
  defenderId: string
  /** Challenger first. The defender's pet is set when they accept. */
  sides: [Side, Side | null]
  winnerId: string | null
  createdAt: string
  updatedAt: string
}

export interface MatchData {
  match: LiveMatch
  /** Moves as the server shows them to me: my friend's card for a turn only once I've picked mine. */
  moves: (LiveMove & { at: string })[]
  /** 0 when I'm the challenger, 1 when I'm the defender. */
  me: 0 | 1
}

/** How long a challenge waits for an answer (the server cancels it after this too). */
export const CHALLENGE_SECONDS = 120

const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

/* eslint-disable @typescript-eslint/no-explicit-any */
const toSide = (p: any): Side | null =>
  p
    ? {
        username: String(p.username ?? ''),
        name: String(p.name ?? ''),
        look: (p.look ?? 'egg') as Side['look'],
        wearing: Array.isArray(p.wearing) ? p.wearing.map(String) : [],
        level: Number(p.level) || 1,
        hand: Array.isArray(p.hand) ? p.hand.map(String) : [],
      }
    : null

const toMatch = (r: any): LiveMatch => ({
  id: String(r.id),
  status: r.status,
  challengerId: String(r.challenger_id),
  defenderId: String(r.defender_id),
  sides: [toSide(r.challenger_pet)!, toSide(r.defender_pet)],
  winnerId: r.winner_id ?? null,
  createdAt: String(r.created_at),
  updatedAt: String(r.updated_at),
})

export async function myId(): Promise<string | null> {
  if (demo()) return DEMO_ME
  const { data } = await supabaseServer.auth.getSession()
  return data.session?.user.id ?? null
}

const fail = (error: { message?: string } | null) => {
  if (error) throw new Error(error.message ?? 'Something went wrong')
}

// --- calls ---------------------------------------------------------------------------------------

/** Challenge a friend. Returns the battle's id. */
export async function challenge(friendshipId: string, mine: Side): Promise<string> {
  if (demo()) return demoChallenge(mine)
  const { data, error } = await supabaseServer.rpc('pvp_challenge', { friendship: friendshipId })
  fail(error)
  return String(data)
}

export async function respond(matchId: string, accept: boolean): Promise<string> {
  if (demo()) return accept ? 'accepted' : 'declined'
  const { data, error } = await supabaseServer.rpc('pvp_respond', { match: matchId, accept })
  fail(error)
  return String(data)
}

/** Take back a challenge, or give up a battle (the friend wins). */
export async function leave(matchId: string) {
  if (demo()) return demoUpdate(matchId, (m) => (m.status === 'pending' ? { status: 'cancelled' } : m.status === 'accepted' ? { status: 'done', winnerId: DEMO_FRIEND } : {}))
  const { error } = await supabaseServer.rpc('pvp_leave', { match: matchId })
  fail(error)
}

export async function move(matchId: string, turn: number, card: string) {
  if (demo()) return demoMove(matchId, turn, card)
  const { error } = await supabaseServer.rpc('pvp_move', { match: matchId, turn, card })
  fail(error)
}

/** The battle is over (winner null: a draw). The first phone to say so counts. */
export async function finish(matchId: string, winnerId: string | null) {
  if (demo()) return demoUpdate(matchId, (m) => (m.status === 'accepted' ? { status: 'done', winnerId } : {}))
  const { error } = await supabaseServer.rpc('pvp_finish', { match: matchId, winner: winnerId })
  fail(error)
}

export async function loadMatch(matchId: string): Promise<MatchData | null> {
  const me = await myId()
  if (!me) return null
  if (demo()) {
    const d = demoMatches.get(matchId)
    return d ? { match: d.match, moves: d.moves.filter((m) => m.player === 0 || d.moves.some((x) => x.player === 0 && x.turn === m.turn)), me: 0 } : null
  }
  const [{ data: row, error }, { data: moves, error: movesError }] = await Promise.all([
    supabaseServer.from('pvp_matches').select('*').eq('id', matchId).maybeSingle(),
    supabaseServer.from('pvp_moves').select('*').eq('match_id', matchId).order('turn'),
  ])
  fail(error ?? movesError)
  if (!row) return null
  const match = toMatch(row)
  return {
    match,
    me: match.challengerId === me ? 0 : 1,
    moves: (moves ?? []).map((m: any) => ({ player: m.player_id === match.challengerId ? 0 : 1, turn: Number(m.turn), card: String(m.card), at: String(m.created_at) })),
  }
}

/** Challenges waiting for me to answer, newest first. */
export async function incomingChallenges(): Promise<LiveMatch[]> {
  if (demo()) return demoIncoming()
  const me = await myId()
  if (!me) return []
  const since = new Date(Date.now() - CHALLENGE_SECONDS * 1000).toISOString()
  const { data, error } = await supabaseServer.from('pvp_matches').select('*').eq('defender_id', me).eq('status', 'pending').gte('created_at', since).order('created_at', { ascending: false })
  if (error) return []
  return (data ?? []).map(toMatch)
}

// --- live updates --------------------------------------------------------------------------------

/** Calls back when a challenge comes in for me. Returns a stop function. */
export function onChallenge(me: string, cb: () => void) {
  if (demo()) return () => {}
  const channel = supabaseServer
    .channel(`pvp-in-${me}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pvp_matches', filter: `defender_id=eq.${me}` }, cb)
    .subscribe()
  return () => {
    supabaseServer.removeChannel(channel)
  }
}

/**
 * One battle, kept up to date: Realtime for the battle and its moves, and a slow check every few
 * seconds in case a message is missed (a phone waking up, a flaky connection).
 */
export function useLiveMatch(matchId: string | null) {
  const [data, setData] = useState<MatchData | null>(null)
  const [missing, setMissing] = useState(false)
  const [tick, setTick] = useState(0)
  const refresh = () => setTick((n) => n + 1)

  useEffect(() => {
    if (!matchId) return
    let stop = false
    loadMatch(matchId)
      .then((d) => {
        if (stop) return
        if (d) setData(d)
        else setMissing(true)
      })
      .catch((e) => console.warn('[pvp] could not load', e?.message ?? e))
    return () => {
      stop = true
    }
  }, [matchId, tick])

  useEffect(() => {
    if (!matchId) return
    const poll = window.setInterval(refresh, demo() ? 700 : 4000)
    const onShow = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onShow)
    let stopChannel = () => {}
    if (!demo()) {
      const channel = supabaseServer
        .channel(`pvp-${matchId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pvp_matches', filter: `id=eq.${matchId}` }, refresh)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pvp_moves', filter: `match_id=eq.${matchId}` }, refresh)
        .subscribe()
      stopChannel = () => {
        supabaseServer.removeChannel(channel)
      }
    }
    return () => {
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onShow)
      stopChannel()
    }
  }, [matchId])

  return { data, missing, refresh }
}

// --- demo ----------------------------------------------------------------------------------------

const DEMO_ME = 'demo-me'
const DEMO_FRIEND = 'demo-friend'
const demoMatches = new Map<string, { match: LiveMatch; moves: (LiveMove & { at: string })[] }>()
const DEMO_RIVAL: Side = { username: 'ana', name: 'Piso', look: 'young', wearing: ['flowers', 'scarf', 'color:rose'], level: 6, hand: ['gust', 'piggy', 'list', 'merienda'] }

function demoChallenge(mine: Side) {
  const id = `demo-${Date.now()}`
  const now = new Date().toISOString()
  demoMatches.set(id, {
    match: { id, status: 'pending', challengerId: DEMO_ME, defenderId: DEMO_FRIEND, sides: [mine, null], winnerId: null, createdAt: now, updatedAt: now },
    moves: [],
  })
  // The pretend friend says yes after a moment.
  window.setTimeout(() => demoUpdate(id, (m) => (m.status === 'pending' ? { status: 'accepted', sides: [m.sides[0], DEMO_RIVAL] } : {})), 2500)
  return id
}

function demoUpdate(id: string, change: (m: LiveMatch) => Partial<LiveMatch>) {
  const d = demoMatches.get(id)
  if (d) d.match = { ...d.match, ...change(d.match), updatedAt: new Date().toISOString() }
}

function demoMove(id: string, turn: number, card: string) {
  const d = demoMatches.get(id)
  if (!d || d.match.status !== 'accepted' || d.moves.some((m) => m.player === 0 && m.turn === turn)) return
  d.moves.push({ player: 0, turn, card, at: new Date().toISOString() })
  const hand = handOf(DEMO_RIVAL)
  window.setTimeout(() => {
    d.moves.push({ player: 1, turn, card: hand[Math.floor(Math.random() * hand.length)], at: new Date().toISOString() })
  }, 1200)
}

/** Demo only: `sessionStorage.fico_demo_challenge = '1'` shows a challenge from the pretend friend. */
function demoIncoming(): LiveMatch[] {
  if (typeof window === 'undefined' || window.sessionStorage.getItem('fico_demo_challenge') !== '1') return []
  const now = new Date().toISOString()
  return [{ id: 'demo-incoming', status: 'pending', challengerId: DEMO_FRIEND, defenderId: DEMO_ME, sides: [DEMO_RIVAL, null], winnerId: null, createdAt: now, updatedAt: now }]
}
