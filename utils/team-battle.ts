// A land boss fought by one to four pets at the same time. Pure rules, no I/O. Every phone replays the
// same cards with the same seed, so all of them see the same fight without a server working it out
// (scripts/test-team-battle.mts checks that). Card and level rules are the ones in utils/battle.ts.
//
// Each turn everybody picks a card, then all of them play at once and the boss hits every pet still up.
// Its HP grows with the party, faster than its hits do, so four pets have a longer fight than one. What a party adds: two or more
// attacks of the same kind in one turn are a combo, and a heal also gives half to the others.

import { FLAP, HIT_PER_LEVEL, KIND_NAME, cardById, hitPops, petMaxHp, type Card, type Kind, type Pop } from './battle'
import type { Boss } from './bosses'
import { handOf, seeded, type Side } from './live-pvp'

export const PARTY = 4
/** Seconds to pick a card on screen. The server only steps in after 45, for a player who went quiet. */
export const TEAM_TURN_SECONDS = 20
export const TEAM_MAX_TURNS = 40
/** Boss HP for each pet after the first. */
const HP_PER_EXTRA = 1.8
export const COMBO = 1.2
/** What a knocked-out pet sends, so the others don't wait for it. */
export const REST = 'rest'

export interface Seat extends Omit<Side, 'username'> {
  /** Out of the fight from this turn on. */
  leftTurn: number | null
}

export interface TeamState {
  turn: number
  hp: number[]
  maxHp: number[]
  bossHp: number
  bossMaxHp: number
  uses: Record<string, number>[]
  softened: number
  raged: boolean
  result: 'on' | 'won' | 'lost'
}

export interface TeamStep {
  text: string
  hp: number[]
  bossHp: number
  /** Seats that play or are hit in this step. */
  who: number[]
  act?: 'hit-boss' | 'hit-pets' | 'heal' | 'boss-out' | 'rest'
  /** What pops up over the boss ('boss') or a seat. */
  pops?: Pop[]
}

export const teamBossHp = (boss: Boss, party: number) => Math.round(boss.hp * (1 + HP_PER_EXTRA * (party - 1)))
export const seatName = (s: Pick<Seat, 'name'>) => s.name.trim() || 'Fico'
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

export function startTeam(boss: Boss, seats: Seat[]): TeamState {
  const maxHp = seats.map((s) => petMaxHp(s.level, false))
  const bossMaxHp = teamBossHp(boss, seats.length)
  return {
    turn: 1,
    hp: [...maxHp],
    maxHp,
    bossHp: bossMaxHp,
    bossMaxHp,
    uses: seats.map((s) => Object.fromEntries(handOf(s).map((id) => [id, cardById(id)!.uses]))),
    softened: 0,
    raged: false,
    result: 'on',
  }
}

/** Still in the fight this turn, knocked out or not. */
export const isIn = (s: Seat, turn: number) => s.leftTurn === null || turn < s.leftTurn

/** One turn: `picks` has a card id for each seat (missing: it does nothing). */
export function playTeamTurn(boss: Boss, seats: Seat[], state: TeamState, picks: (string | undefined)[], rng: () => number): { state: TeamState; steps: TeamStep[] } {
  if (state.result !== 'on') return { state, steps: [] }
  const next: TeamState = { ...state, turn: state.turn + 1, hp: [...state.hp], uses: state.uses.map((u) => ({ ...u })) }
  const steps: TeamStep[] = []
  const say = (text: string, who: number[] = [], act?: TeamStep['act'], pops?: Pop[]) => steps.push({ text, hp: [...next.hp], bossHp: next.bossHp, who, act, ...(pops ? { pops } : {}) })
  const up = seats.map((_, i) => i).filter((i) => isIn(seats[i], state.turn) && state.hp[i] > 0)
  const name = (i: number) => seatName(seats[i])

  const cards = new Map<number, Card>()
  for (const i of up) {
    const id = picks[i]
    if (!id || id === REST) continue
    const c = cardById(id)
    const card = c && (state.uses[i][id] ?? 0) > 0 ? c : FLAP
    if (card !== FLAP) next.uses[i][card.id] -= 1
    cards.set(i, card)
  }

  const attacks: Partial<Record<Kind, number>> = {}
  for (const c of cards.values()) if (c.power && c !== FLAP) attacks[c.kind] = (attacks[c.kind] ?? 0) + 1
  for (const k of Object.keys(attacks) as Kind[]) if (attacks[k]! >= 2) say(`${KIND_NAME[k]} combo! ${attacks[k]} cards hit harder together.`, [...cards].filter(([, c]) => c.kind === k).map(([i]) => i))

  for (const [i, card] of cards) {
    if (!card.power) continue
    const spot = card.kind === boss.weak ? 1.5 : card.kind === boss.tough ? 0.6 : 1
    const combo = card !== FLAP && attacks[card.kind]! >= 2 ? COMBO : 1
    const hits: number[] = []
    for (let h = 0; h < (card.hits ?? 1); h++) hits.push(Math.max(1, Math.round((card.power + seats[i].level * HIT_PER_LEVEL) * spot * combo * (0.9 + rng() * 0.2))))
    const dealt = hits.reduce((a, n) => a + n, 0)
    // Everyone rolls even once the boss is down, so the numbers stay the same on every phone.
    if (next.bossHp === 0) continue
    next.bossHp = Math.max(0, next.bossHp - dealt)
    const big = spot > 1 || combo > 1
    say(`${name(i)}: ${card.name}! ${spot > 1 ? 'Weak spot, ' : ''}${dealt} damage.`, [i], 'hit-boss', hitPops('boss', hits, big ? 'big' : spot < 1 ? 'soft' : 'dmg', spot > 1 ? 'Weak spot!' : combo > 1 ? 'Combo!' : spot < 1 ? 'Resists' : undefined))
  }
  if (next.bossHp === 0) {
    next.result = 'won'
    say(`${boss.name} is beaten!`, up, 'boss-out')
    return { state: next, steps }
  }

  for (const [i, card] of cards) {
    if (card.heal) {
      const pops: Pop[] = []
      for (const j of up) {
        const was = next.hp[j]
        next.hp[j] = Math.min(next.maxHp[j], next.hp[j] + (j === i ? card.heal : Math.round(card.heal / 2)))
        if (next.hp[j] > was) pops.push({ on: j, kind: 'heal', text: `+${next.hp[j] - was}` })
      }
      say(up.length > 1 ? `${name(i)}: ${card.name}! Everyone gets some HP back.` : `${name(i)}: ${card.name}! Some HP is back.`, up, 'heal', pops)
    }
    if (card.soften) next.softened = Math.min(Math.floor((boss.hit[0] * 2) / 3), next.softened + card.soften)
  }
  if (next.softened > state.softened) say(`${boss.name} will hit softer now.`, [], undefined, [{ on: 'boss', kind: 'status', text: 'Softer' }])

  if (!next.raged && next.bossHp * 2 <= next.bossMaxHp) {
    next.raged = true
    say(`${boss.name} is furious! Its hits get harder.`, [], undefined, [{ on: 'boss', kind: 'status', text: 'Furious!' }])
  }

  const [lo, hi] = boss.hit
  const move = boss.moves[Math.floor(rng() * boss.moves.length) % boss.moves.length]
  const hurt = up.map((i) => {
    const raw = Math.max(1, lo + Math.floor(rng() * (hi - lo + 1)) + (next.raged ? (boss.rage ?? 0) : 0) - next.softened)
    return Math.max(0, raw - (cards.get(i)?.block ?? 0))
  })
  up.forEach((i, n) => (next.hp[i] = Math.max(0, next.hp[i] - hurt[n])))
  const hit = up.filter((_, n) => hurt[n] > 0)
  const hurtPops: Pop[] = up.map((i, n) => (hurt[n] ? { on: i, kind: cards.get(i)?.block ? 'soft' : 'dmg', text: `-${hurt[n]}` } : { on: i, kind: 'block', text: 'Blocked!' }))
  say(`${boss.name} ${move}! ${hit.length ? (up.length === 1 ? `${name(hit[0])} loses ${hurt[0]} HP.` : hit.length === up.length ? 'Everyone is hit.' : `${list(hit.map(name))} ${hit.length > 1 ? 'are' : 'is'} hit.`) : 'All of it is blocked!'}`, hit, 'hit-pets', hurtPops)
  const down = up.filter((i) => next.hp[i] === 0)
  if (down.length) say(`${list(down.map(name))} ${down.length > 1 ? 'need' : 'needs'} a rest.`, down, 'rest')

  if (!seats.some((s, i) => isIn(s, next.turn) && next.hp[i] > 0) || next.turn > TEAM_MAX_TURNS) {
    next.result = 'lost'
    say(`${boss.name} is still standing. Nothing is lost, try again!`)
  }
  return { state: next, steps }
}

export interface TeamMove {
  turn: number
  seat: number
  /** Null while the others are still picking: only that it is ready. */
  card: string | null
}

/** Every turn before `upTo` (the turn being picked now), and the steps of the last one. */
export function replayTeam(fight: string, boss: Boss, seats: Seat[], moves: TeamMove[], upTo: number): { state: TeamState; last: TeamStep[] } {
  let state = startTeam(boss, seats)
  let last: TeamStep[] = []
  while (state.turn < upTo && state.result === 'on') {
    const picks = seats.map((_, i) => moves.find((m) => m.turn === state.turn && m.seat === i)?.card ?? undefined)
    const played = playTeamTurn(boss, seats, state, picks, seeded(fight, state.turn))
    state = played.state
    last = played.steps
  }
  return { state, last }
}
