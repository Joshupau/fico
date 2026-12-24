// Live friend battles: two pets, both played by people, one card each per turn. Pure rules, no I/O.
// Both apps replay the same list of moves with the same seed, so they always agree on what happened
// without a server working it out (scripts/test-live-pvp.mts checks that).
//
// Strength comes from the card battle rules in utils/battle.ts: a pet's HP is petMaxHp(level) and a
// hit is the card's power plus level × 0.4, so a higher level is a stronger pet. Nothing reads money.
// Cards have no weak spots against a pet, but the three kinds go round in a circle (Save beats Calm,
// Calm beats Plan, Plan beats Save): guessing your friend's card hits harder.

import { FLAP, HIT_PER_LEVEL, KIND_NAME, STARTER_HAND, cardById, hitPops, petMaxHp, type Card, type Kind, type Pop } from './battle'

export const BEATS: Record<Kind, Kind> = { save: 'calm', calm: 'plan', plan: 'save' }
const AHEAD = 1.3
/** After this many turns the pet with more HP left (as a share) wins. */
export const MAX_TURNS = 30
/** Seconds to pick a card; after twice this, the other player may claim the win. */
export const TURN_SECONDS = 25

export interface Side {
  username: string
  name: string
  look: 'egg' | 'chick' | 'young' | 'peacock'
  wearing: string[]
  level: number
  hand: string[]
}

export interface LiveState {
  turn: number
  hp: [number, number]
  maxHp: [number, number]
  uses: [Record<string, number>, Record<string, number>]
  /** Taken off each side's hits (from the other side's soften cards). */
  weakened: [number, number]
  result: 'on' | 'won-0' | 'won-1' | 'draw'
}

export interface LiveStep {
  text: string
  hp: [number, number]
  /** Who it happens to: side 0 or 1. */
  who?: 0 | 1
  act?: 'hit' | 'heal' | 'block' | 'out'
  /** What pops up over each pet (side 0 or 1). */
  pops?: Pop[]
}

/** A hand that only holds cards that exist; the starters when it's empty. */
export const handOf = (side: Pick<Side, 'hand'>) => {
  const known = [...new Set(side.hand)].filter((id) => !!cardById(id)).slice(0, 4)
  return known.length ? known : STARTER_HAND
}

export function startLive(a: Side, b: Side): LiveState {
  const maxHp: [number, number] = [petMaxHp(a.level, false), petMaxHp(b.level, false)]
  return {
    turn: 1,
    hp: [...maxHp],
    maxHp,
    uses: [Object.fromEntries(handOf(a).map((id) => [id, cardById(id)!.uses])), Object.fromEntries(handOf(b).map((id) => [id, cardById(id)!.uses]))],
    weakened: [0, 0],
    result: 'on',
  }
}

/** Same numbers on every device for the same battle and turn. */
export function seeded(matchId: string, turn: number): () => number {
  let h = 2166136261
  for (const ch of `${matchId}:${turn}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  let s = h >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A card a side may play now: in its hand with plays left, else the Little Flap. */
export function usable(state: LiveState, who: 0 | 1, id: string): Card {
  const c = cardById(id)
  return c && (state.uses[who][id] ?? 0) > 0 ? c : FLAP
}

/** Both cards of one turn at once. */
export function playLiveTurn(state: LiveState, sides: [Side, Side], picks: [string, string], rng: () => number): { state: LiveState; steps: LiveStep[] } {
  if (state.result !== 'on') return { state, steps: [] }
  const cards: [Card, Card] = [usable(state, 0, picks[0]), usable(state, 1, picks[1])]
  const next: LiveState = {
    ...state,
    turn: state.turn + 1,
    hp: [...state.hp],
    uses: [{ ...state.uses[0] }, { ...state.uses[1] }],
    weakened: [...state.weakened],
  }
  const steps: LiveStep[] = []
  const name = (i: 0 | 1) => sides[i].name.trim() || 'Fico'
  const say = (text: string, who?: 0 | 1, act?: LiveStep['act'], pops?: Pop[]) => steps.push({ text, hp: [...next.hp], who, act, ...(pops ? { pops } : {}) })
  for (const i of [0, 1] as const) if (cards[i] !== FLAP) next.uses[i][cards[i].id] -= 1

  say(`${name(0)} plays ${cards[0].name}, ${name(1)} plays ${cards[1].name}!`)
  // Hits land together, so a pet knocked out this turn still gets its own hit in.
  const dealt: [number, number] = [0, 0]
  const hits: [number[], number[]] = [[], []]
  const aheadOf: [boolean, boolean] = [false, false]
  for (const i of [0, 1] as const) {
    const me = cards[i]
    const them = cards[1 - i]
    if (!me.power) continue
    const ahead = me !== FLAP && them !== FLAP && BEATS[me.kind] === them.kind ? AHEAD : 1
    let total = 0
    for (let h = 0; h < (me.hits ?? 1); h++) {
      const n = Math.max(1, Math.round((me.power + sides[i].level * HIT_PER_LEVEL) * ahead * (0.9 + rng() * 0.2)) - next.weakened[i])
      total += n
      hits[i].push(n)
    }
    dealt[i] = Math.max(0, total - (them.block ?? 0))
    aheadOf[i] = ahead > 1
    if (ahead > 1) say(`${KIND_NAME[me.kind]} beats ${KIND_NAME[them.kind]}!`, i)
  }
  for (const i of [0, 1] as const) {
    const foe = (1 - i) as 0 | 1
    if (!cards[i].power) continue
    next.hp[foe] = Math.max(0, next.hp[foe] - dealt[i])
    const block = cards[foe].block ?? 0
    // One pop per hit while nothing is blocked; a blocked hit shows what got through.
    const pops: Pop[] = !dealt[i]
      ? [{ on: foe, kind: 'block', text: 'Blocked!' }]
      : block
        ? [{ on: foe, kind: aheadOf[i] ? 'big' : 'soft', text: `-${dealt[i]}`, tag: aheadOf[i] ? `${KIND_NAME[cards[i].kind]} wins!` : `Blocked ${block}` }]
        : hitPops(foe, hits[i], aheadOf[i] ? 'big' : 'dmg', aheadOf[i] ? `${KIND_NAME[cards[i].kind]} wins!` : undefined)
    say(dealt[i] ? `${name(foe)} loses ${dealt[i]} HP.` : `${name(foe)} blocks all of it!`, foe, dealt[i] ? 'hit' : 'block', pops)
  }
  for (const i of [0, 1] as const) {
    const c = cards[i]
    if (c.heal && next.hp[i] > 0) {
      const got = Math.min(c.heal, next.maxHp[i] - next.hp[i])
      next.hp[i] += got
      say(got ? `${name(i)} gets ${got} HP back.` : `${name(i)}\u2019s HP is already full.`, i, 'heal', [{ on: i, kind: got ? 'heal' : 'status', text: got ? `+${got}` : 'Full HP' }])
    }
    if (c.soften) {
      const foe = (1 - i) as 0 | 1
      next.weakened[foe] = Math.min(4, next.weakened[foe] + c.soften)
      say(`${name(foe)} will hit softer now.`, foe, undefined, [{ on: foe, kind: 'status', text: 'Softer' }])
    }
  }

  const out = [next.hp[0] === 0, next.hp[1] === 0]
  if (out[0] && out[1]) {
    // Both knocked out at once: the pet that had more HP left (as a share) before the turn holds on.
    const before = [state.hp[0] / state.maxHp[0], state.hp[1] / state.maxHp[1]]
    if (before[0] === before[1]) next.result = 'draw'
    else {
      const w = before[0] > before[1] ? 0 : 1
      next.hp[w] = 1
      next.result = w === 0 ? 'won-0' : 'won-1'
      say(`${name(w)} just holds on with 1 HP!`, w)
    }
  }
  else if (out[1]) next.result = 'won-0'
  else if (out[0]) next.result = 'won-1'
  else if (next.turn > MAX_TURNS) {
    const share = [next.hp[0] / next.maxHp[0], next.hp[1] / next.maxHp[1]]
    next.result = share[0] === share[1] ? 'draw' : share[0] > share[1] ? 'won-0' : 'won-1'
  }
  if (next.result === 'draw') say('Both pets are tired out. It\u2019s a draw!')
  else if (next.result !== 'on') {
    const w = next.result === 'won-0' ? 0 : 1
    say(`${name(w)} wins the battle!`, (1 - w) as 0 | 1, 'out')
  }
  return { state: next, steps }
}

export interface LiveMove {
  player: 0 | 1
  turn: number
  card: string
}

/** The whole battle so far from its moves: every turn that has both cards. */
export function replay(matchId: string, sides: [Side, Side], moves: LiveMove[]): { state: LiveState; last: LiveStep[] } {
  let state = startLive(sides[0], sides[1])
  let last: LiveStep[] = []
  for (;;) {
    const a = moves.find((m) => m.player === 0 && m.turn === state.turn)
    const b = moves.find((m) => m.player === 1 && m.turn === state.turn)
    if (!a || !b || state.result !== 'on') break
    const played = playLiveTurn(state, sides, [a.card, b.card], seeded(matchId, state.turn))
    state = played.state
    last = played.steps
  }
  return { state, last }
}
