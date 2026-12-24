// Card battles: the pet and four cards against a monster, turn by turn. Pure rules, no I/O, so
// scripts/test-battle.mts can play thousands of them. All names and monsters are Fico's own.
//
// The monsters are money habits (an impulse buy, a small fee), never the user's bills, debts or
// spending: nothing here reads an amount. Cards come from levels, logging habits and the monsters
// beaten, never from a money milestone, so having more money never makes a pet stronger. Every level
// adds HP and harder hits. Losing costs nothing.

import { ACHIEVEMENTS, type AchievementId } from './pet'

/** Every card and every monster's weak spot is one of these. */
export type Kind = 'save' | 'plan' | 'calm'
export const KIND_NAME: Record<Kind, string> = { save: 'Save', plan: 'Plan', calm: 'Calm' }

export interface Card {
  id: string
  name: string
  kind: Kind
  /** How many times it can be played in one battle. */
  uses: number
  /** Damage of one hit. */
  power?: number
  hits?: number
  /** Taken off the monster's next hit. */
  block?: number
  heal?: number
  /** Makes the monster hit softer for the rest of the battle, by this much. */
  soften?: number
  start?: boolean
  level?: number
  ach?: AchievementId
  monster?: string
}

export interface Monster {
  id: string
  name: string
  /** What habit it stands for, in one line. */
  about: string
  hp: number
  /** Lowest and highest hit. */
  hit: [number, number]
  weak: Kind
  tough: Kind
  /** What it does, one of these each turn. */
  moves: string[]
  /** The level it is meant for, shown as a hint only. */
  level: number
  /** Bosses only: added to each hit once it is down to half its HP. */
  rage?: number
  /** Drawn as this monster (the monster of the day wears another one's look). */
  sprite?: string
}

/** A day's twist on the usual rules (utils/daily-foe.ts). Each one is a multiplier, 1 when left out. */
export interface BattleRules {
  /** Every heal. */
  heal?: number
  /** Every block. */
  block?: number
  /** The foe's hits. */
  foeHit?: number
  /** The pet's hits. */
  deal?: number
  /** Cards of this kind hit 1.5 times harder. */
  boost?: Kind
  /** The foe runs off after this many turns. */
  turns?: number
  /** The foe's next move is kept hidden, so there is nothing to brace for. */
  hidden?: boolean
}

/** In the order they are met. Each one opens when the one before is beaten. */
export const MONSTERS: Monster[] = [
  { id: 'imp', name: 'Impulse Imp', about: 'Wants it now. Forgets it by Friday.', hp: 30, hit: [5, 8], weak: 'calm', tough: 'plan', moves: ['waves something shiny', 'yells "Add to cart!"'], level: 1 },
  { id: 'flea', name: 'Fee Flea', about: 'Tiny bites, again and again.', hp: 50, hit: [9, 13], weak: 'save', tough: 'calm', moves: ['nibbles a small fee', 'hops on your transfer'], level: 2 },
  { id: 'crab', name: 'Cart Crab', about: 'Carries a full cart and never checks out.', hp: 66, hit: [9, 14], weak: 'plan', tough: 'save', moves: ['adds one more thing', 'snaps up a flash sale'], level: 3 },
  { id: 'snail', name: 'Subsnail', about: 'A forgotten subscription, slow and sticky.', hp: 84, hit: [10, 14], weak: 'plan', tough: 'calm', moves: ['renews by itself', 'leaves a sticky trail'], level: 4 },
  { id: 'moth', name: 'Midnight Moth', about: 'Shops when everyone is asleep.', hp: 103, hit: [11, 16], weak: 'calm', tough: 'save', moves: ['flutters at the screen light', 'orders at 2 AM'], level: 5 },
  { id: 'toad', name: 'Hype Toad', about: 'Everyone has one. Why don\u2019t you?', hp: 130, hit: [12, 17], weak: 'calm', tough: 'plan', moves: ['croaks about a trend', 'puffs up with hype'], level: 6 },
  { id: 'fog', name: 'Forgetful Fog', about: 'Where did the money go? It won\u2019t say.', hp: 118, hit: [13, 18], weak: 'plan', tough: 'calm', moves: ['blurs your memory', 'hides a receipt'], level: 8 },
  { id: 'dragon', name: 'Splurge Dragon', about: 'One big night, a whole month of pay.', hp: 163, hit: [17, 22], weak: 'save', tough: 'plan', moves: ['breathes a hot deal', 'roars "Treat yourself!"'], level: 10 },
  // The far side of the four lands, once the dragon is beaten: one more round through each land.
  { id: 'latte', name: 'Latte Lark', about: 'A small treat every day. It adds up to a big one.', hp: 166, hit: [17, 22], weak: 'plan', tough: 'save', moves: ['sings "Just one coffee"', 'adds an extra shot'], level: 10 },
  { id: 'pigeon', name: 'Promo Pigeon', about: 'Coos about a sale you didn\u2019t need.', hp: 172, hit: [17, 22], weak: 'plan', tough: 'calm', moves: ['drops a promo code', 'coos "Last day!"'], level: 10 },
  { id: 'owl', name: 'Upsell Owl', about: 'Only a little more for the bigger one?', hp: 182, hit: [18, 23], weak: 'plan', tough: 'save', moves: ['hoots "Make it large?"', 'offers the deluxe one'], level: 11 },
  { id: 'beetle', name: 'Tab Beetle', about: 'Runs up a small tab everywhere it goes.', hp: 190, hit: [18, 23], weak: 'plan', tough: 'calm', moves: ['opens one more tab', 'says "Pay me later"'], level: 11 },
  { id: 'eel', name: 'Swipe Eel', about: 'One swipe, then another, then another.', hp: 196, hit: [18, 23], weak: 'plan', tough: 'save', moves: ['swipes in a flash', 'taps to pay again'], level: 11 },
  { id: 'crane', name: 'Cashback Crane', about: 'Spends more to earn a little back.', hp: 202, hit: [19, 24], weak: 'plan', tough: 'save', moves: ['counts its points', 'says "It pays for itself!"'], level: 12 },
  { id: 'goat', name: 'Keep-Up Goat', about: 'Climbs wherever the neighbors climb.', hp: 208, hit: [19, 24], weak: 'plan', tough: 'calm', moves: ['peeks over the fence', 'bleats "They got one!"'], level: 12 },
  { id: 'wyvern', name: 'Payday Wyvern', about: 'Spends the whole pay the day it lands.', hp: 216, hit: [19, 24], weak: 'plan', tough: 'save', moves: ['swoops on payday', 'burns the whole envelope'], level: 12 },
]
/** The first eight. Modes that read the list by place (tower floors, daily looks, friend battles) keep these. */
export const FIRST_MONSTERS = MONSTERS.slice(0, 8)
export const monsterById = (id: string) => MONSTERS.find((m) => m.id === id)

export const CARDS: Card[] = [
  { id: 'peck', name: 'Quick Peck', kind: 'calm', power: 6, uses: 20, start: true },
  { id: 'coin', name: 'Coin Flick', kind: 'save', power: 7, uses: 12, start: true },
  { id: 'umbrella', name: 'Rainy-day Cover', kind: 'plan', power: 3, block: 7, uses: 8, start: true },
  { id: 'merienda', name: 'Merienda', kind: 'calm', heal: 14, uses: 3, start: true },
  { id: 'list', name: 'Shopping List', kind: 'plan', power: 8, uses: 10, level: 2 },
  { id: 'piggy', name: 'Piggy Slam', kind: 'save', power: 11, uses: 6, level: 4 },
  { id: 'gust', name: 'Feather Gust', kind: 'calm', power: 10, uses: 7, level: 5 },
  { id: 'fanflash', name: 'Fan Flash', kind: 'calm', power: 5, soften: 2, uses: 4, level: 7 },
  { id: 'fullfan', name: 'Full Fan', kind: 'calm', power: 17, uses: 4, level: 9 },
  { id: 'wall', name: 'Envelope Wall', kind: 'plan', power: 4, block: 12, uses: 5, ach: 'budget' },
  { id: 'bell', name: 'Reminder Bell', kind: 'plan', power: 6, soften: 1, uses: 5, ach: 'bill' },
  { id: 'spark', name: 'Streak Spark', kind: 'save', power: 10, uses: 6, ach: 's3' },
  { id: 'flame', name: 'Streak Flame', kind: 'plan', power: 14, uses: 5, ach: 's7' },
  { id: 'payday', name: 'Payday', kind: 'save', heal: 24, uses: 2, level: 3 },
  { id: 'pockets', name: 'Three Pockets', kind: 'save', power: 4, hits: 3, uses: 6, level: 6 },
  { id: 'net', name: 'Safety Net', kind: 'plan', power: 6, block: 20, uses: 3, level: 8 },
  { id: 'breaker', name: 'Debt Breaker', kind: 'plan', power: 20, uses: 3, level: 11 },
  { id: 'rising', name: 'Rising Line', kind: 'save', power: 16, uses: 4, level: 10 },
  { id: 'm-imp', name: 'Imp Dash', kind: 'calm', power: 9, uses: 8, monster: 'imp' },
  { id: 'm-flea', name: 'Flea Nips', kind: 'save', power: 3, hits: 4, uses: 6, monster: 'flea' },
  { id: 'm-crab', name: 'Crab Shell', kind: 'plan', power: 6, block: 9, uses: 6, monster: 'crab' },
  { id: 'm-snail', name: 'Snail Trail', kind: 'plan', power: 9, soften: 1, uses: 5, monster: 'snail' },
  { id: 'm-moth', name: 'Moth Dust', kind: 'calm', power: 13, uses: 5, monster: 'moth' },
  { id: 'm-toad', name: 'Toad Boom', kind: 'save', power: 15, uses: 5, monster: 'toad' },
  { id: 'm-fog', name: 'Fog Veil', kind: 'calm', power: 8, block: 14, uses: 4, monster: 'fog' },
  { id: 'm-dragon', name: 'Dragon Deal', kind: 'plan', power: 22, uses: 3, monster: 'dragon' },
  // From the far side: other ways to play, never a bigger hit than the dragon's card and never a heal, so
  // they widen the deck without making a high-level pet much stronger.
  { id: 'm-latte', name: 'Home Brew', kind: 'calm', power: 10, soften: 1, uses: 5, monster: 'latte' },
  { id: 'm-pigeon', name: 'Unsubscribe', kind: 'calm', power: 7, soften: 2, uses: 4, monster: 'pigeon' },
  { id: 'm-owl', name: 'Small Size', kind: 'save', power: 12, uses: 5, monster: 'owl' },
  { id: 'm-beetle', name: 'Close the Tab', kind: 'plan', power: 4, hits: 3, uses: 5, monster: 'beetle' },
  { id: 'm-eel', name: 'Sleep on It', kind: 'calm', power: 6, block: 13, uses: 4, monster: 'eel' },
  { id: 'm-crane', name: 'Points Kept', kind: 'save', power: 7, block: 8, uses: 5, monster: 'crane' },
  { id: 'm-goat', name: 'Own Hill', kind: 'calm', power: 15, uses: 4, monster: 'goat' },
  { id: 'm-wyvern', name: 'Pay Yourself First', kind: 'save', power: 18, uses: 3, monster: 'wyvern' },
]
export const cardById = (id: string) => CARDS.find((c) => c.id === id)

export const HAND_SIZE = 4
export const STARTER_HAND = CARDS.filter((c) => c.start).map((c) => c.id)

export interface Player {
  level: number
  earned: Set<string>
  beaten: string[]
}
export const ownsCard = (c: Card, p: Player) =>
  !!(c.start || (c.level && p.level >= c.level) || (c.ach && p.earned.has(c.ach)) || (c.monster && p.beaten.includes(c.monster)))

export function cardLock(c: Card): string {
  if (c.level) return `Level ${c.level}`
  if (c.ach) return ACHIEVEMENTS.find((a) => a.id === c.ach)!.name
  return `Beat ${monsterById(c.monster!)!.name}`
}

/** What a card does, in a few words: "6 damage", "Blocks 7 · 3 damage". */
export function cardText(c: Card): string {
  if (c.id === 'brace') return `Stops ${Math.round((1 - 0.25) * 100)}% of the next hit`
  const out: string[] = []
  if (c.block) out.push(`Blocks ${c.block}`)
  if (c.power) out.push(`${c.hits ? `${c.hits} × ` : ''}${c.power} damage`)
  if (c.heal) out.push(`Heals ${c.heal}`)
  if (c.soften) out.push(`Foe hits ${c.soften} softer`)
  return out.join(' · ')
}

/** Saved hand, minus cards no longer known or owned. The first owned cards when nothing is left. */
export function validHand(saved: string[], p: Player): string[] {
  const has = (id: string) => {
    const c = cardById(id)
    return !!c && ownsCard(c, p)
  }
  const hand = [...new Set(saved)].filter(has).slice(0, HAND_SIZE)
  return hand.length ? hand : CARDS.filter((c) => ownsCard(c, p)).slice(0, HAND_SIZE).map((c) => c.id)
}

/** Puts a card in a slot. An empty slot past the end means the next free one, so there are never gaps. */
export const putInSlot = (hand: string[], slot: number, id: string): string[] =>
  hand.includes(id) ? hand : slot < hand.length ? hand.map((c, i) => (i === slot ? id : c)) : [...hand, id].slice(0, HAND_SIZE)

/**
 * A strong hand against this foe from the cards owned: the best heal and the three hardest hits, counting
 * its weak spot. Cards already in the hand keep their slot, so only what changes moves.
 */
export function bestHand(p: Player, foe: Pick<Monster, 'weak' | 'tough'>, current: string[] = []): string[] {
  const owned = CARDS.filter((c) => ownsCard(c, p))
  const heal = owned.filter((c) => c.heal).sort((a, b) => b.heal! * b.uses - a.heal! * a.uses)[0]
  const worth = (c: Card) => ((c.power ?? 0) + p.level * HIT_PER_LEVEL) * (c.hits ?? 1) * (c.kind === foe.weak ? STRONG : c.kind === foe.tough ? WEAK : 1) + (c.block ?? 0) * 0.5
  const attacks = owned.filter((c) => c.power).sort((a, b) => worth(b) - worth(a))
  const best = [...(heal ? [heal] : []), ...attacks].slice(0, HAND_SIZE).map((c) => c.id)
  const fresh = best.filter((id) => !current.includes(id))
  return Array.from({ length: best.length }, (_, i) => (best.includes(current[i]) ? current[i] : fresh.shift()!))
}

/** Beaten monsters can be fought again; the first unbeaten one is next; the rest wait. */
export const monsterState = (id: string, beaten: string[]): 'beaten' | 'next' | 'ahead' =>
  beaten.includes(id) ? 'beaten' : MONSTERS.find((m) => !beaten.includes(m.id))?.id === id ? 'next' : 'ahead'

/** Logging today makes the pet stronger for the day. */
export const FED_BONUS = 8
/** Added to each hit for every level. */
export const HIT_PER_LEVEL = 0.8
export const petMaxHp = (level: number, loggedToday: boolean) => 32 + level * 7 + (loggedToday ? FED_BONUS : 0)

export interface Battle {
  monster: string
  level: number
  hp: number
  maxHp: number
  foeHp: number
  foeMaxHp: number
  /** Plays left per card in the hand. */
  uses: Record<string, number>
  softened: number
  /** A boss below half HP hits harder from then on. */
  raged?: boolean
  result: 'on' | 'won' | 'lost'
  /**
   * What the foe will do this turn and the next, shown before a card is picked. Only in battles started
   * with `telegraph`; friend battles and raid rounds play without it.
   */
  intents?: Intent[]
  /** Taken off the foe's first hit (talent perk), then 0. */
  guard?: number
  /** The monster of the day's twist. */
  rules?: BattleRules
  /** Turns left before the foe runs off, with a `turns` rule. */
  turnsLeft?: number
  /** Lost because the foe ran off. */
  fled?: boolean
}

/**
 * The foe's plan for a turn. A big hit lands hard unless it is blocked; while it guards it takes half
 * damage and hits softly, a good moment to heal or set up. Reading these is what wins harder fights.
 */
export type Intent = 'hit' | 'heavy' | 'guard'
export const INTENT_TEXT: Record<Intent, string> = { hit: 'Attack', heavy: 'Big hit! Block it', guard: 'Guarding' }
export const HEAVY = 1.6
export const GUARDED = 0.6

/** Never two big hits in a row, so there is always a turn to answer one. */
export function rollIntent(prev: Intent | undefined, rng: () => number): Intent {
  if (prev === 'heavy') return rng() < 0.7 ? 'hit' : 'guard'
  const r = rng()
  return r < 0.22 ? 'heavy' : r < 0.37 ? 'guard' : 'hit'
}

export interface BattleOptions {
  /** Show the foe's intents (solo battles). */
  telegraph?: boolean
  /** More HP on a logged day (talent perk). */
  fedHp?: number
  /** Taken off the foe's first hit (talent perk). */
  guard?: number
  rules?: BattleRules
  rng?: () => number
}

export function startBattle(monster: Monster, hand: string[], level: number, loggedToday: boolean, opts: BattleOptions = {}): Battle {
  const maxHp = petMaxHp(level, loggedToday) + (loggedToday ? opts.fedHp ?? 0 : 0)
  const rng = opts.rng ?? Math.random
  // The first turn is never a big hit, so the fight can be read before it bites.
  const first: Intent | null = opts.telegraph ? (rng() < 0.75 ? 'hit' : 'guard') : null
  return {
    ...(first ? { intents: [first, rollIntent(first, rng)] } : {}),
    ...(opts.guard ? { guard: opts.guard } : {}),
    ...(opts.rules ? { rules: opts.rules } : {}),
    ...(opts.rules?.turns ? { turnsLeft: opts.rules.turns } : {}),
    monster: monster.id,
    level,
    hp: maxHp,
    maxHp,
    foeHp: monster.hp,
    foeMaxHp: monster.hp,
    uses: Object.fromEntries(hand.map((id) => [id, cardById(id)!.uses])),
    softened: 0,
    result: 'on',
  }
}

/**
 * A number or word that pops up over a fighter as a step plays: damage, a heal, a block or a status. Only
 * for show; the rules never read it. `big` is a hit that lands extra hard (a weak spot, a combo, a big hit,
 * one kind beating another) and gets the crit look; `soft` is one that lands weak (it resists, it guards).
 */
export interface Pop {
  /** Who it shows over: 'foe' or 'pet' in a solo battle, a side (0, 1) in live PvP, 'boss' or a seat in a raid. */
  on: 'foe' | 'pet' | 'boss' | number
  kind: 'dmg' | 'big' | 'soft' | 'heal' | 'block' | 'status'
  text: string
  /** A short reason shown with it, such as "Weak spot!". */
  tag?: string
  /** Its place in a run of hits (a multi-hit card), so they come one after another. */
  at?: number
}
/** One hit's pops, one per hit of a multi-hit card, with the tag on the first. */
export function hitPops(on: Pop['on'], hits: number[], kind: Pop['kind'], tag?: string): Pop[] {
  return hits.map((n, i) => ({ on, kind, text: `-${n}`, at: i, ...(i === 0 && tag ? { tag } : {}) }))
}

/** One thing that happens, with the HP to show after it. */
export interface Step {
  text: string
  hp: number
  foeHp: number
  act?: 'hit-foe' | 'hit-pet' | 'heal' | 'block' | 'foe-out' | 'pet-rests'
  pops?: Pop[]
}

const STRONG = 1.5
const WEAK = 0.6

/** Out of plays on every card: the pet can always do this. */
export const FLAP: Card = { id: 'flap', name: 'Little Flap', kind: 'calm', power: 3, uses: Infinity }
export const outOfCards = (b: Battle) => Object.values(b.uses).every((n) => n <= 0)
/** In battles that show the foe's moves, the pet can always brace: no damage dealt, most of the hit stopped. */
export const BRACE: Card = { id: 'brace', name: 'Brace', kind: 'plan', uses: Infinity }
/** The part of a hit that still lands through Brace. */
export const BRACED = 0.25

/** Plays a card and lets the monster answer. `rng` returns 0 to 1. A friend's pet (utils/pvp.ts) is passed as `foe`. */
export function playTurn(b: Battle, cardId: string, name: string, rng: () => number, foe: Monster | undefined = monsterById(b.monster)): { battle: Battle; steps: Step[] } {
  const free = cardId === FLAP.id ? FLAP : cardId === BRACE.id && b.intents && !b.rules?.hidden ? BRACE : null
  const card = free ?? cardById(cardId)
  if (!card || !foe || b.result !== 'on' || (!free && !(b.uses[cardId] > 0))) return { battle: b, steps: [] }
  const steps: Step[] = []
  const next: Battle = { ...b, uses: free ? b.uses : { ...b.uses, [cardId]: b.uses[cardId] - 1 } }
  const say = (text: string, act?: Step['act'], pops?: Pop[]) => steps.push({ text, hp: next.hp, foeHp: next.foeHp, act, ...(pops ? { pops } : {}) })

  const intent = b.intents?.[0]
  const rules = b.rules ?? {}
  if (card.power) {
    const factor = (card.kind === foe.weak ? STRONG : card.kind === foe.tough ? WEAK : 1) * (rules.deal ?? 1) * (rules.boost === card.kind ? STRONG : 1)
    const braced = intent === 'guard' ? GUARDED : 1
    const hits: number[] = []
    for (let i = 0; i < (card.hits ?? 1); i++) hits.push(Math.max(1, Math.round((card.power + b.level * HIT_PER_LEVEL) * factor * braced * (0.9 + rng() * 0.2))))
    const dealt = hits.reduce((a, n) => a + n, 0)
    say(`${name} plays ${card.name}!`)
    next.foeHp = Math.max(0, next.foeHp - dealt)
    const weak = card.kind === foe.weak
    const pops =
      braced < 1 ? hitPops('foe', hits, 'soft', 'Guarded') :
      factor > 1 ? hitPops('foe', hits, 'big', weak ? 'Weak spot!' : 'Boosted!') :
      factor < 1 ? hitPops('foe', hits, 'soft', 'Resists') :
      hitPops('foe', hits, 'dmg')
    say(`${braced < 1 ? 'It\u2019s guarding! ' : factor > 1 ? 'That\u2019s its weak spot! ' : factor < 1 ? 'It hardly notices. ' : ''}${foe.name} loses ${dealt} HP.`, 'hit-foe', pops)
  } else say(`${name} plays ${card.name}!`)

  if (next.foeHp === 0) {
    next.result = 'won'
    say(`${foe.name} runs away!`, 'foe-out')
    return { battle: next, steps }
  }
  if (card.heal) {
    const got = Math.min(Math.round(card.heal * (rules.heal ?? 1)), next.maxHp - next.hp)
    next.hp += got
    say(got ? `${name} gets ${got} HP back.` : `${name}\u2019s HP is already full.`, 'heal', [{ on: 'pet', kind: got ? 'heal' : 'status', text: got ? `+${got}` : 'Full HP' }])
  }
  if (card.soften) {
    // Never below a third of its hit, so the battle still means something.
    next.softened = Math.min(Math.floor((foe.hit[0] * 2) / 3), next.softened + card.soften)
    say(`${foe.name} will hit softer now.`, undefined, [{ on: 'foe', kind: 'status', text: 'Softer' }])
  }
  if (card.block) say(`${name} is covered for the next hit.`, 'block', [{ on: 'pet', kind: 'block', text: `Shield ${Math.round(card.block * (rules.block ?? 1))}` }])
  if (card === BRACE) say(`${name} braces for it.`, 'block', [{ on: 'pet', kind: 'block', text: 'Brace' }])

  if (foe.rage && !next.raged && next.foeHp * 2 <= next.foeMaxHp) {
    next.raged = true
    say(`${foe.name} is furious! Its hits get harder.`, undefined, [{ on: 'foe', kind: 'status', text: 'Furious!' }])
  }
  const [lo, hi] = foe.hit
  const base = Math.max(1, lo + Math.floor(rng() * (hi - lo + 1)) + (next.raged ? foe.rage ?? 0 : 0) - next.softened)
  const plain = Math.round(base * (rules.foeHit ?? 1))
  const raw = intent === 'heavy' ? Math.round(plain * HEAVY) : intent === 'guard' ? Math.max(1, Math.round(plain * GUARDED)) : plain
  const guard = next.guard ?? 0
  const hurt = Math.max(0, (card === BRACE ? Math.floor(raw * BRACED) : raw) - Math.round((card.block ?? 0) * (rules.block ?? 1)) - guard)
  if (guard) next.guard = 0
  const move = foe.moves[Math.floor(rng() * foe.moves.length) % foe.moves.length]
  say(intent === 'heavy' ? `${foe.name} winds up a big hit!` : intent === 'guard' ? `${foe.name} braces and swipes.` : `${foe.name} ${move}!`)
  next.hp = Math.max(0, next.hp - hurt)
  const stopped = raw - hurt
  const tag = intent === 'heavy' && card !== BRACE ? 'Big hit!' : stopped > 0 ? `Blocked ${stopped}` : intent === 'guard' ? 'Weak swipe' : undefined
  const hurtPop: Pop = hurt
    ? { on: 'pet', kind: intent === 'heavy' && card !== BRACE ? 'big' : intent === 'guard' || stopped > 0 ? 'soft' : 'dmg', text: `-${hurt}`, ...(tag ? { tag } : {}) }
    : { on: 'pet', kind: 'block', text: 'Blocked!' }
  say(hurt ? `${name} loses ${hurt} HP.` : `${name} blocks all of it!`, hurt ? 'hit-pet' : 'block', [hurtPop])
  if (next.hp === 0) {
    next.result = 'lost'
    say(`${name} is tired and needs a rest. Nothing is lost.`, 'pet-rests')
  } else if (next.turnsLeft !== undefined) {
    next.turnsLeft--
    if (next.turnsLeft <= 0) {
      next.result = 'lost'
      next.fled = true
      say(`${foe.name} gets bored and runs off! Nothing is lost.`, 'pet-rests')
    }
  }
  if (b.intents) next.intents = [b.intents[1], rollIntent(b.intents[1], rng)]
  return { battle: next, steps }
}

/** What to add to the pet's `earned` map after a win. Empty when it was already counted. */
export function winRewards(monster: string, earned: Record<string, string>, today: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!(`beat:${monster}` in earned)) out[`beat:${monster}`] = today
  if (!(`win:${today}` in earned)) out[`win:${today}`] = today
  return out
}
