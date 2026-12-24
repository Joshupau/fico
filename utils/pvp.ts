// Friend battles: your pet against a friend's pet, played with the card battle rules (utils/battle.ts).
// The friend doesn't have to be online: their pet fights with the level and the four cards on their pet
// card, and the game plays their side. Nothing here reads money; only level and card ids.

import { CARDS, FIRST_MONSTERS as MONSTERS, cardById, type Kind, type Monster } from './battle'

const KINDS: Kind[] = ['save', 'plan', 'calm']
// Tuned with a simple simulated player (scripts/test-pvp.mts): a friend at your level is a fair fight, one
// three levels above you is a hard one. Tied to the monster list, so retuning monsters retunes friends.
const HP_SCALE = 0.85
const HIT_SCALE = 0.95
const SPREAD = 2
const STARTERS = CARDS.filter((c) => c.start).map((c) => c.id)

/** Monster HP and hits at a level, read off the monster list (a straight line between them). */
function curve(level: number): { hp: number; lo: number; hi: number } {
  const ms = [...MONSTERS].sort((a, b) => a.level - b.level)
  const at = (m: (typeof ms)[number]) => ({ hp: m.hp, lo: m.hit[0], hi: m.hit[1] })
  if (level <= ms[0].level) return at(ms[0])
  const last = ms[ms.length - 1]
  if (level >= last.level) {
    const extra = level - last.level
    return { hp: last.hp + extra * 12, lo: last.hit[0] + extra, hi: last.hit[1] + extra }
  }
  const i = ms.findIndex((m) => m.level >= level)
  const [p, q] = [ms[i - 1], ms[i]]
  const t = (level - p.level) / (q.level - p.level)
  const mix = (x: number, y: number) => x + (y - x) * t
  return { hp: mix(p.hp, q.hp), lo: mix(p.hit[0], q.hit[0]), hi: mix(p.hit[1], q.hit[1]) }
}

/** The mean hit of the attack cards in a hand. */
const handPower = (hand: string[]) => {
  const attacks = hand.map((id) => cardById(id)!).filter((c) => c.power)
  return attacks.length ? attacks.reduce((sum, c) => sum + c.power! * (c.hits ?? 1), 0) / attacks.length : 0
}

export interface RivalCard {
  /** Friendship id, so each friend is a different foe. */
  id: string
  petName: string
  level: number
  hand: string[]
}

/** A friend's saved hand, or the starters when they haven't picked one. */
export const rivalHand = (hand: string[]) => {
  const known = [...new Set(hand)].filter((id) => !!cardById(id)).slice(0, 4)
  return known.length ? known : STARTERS
}

/**
 * The friend's pet as a foe. Its HP is a pet's HP for its level, its hits grow with its level and its
 * cards, it resists the kind of card it holds most and is weak to the kind it holds least.
 */
export function rivalFoe(r: RivalCard): Monster {
  const hand = rivalHand(r.hand)
  const count = (k: Kind) => hand.filter((id) => cardById(id)!.kind === k).length
  // Ties go a different way for each friend, so not every starter pet has the same weak spot.
  const turn = [...r.id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 3
  const order = [...KINDS.slice(turn), ...KINDS.slice(0, turn)]
  const tough = [...order].sort((a, b) => count(b) - count(a))[0]
  const weak = [...order].filter((k) => k !== tough).sort((a, b) => count(a) - count(b))[0]
  // As strong as the monsters met at that level (a bit tougher), plus a little for strong cards.
  const base = curve(r.level)
  const bonus = Math.max(0, Math.min(3, Math.round((handPower(hand) - handPower(STARTERS)) / 4)))
  const lo = Math.max(2, Math.round(base.lo * HIT_SCALE) + bonus)
  const hi = Math.max(lo + 2, Math.round(base.hi * HIT_SCALE) + bonus + SPREAD)
  const name = r.petName.trim() || 'Fico'
  return {
    id: `rival:${r.id}`,
    name,
    about: `Level ${r.level} with ${hand.map((id) => cardById(id)!.name).join(', ')}.`,
    hp: Math.round(base.hp * HP_SCALE),
    hit: [lo, hi],
    weak,
    tough,
    moves: hand
      .filter((id) => cardById(id)!.power || cardById(id)!.block)
      .map((id) => `plays ${cardById(id)!.name}`)
      .concat('flaps its wings'),
    level: r.level,
  }
}
