'use client'

// One battle on screen: the field from Home, a monster across from the pet, a text box that tells what
// happens, and four cards. The rules are in utils/battle.ts; this plays back the steps of each turn.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookCard, MoveButton } from '@/components/pet/battle-card'
import { BattleScreen } from '@/components/pet/battle-screen'
import { FieldArt } from '@/components/pet/home-field'
import { HitPops, hasBig } from '@/components/pet/hit-pops'
import { HpBar } from '@/components/pet/hp-bar'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelPet } from '@/components/pet/pixel-pet'
import { TextBox } from '@/components/pet/text-box'
import { BRACE, CARDS, FLAP, INTENT_TEXT, KIND_NAME, cardById, outOfCards, playTurn, startBattle, type BattleRules, type Intent, type Monster, type Step } from '@/utils/battle'
import { XP_PER_MONSTER, XP_PER_WIN_DAY, type PetState } from '@/utils/pet'
import { skyFor } from '@/utils/pet-scene'
import { rideHelp, rideOf } from '@/utils/mounts'
import { buddyHp, buddyOf } from '@/utils/sub-pets'
import { playSound, type SoundName } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Follower } from '@/components/pet/sub-pet-art'

/** Turned toward the monster. */
const FACING = -0.95
/** How long a step stays: time to type it out (22 ms a letter) and read it. A tap moves on at once. */
const stepMs = (text: string) => 650 + text.length * 26

const INTENT_ICON: Record<Intent, string> = { hit: '\u2694', heavy: '\u203C', guard: '\u25C6' }
const INTENT_SHORT: Record<Intent, string> = { hit: 'attack', heavy: 'big hit', guard: 'guard' }
const INTENT_TONE: Record<Intent, string> = { hit: 'text-foreground', heavy: 'text-destructive', guard: 'text-primary' }

const STEP_SOUND: Partial<Record<NonNullable<Step['act']>, SoundName>> = { 'hit-foe': 'hit', 'hit-pet': 'hurt', heal: 'heal', block: 'block', 'pet-rests': 'rest' }

interface BattleViewProps {
  monster: Monster
  hand: string[]
  state: PetState
  loggedToday: boolean
  /** Called once, when a win has played out (or the screen closes first). May return a line to show, such as loot found. */
  onWin: () => string | void
  /** What a win pays, when it isn't a monster's (a boss). */
  prizeXp?: number
  /** A raid round: the battle ends after this many turns, and onRound gets the damage dealt. */
  round?: { turns: number; onRound: (damage: number) => void }
  onAgain: () => void
  onLeave: () => void
  /** Called once when the pet loses (friend battles keep a score). */
  onLose?: () => void
  /** A friend battle (utils/pvp.ts): the friend's pet in place of a monster sprite, and its own lines. */
  rival?: { art: ReactNode; prizeXp: number; intro: string; lost: string }
  /** The monster of the day's twist (utils/daily-foe.ts), and the line that tells it. */
  rules?: BattleRules
  intro?: string
  /** A floor of the endless tower (utils/tower.ts): HP carried from the floor before, no card, and a win goes on to the next floor. */
  climb?: { floor: number; label: string; hp?: number; onNext: (hpLeft: number, maxHp: number) => void }
}

export function BattleView({ monster, hand, state, loggedToday, onWin, onAgain, onLeave, onLose, rival, prizeXp, round, rules, intro, climb }: BattleViewProps) {
  const name = state.name || 'Fico'
  // Solo fights show the foe's next move and use the tracker's talent perks. Friend battles stay even, and
  // a raid round is scored by the server, so neither reads moves.
  const [battle, setBattle] = useState(() => {
    const b = startBattle(monster, hand, state.level, loggedToday, rival ? {} : { telegraph: !round, fedHp: state.perks.fedHp + buddyHp(buddyOf(state.drawn)) + rideHelp(rideOf(state.drawn)).hp, guard: state.perks.guard + (loggedToday ? rideHelp(rideOf(state.drawn)).block : 0), rules })
    return climb?.hp !== undefined ? { ...b, hp: Math.max(1, Math.min(b.maxHp, climb.hp)) } : b
  })
  const [steps, setSteps] = useState<Step[]>([])
  const [at, setAt] = useState(0)
  // What the win is worth is read at the start: once it is saved, the state says "already counted".
  const [prize] = useState(() => ({
    xp: rival ? rival.prizeXp : (prizeXp ?? (state.beaten.includes(monster.id) ? 0 : XP_PER_MONSTER)) + (state.wonToday || !state.dayCounted ? 0 : XP_PER_WIN_DAY),
    card: rival || round || climb || state.beaten.includes(monster.id) ? null : (CARDS.find((c) => c.monster === monster.id) ?? null),
  }))
  const [sky] = useState(() => skyFor(new Date().getHours()))

  const [turns, setTurns] = useState(0)
  const [found, setFound] = useState<string | null>(null)
  const playing = at < steps.length
  const step = playing ? steps[at] : steps.at(-1)
  const roundUp = !!round && turns >= round.turns
  const over = !playing && (battle.result !== 'on' || roundUp)
  const hp = step?.hp ?? battle.hp
  const foeHp = step?.foeHp ?? battle.foeHp
  const act = playing ? step?.act : undefined
  const foeGone = battle.result === 'won' && (over || act === 'foe-out')
  const pops = playing ? step?.pops ?? [] : []
  const big = hasBig(pops)

  const next = () => setAt((n) => n + 1)
  useEffect(() => {
    if (!playing || !step) return
    const t = window.setTimeout(next, stepMs(step.text))
    return () => clearTimeout(t)
  }, [playing, step])

  useEffect(() => {
    // A friend battle ends with its own sounds: Champion for a win, Good game for a loss.
    // A hit with the crit look (a weak spot) plays the Combo sound in place of the punch.
    const sound = act && (rival && act === 'pet-rests' ? 'pvpLose' : act === 'hit-foe' && hasBig(step?.pops) ? 'crit' : STEP_SOUND[act])
    if (sound) playSound(sound)
  }, [act, at, rival, step])
  useEffect(() => {
    if (over && battle.result === 'won') playSound(rival ? 'pvpWin' : 'win')
  }, [over, battle.result, rival])

  // Saved after the last line, so a level-up scene doesn't cut in. Leaving early still counts the win.
  const win = useRef<(() => string | void) | null>(null)
  useEffect(() => {
    if (over && win.current) {
      const line = win.current()
      win.current = null
      if (line) setFound(line)
    }
  }, [over])
  // A raid round sends its damage once, when it is over (a lost round still counts what was dealt).
  const sent = useRef(false)
  useEffect(() => {
    if (over && round && !sent.current) {
      sent.current = true
      round.onRound(monster.hp - battle.foeHp)
    }
  }, [over, round, monster.hp, battle.foeHp])
  useEffect(() => () => void win.current?.(), [])
  const lost = useRef(false)
  useEffect(() => {
    if (over && battle.result === 'lost' && !lost.current) {
      lost.current = true
      onLose?.()
    }
  }, [over, battle.result, onLose])

  const play = (id: string) => {
    if (playing || battle.result !== 'on' || roundUp) return
    const turn = playTurn(battle, id, name, Math.random, monster)
    if (!turn.steps.length) return
    playSound('card')
    if (turn.battle.result === 'won') win.current = onWin
    setBattle(turn.battle)
    setTurns((n) => n + 1)
    setSteps(turn.steps)
    setAt(0)
  }

  // A foggy day keeps the foe's moves hidden, and so there is nothing to brace for.
  const seen = !!battle.intents && !battle.rules?.hidden
  const text = over
    ? round
      ? `Round over! ${name} dealt ${monster.hp - battle.foeHp} damage to ${monster.name}.`
      : battle.result === 'won' && climb
      ? `Floor ${climb.floor} cleared!${prize.xp ? ` +${prize.xp} XP.` : ''} ${name} catches its breath on the stairs.`
      : battle.result === 'won'
      ? `${name} won!${prize.xp ? ` +${prize.xp} XP.` : ''}${prize.card ? ` ${monster.name} dropped a card.` : ''}${found ? ` ${found}` : ''}`
      : rival
        ? rival.lost
        : climb
          ? `${name} is resting. This try ends on floor ${climb.floor}. Nothing is lost.`
          : battle.fled
            ? `${monster.name} ran off. Hit its weak spot, ${KIND_NAME[monster.weak]} cards, to win faster.`
            : `${name} is resting. ${monster.name}\u2019s weak spot is ${KIND_NAME[monster.weak]} cards.${seen ? ' Brace when it winds up a big hit.' : ''}`
    : playing && step
      ? step.text
      : steps.length
        ? `What will ${name} do?`
        : rival
          ? rival.intro
          : intro
            ? intro
            : `${monster.name} blocks the path!${seen ? ' Its next move shows under its HP.' : ''} What will ${name} do?`

  const moves = [...(outOfCards(battle) ? [FLAP] : hand.map((id) => cardById(id)!)), ...(seen ? [BRACE] : [])]
  const intents = seen && !over && !playing ? battle.intents!.slice(0, state.perks.reveal ? 2 : 1) : []
  return (
    <BattleScreen label={`Battle with ${monster.name}`}>
      {climb && (
        <p className="mb-2 font-heading text-lg leading-tight text-foreground" aria-live="polite">
          {climb.label}
        </p>
      )}
      <div key={big ? `shake-${at}-${steps.length}` : 'field'} className={cn('relative h-64 overflow-hidden border-2 border-(--ink)', big && 'bt-shake')}>
        <FieldArt sky={sky} />
        {big && <span className="bt-flash" />}
        <div className="absolute inset-y-0 left-1/2 w-full max-w-[26rem] -translate-x-1/2">
          <div key={`foe-${at}-${steps.length}`} className={cn('absolute right-[6%] top-[13%] h-26', act === 'hit-foe' && 'bt-hit', act === 'hit-pet' && 'bt-lunge-left', foeGone && 'bt-gone')}>
            {rival ? rival.art : <MonsterSprite id={monster.sprite ?? monster.id} label={monster.name} act={act === 'hit-pet' ? { pose: 'attack', key: `${at}-${steps.length}` } : act === 'hit-foe' ? { pose: 'hurt', key: `${at}-${steps.length}` } : null} className="h-full w-auto" />}
          </div>
          <div className="game-window absolute left-3 top-3 w-[46%] px-2.5 py-1.5">
            <p className="truncate font-heading text-base leading-tight text-foreground">{monster.name}</p>
            <HpBar pct={(foeHp / battle.foeMaxHp) * 100} className="mt-1" />
            <p className="mt-0.5 flex justify-between gap-2 text-xs font-semibold tabular-nums text-foreground">
              <span className="text-muted-foreground">{battle.turnsLeft !== undefined && battle.result === 'on' ? `${battle.turnsLeft} turns left` : ''}</span>
              <span>
                {foeHp}/{battle.foeMaxHp}
              </span>
            </p>
            {intents.length > 0 && (
              <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs font-semibold leading-tight" aria-label={`Next move: ${intents.map((i) => INTENT_TEXT[i]).join(', then ')}`}>
                {intents.map((i, n) => (
                  <span key={n} className={cn(INTENT_TONE[i], n > 0 && 'opacity-70')}>
                    {n > 0 ? 'then ' : ''}
                    {INTENT_ICON[i]} {n > 0 ? INTENT_SHORT[i] : INTENT_TEXT[i]}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="absolute right-[6%] top-[13%] h-26 w-24">
            <HitPops key={`fp-${at}-${steps.length}`} pops={pops.filter((p) => p.on === 'foe')} />
          </div>
          <div key={`pet-${at}-${steps.length}`} className={cn('absolute bottom-3 left-[calc(24%-4rem)] h-32 w-32', act === 'hit-pet' && 'bt-hit', act === 'hit-foe' && 'bt-lunge-right', act === 'heal' && 'bt-hop')}>
            <PixelPet piece={state.look} wear={state.drawn} spin={false} facing={FACING} label={name} act={act === 'hit-foe' ? { pose: 'attack', key: `${at}-${steps.length}` } : act === 'hit-pet' ? { pose: 'hurt', key: `${at}-${steps.length}` } : null} className="h-full w-full" />
            <Follower wear={state.drawn} />
          </div>
          <div className="absolute bottom-3 left-[calc(24%-4rem)] h-32 w-32">
            <HitPops key={`pp-${at}-${steps.length}`} pops={pops.filter((p) => p.on === 'pet')} className="top-0" />
          </div>
          <div className="game-window absolute bottom-3.5 right-3 w-[48%] px-2.5 py-1.5">
            <p className="flex items-baseline justify-between gap-2 font-heading text-base leading-tight text-foreground">
              <span className="truncate">{name}</span>
              <span className="shrink-0">Lv{state.level}</span>
            </p>
            <HpBar pct={(hp / battle.maxHp) * 100} className="mt-1" />
            <p className="mt-0.5 text-right text-xs font-semibold tabular-nums text-foreground">
              {hp}/{battle.maxHp}
            </p>
          </div>
        </div>
      </div>

      {/* A tap moves on to the next line. */}
      <div onClick={() => playing && next()}>
        <TextBox key={playing ? `s${at}` : over ? 'end' : 'ask'} className="mt-3 min-h-20" pages={[text]} />
      </div>
      <p role="status" className="sr-only">
        {text}
      </p>

      {over ? (
        <div className="mt-5">
          {battle.result === 'won' && prize.card && (
            <div className="mx-auto mb-5 w-36">
              <BookCard card={prize.card} owned onPick={onLeave} />
            </div>
          )}
          <button
            type="button"
            autoFocus
            onClick={climb ? (battle.result === 'won' ? () => climb.onNext(battle.hp, battle.maxHp) : onLeave) : battle.result === 'won' || round ? onLeave : onAgain}
            className="h-12 w-full bg-primary text-base font-semibold text-primary-foreground"
          >
            {climb ? (battle.result === 'won' ? 'Next floor' : 'Continue') : battle.result === 'won' || round ? 'Continue' : 'Try again'}
          </button>
          {battle.result === 'won' && climb && (
            <button type="button" onClick={onLeave} className="mt-2 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
              Stop here
            </button>
          )}
          {battle.result === 'lost' && !round && !climb && (
            <button type="button" onClick={onLeave} className="mt-2 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
              Change cards
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={cn('mt-4 grid grid-cols-2 gap-3', seen ? 'sm:grid-cols-5' : 'sm:grid-cols-4')} role="group" aria-label="Your cards">
            {moves.map((c) => (
              <MoveButton
                key={c.id}
                card={c}
                left={c === FLAP || c === BRACE ? Infinity : battle.uses[c.id]}
                note={c === BRACE ? (battle.intents?.[0] === 'heavy' ? 'Now!' : undefined) : !c.power ? undefined : c.kind === monster.weak ? 'Weak spot!' : c.kind === battle.rules?.boost ? 'Boosted!' : c.kind === monster.tough ? 'It resists' : undefined}
                disabled={playing}
                onPlay={() => play(c.id)}
                className={c === BRACE ? (moves.length % 2 ? 'col-span-2 sm:col-span-1' : undefined) : undefined}
              />
            ))}
          </div>
          <button type="button" onClick={onLeave} className="mt-4 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
            Run away
          </button>
        </>
      )}
    </BattleScreen>
  )
}
