'use client'

// A land boss fought together, live (/pet/team?fight=<id>): a party of up to four gathers, everyone picks
// a card at the same time, and all phones play out the same turn. Rules in utils/team-battle.ts; the
// server keeps the party and the cards (queries/user/world/live-world.ts).

import { useEffect, useMemo, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { KindTag, MoveButton } from '@/components/pet/battle-card'
import { BattleScreen } from '@/components/pet/battle-screen'
import { FieldArt } from '@/components/pet/home-field'
import { HitPops, hasBig } from '@/components/pet/hit-pops'
import { HpBar } from '@/components/pet/hp-bar'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelPet } from '@/components/pet/pixel-pet'
import { TextBox } from '@/components/pet/text-box'
import { usePetGame } from '@/hooks/use-pet-game'
import { playSound, requestTune, type SoundName } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { saveFightWin } from '@/queries/user/pet/fight-win'
import { leaveFight, playCard, startFight, useTeamFight, type TeamFight } from '@/queries/user/world/live-world'
import { FLAP, cardById } from '@/utils/battle'
import { bossById, bossState, type Boss } from '@/utils/bosses'
import { handOf } from '@/utils/live-pvp'
import { XP_PER_BOSS, XP_PER_WIN_DAY } from '@/utils/pet'
import { skyFor } from '@/utils/pet-scene'
import { PARTY, REST, TEAM_TURN_SECONDS, isIn, replayTeam, seatName, teamBossHp, type TeamStep } from '@/utils/team-battle'

const MAP = '/pet/world'
/** A bit quicker than a battle alone: up to four cards are read out each turn. A tap skips ahead. */
const stepMs = (text: string) => 550 + text.length * 20
const SOUND: Partial<Record<NonNullable<TeamStep['act']>, SoundName>> = { 'hit-boss': 'hit', 'hit-pets': 'hurt', heal: 'heal', rest: 'rest' }

export default function TeamBattlePage() {
  const { pathname, search } = useLocation()
  const id = pathname === '/pet/team' ? new URLSearchParams(search).get('fight') : null
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">{id && <Team key={id} id={id} />}</IonContent>
    </IonPage>
  )
}

function Team({ id }: { id: string }) {
  const history = useHistory()
  const { fight, missing, nudge } = useTeamFight(id)
  // Leaving by any way (button, back gesture) frees the place, so nobody waits for this player.
  const nudgeRef = useRef(nudge)
  nudgeRef.current = nudge
  const out = useRef(false)
  const back = () => {
    if (out.current) return
    out.current = true
    leaveFight()
      .then(() => nudgeRef.current())
      .catch(() => undefined)
      .finally(() => history.replace(MAP))
  }
  useEffect(() => {
    // React runs effects twice in development: only a real way out counts.
    let gone = false
    const t = window.setTimeout(() => (gone = true), 0)
    return () => {
      clearTimeout(t)
      if (gone && !out.current) void leaveFight().catch(() => undefined)
    }
  }, [])

  const boss = fight && bossById(fight.boss)
  if (missing) return <Notice text="This party isn’t there any more." onBack={back} />
  if (!fight || !boss) return <Notice text="Walking up to the boss…" onBack={back} />
  if (fight.me < 0) return <Notice text="You are out of this party. Walk up to the boss to join again." onBack={back} />
  if (fight.status === 'lobby') return <Lobby fight={fight} boss={boss} nudge={nudge} onBack={back} />
  return <Fight fight={fight} boss={boss} nudge={nudge} onBack={back} />
}

function Notice({ text, onBack }: { text: string; onBack: () => void }) {
  return (
    <BattleScreen label="Boss fight together">
      <TextBox className="mt-[30vh] min-h-20" pages={[text]} />
      <button type="button" onClick={onBack} className="mt-5 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
        Back to the Map
      </button>
    </BattleScreen>
  )
}

function Lobby({ fight, boss, nudge, onBack }: { fight: TeamFight; boss: Boss; nudge: () => void; onBack: () => void }) {
  const [starting, setStarting] = useState(false)
  const leader = fight.me === 0
  const count = fight.seats.length
  const before = useRef(count)
  useEffect(() => {
    if (count > before.current) playSound('find')
    before.current = count
  }, [count])
  const start = () => {
    setStarting(true)
    startFight(fight.id)
      .then(nudge)
      .catch(() => {
        setStarting(false)
        toast.error('Could not start. Check your connection.')
      })
  }
  return (
    <BattleScreen label={`Party for ${boss.name}`}>
      <div className="relative h-52 overflow-hidden border-2 border-(--ink)">
        <FieldArt sky={skyFor(new Date().getHours())} />
        <MonsterSprite id={boss.id} label={boss.name} className="absolute inset-x-0 bottom-4 mx-auto h-40 w-auto" />
      </div>
      <h1 className="mt-4 font-heading text-2xl leading-tight text-foreground">{boss.name}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
        {teamBossHp(boss, count)} HP <span className="ml-1">Weak spot</span> <KindTag kind={boss.weak} /> <span className="ml-1">Resists</span> <KindTag kind={boss.tough} />
      </p>
      <h2 className="mt-5 text-sm font-semibold text-foreground" role="status">
        Your party · {count} of {PARTY}
      </h2>
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {Array.from({ length: PARTY }, (_, i) => {
          const s = fight.seats[i]
          return (
            <li key={i} className="game-slot h-32 min-w-0 content-center gap-1 px-1 text-center">
              {s ? (
                <>
                  <PixelPet piece={s.look} wear={s.wearing} spin={false} className="h-16 w-14" />
                  <span className="w-full truncate text-xs font-semibold text-foreground">{i === fight.me ? 'You' : seatName(s)}</span>
                  <span className="text-[11px] leading-none text-muted-foreground">Lv{s.level}</span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">Open</span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">Two cards of the same kind in one turn hit harder, and healing helps everyone.</p>
      {leader ? (
        <button type="button" disabled={starting} onClick={start} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
          {count > 1 ? `Start with ${count} players` : 'Start alone'}
        </button>
      ) : (
        <p className="mt-4 text-center text-base font-semibold text-foreground">Waiting for {seatName(fight.seats[0])} to start…</p>
      )}
      <button type="button" onClick={onBack} className="mt-2 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
        Leave the party
      </button>
    </BattleScreen>
  )
}

function Fight({ fight, boss, nudge, onBack }: { fight: TeamFight; boss: Boss; nudge: () => void; onBack: () => void }) {
  const queryClient = useQueryClient()
  const { state: pet } = usePetGame()
  const { seats, moves, me, turn } = fight
  const [sky] = useState(() => skyFor(new Date().getHours()))

  // `seen` is the last turn shown here; the fight may already be further. Opening part-way starts at now.
  const [seen, setSeen] = useState(turn)
  const [steps, setSteps] = useState<TeamStep[]>([])
  const [at, setAt] = useState(0)
  const animating = at < steps.length
  const shown = useMemo(() => replayTeam(fight.id, boss, seats, moves, seen).state, [fight.id, boss, seats, moves, seen])
  useEffect(() => {
    if (animating || seen >= turn || shown.result !== 'on') return
    setSteps(replayTeam(fight.id, boss, seats, moves, seen + 1).last)
    setAt(0)
    setSeen(seen + 1)
  }, [animating, seen, turn, shown.result, fight.id, boss, seats, moves])
  const step = animating ? steps[at] : undefined
  const pops = step?.pops ?? []
  const big = hasBig(pops)
  useEffect(() => {
    if (!step) return
    const sound = step.act && (step.act === 'hit-pets' && !step.who.includes(me) ? (step.who.length ? 'hit' : 'block') : step.act === 'hit-boss' && hasBig(step.pops) ? 'crit' : SOUND[step.act])
    if (sound) playSound(sound)
    const t = window.setTimeout(() => setAt((n) => n + 1), stepMs(step.text))
    return () => clearTimeout(t)
  }, [step, me])

  const caughtUp = !animating && (seen >= turn || shown.result !== 'on')
  const won = shown.result === 'won'
  const ended = caughtUp && (shown.result !== 'on' || fight.status === 'ended' || !isIn(seats[me], turn))
  useEffect(() => (ended ? undefined : requestTune('battle')), [ended])

  // What a win pays is read at the start: once saved, the pet says "already counted".
  const [prize, setPrize] = useState<{ xp: number; helped: boolean } | null>(null)
  useEffect(() => {
    if (!pet || prize) return
    const s = bossState(boss, pet.beaten, new Set(pet.bosses.map((x) => `boss:${x}`)))
    setPrize({ helped: s === 'asleep', xp: (s === 'awake' ? XP_PER_BOSS : 0) + (pet.wonToday || !pet.dayCounted ? 0 : XP_PER_WIN_DAY) })
  }, [pet, prize, boss])
  const [found, setFound] = useState<string | null>(null)
  const told = useRef(false)
  useEffect(() => {
    if (!ended || told.current || (won && (!pet || !prize))) return
    told.current = true
    playSound(won ? 'win' : 'rest')
    if (won) setFound(saveFightWin(queryClient, pet!, boss.id, prize!.helped) ?? null)
  }, [ended, won, pet, prize, boss.id, queryClient])

  // My card this turn. `sending` shows it until the server's copy is back.
  const [sending, setSending] = useState<{ turn: number; card: string } | null>(null)
  const picked = moves.find((m) => m.turn === turn && m.seat === me)?.card ?? (sending?.turn === turn ? sending.card : null)
  const down = shown.hp[me] === 0
  const open = caughtUp && !ended && !picked
  const send = (card: string) => {
    setSending({ turn, card })
    playCard(fight.id, turn, card)
      .then(nudge)
      .catch(() => {
        if (card !== REST) toast.error('Could not play that card. Check your connection.')
        // Knocked out: try again by itself in a moment. Otherwise the cards open up again.
        window.setTimeout(() => setSending(null), card === REST ? 2000 : 0)
      })
  }
  const pick = (card: string) => {
    if (!open || down) return
    playSound('card')
    send(card)
  }
  useEffect(() => {
    if (open && down) send(REST)
  }, [open, down]) // eslint-disable-line react-hooks/exhaustive-deps

  // The clock for this turn: at zero, Little Flap is played for me.
  const [left, setLeft] = useState(TEAM_TURN_SECONDS)
  const choosing = open && !down
  useEffect(() => {
    if (!choosing) return
    const end = Date.now() + TEAM_TURN_SECONDS * 1000
    setLeft(TEAM_TURN_SECONDS)
    const t = window.setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500)
    return () => clearInterval(t)
  }, [choosing, turn])
  useEffect(() => {
    if (choosing && left === 0) {
      toast('Time’s up! Little Flap it is.')
      send(FLAP.id)
    }
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  const hp = step?.hp ?? shown.hp
  const bossHp = step?.bossHp ?? shown.bossHp
  const act = step?.act
  const ready = (i: number) => moves.some((m) => m.turn === turn && m.seat === i) || (i === me && !!picked)
  const waiting = seats.flatMap((s, i) => (isIn(s, turn) && !ready(i) ? [i === me ? 'you' : seatName(s)] : []))
  const text = step
    ? step.text
    : ended
      ? won
        ? `${boss.name} is beaten!${prize?.xp ? ` +${prize.xp} XP.` : ''}${found ? ` ${found}` : ''}`
        : 'The boss is still standing. Nothing is lost: change your cards or bring more friends.'
      : down
        ? 'Your pet is resting. Cheer for the others!'
        : picked
          ? `${(cardById(picked) ?? FLAP).name} is ready. ${waiting.length ? `Waiting for ${waiting.join(', ')}…` : ''}`
          : turn === 1
            ? `${boss.name} turns around! Pick a card.`
            : 'Pick your next card.'

  const hand = handOf(seats[me])
  const uses = shown.uses[me]
  const cards = hand.every((c) => (uses[c] ?? 0) <= 0) ? [FLAP] : hand.map((c) => cardById(c)!)
  return (
    <BattleScreen label={`Fighting ${boss.name} together`}>
      <div className="flex items-center justify-between pb-2 text-sm font-semibold text-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 bg-[#E5484D]" aria-hidden="true" /> LIVE
        </span>
        <span className="tabular-nums text-muted-foreground">
          {ended ? 'Over' : `Turn ${animating ? seen - 1 : seen}`}
          {choosing && ` · ${left}s`}
        </span>
      </div>
      <div key={big ? `shake-${seen}-${at}` : 'field'} className={cn('relative h-72 overflow-hidden border-2 border-(--ink)', big && 'bt-shake')}>
        <FieldArt sky={sky} />
        {big && <span className="bt-flash" />}
        <div className="absolute inset-x-3 top-3 z-10">
          <div className="game-window mx-auto max-w-sm px-2.5 py-1.5">
            <p className="flex items-baseline justify-between gap-2 font-heading text-base leading-tight text-foreground">
              <span className="truncate">{boss.name}</span>
              <span className="shrink-0 text-xs tabular-nums">
                {bossHp}/{shown.bossMaxHp}
              </span>
            </p>
            <HpBar pct={(bossHp / shown.bossMaxHp) * 100} className="mt-1" />
          </div>
        </div>
        <div key={`b${seen}-${at}`} className={cn('absolute inset-x-0 top-[4.5rem] mx-auto flex h-28 justify-center', act === 'hit-boss' && 'bt-hit', act === 'hit-pets' && 'bt-hop', won && (ended || act === 'boss-out') && 'bt-gone')}>
          <MonsterSprite id={boss.id} label={boss.name} act={act === 'hit-pets' ? { pose: 'attack', key: `${seen}-${at}` } : act === 'hit-boss' ? { pose: 'hurt', key: `${seen}-${at}` } : null} className="h-full w-auto" />
        </div>
        <div className="absolute inset-x-0 top-[4.5rem] h-28">
          <HitPops key={`bp-${seen}-${at}`} pops={pops.filter((p) => p.on === 'boss')} />
        </div>
        <div className="absolute inset-x-2 bottom-2 mx-auto flex max-w-md justify-around">
          {seats.map((s, i) => (
            <div key={i} className={cn('relative h-20 w-1/4 max-w-24', (hp[i] === 0 || !isIn(s, seen)) && 'translate-y-2 opacity-40 grayscale')}>
              <div key={`${seen}-${at}`} className={cn('h-full w-full', step?.who.includes(i) && (act === 'hit-boss' ? 'bt-hop' : act === 'hit-pets' ? 'bt-hit' : act === 'heal' ? 'bt-hop' : ''))}>
                <PixelPet piece={s.look} wear={s.wearing} spin={false} facing={Math.PI - 0.5 + (i / Math.max(1, seats.length - 1)) * 0.9} label={i === me ? 'Your pet' : seatName(s)} act={step?.who.includes(i) && (act === 'hit-boss' || act === 'hit-pets') ? { pose: act === 'hit-boss' ? 'attack' : 'hurt', key: `${seen}-${at}` } : null} className="h-full w-full" />
              </div>
              <HitPops key={`sp-${seen}-${at}`} pops={pops.filter((p) => p.on === i)} />
            </div>
          ))}
        </div>
      </div>

      <ul className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(2, seats.length)}, minmax(0, 1fr))` }} aria-label="Party">
        {seats.map((s, i) => (
          <li key={i} className={cn('border-2 bg-card px-1.5 py-1', i === me ? 'border-primary' : 'border-(--ink)')}>
            <p className="truncate text-xs font-semibold text-foreground">{i === me ? 'You' : seatName(s)}</p>
            <HpBar pct={(hp[i] / shown.maxHp[i]) * 100} className="mt-0.5" />
            <p className="mt-0.5 truncate text-[11px] tabular-nums leading-4 text-muted-foreground">
              {!isIn(s, seen) ? 'Left' : hp[i] === 0 ? 'Resting' : caughtUp && !ended && ready(i) ? '✓ Ready' : `${hp[i]}/${shown.maxHp[i]}`}
            </p>
          </li>
        ))}
      </ul>

      <div onClick={() => animating && setAt((n) => n + 1)}>
        <TextBox key={step ? `s${seen}-${at}` : ended ? 'end' : picked ? 'wait' : `ask${turn}`} className="mt-3 min-h-20" pages={[text]} />
      </div>
      <p role="status" className="sr-only">
        {text}
      </p>

      {ended ? (
        <button type="button" autoFocus onClick={onBack} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
          Back to the Map
        </button>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Your cards">
            {cards.map((c) => (
              <MoveButton
                key={c.id}
                card={c}
                left={c === FLAP ? Infinity : (uses[c.id] ?? 0)}
                note={picked === c.id ? 'Picked' : !c.power ? undefined : c.kind === boss.weak ? 'Weak spot!' : c.kind === boss.tough ? 'It resists' : undefined}
                disabled={!choosing}
                onPlay={() => pick(c.id)}
              />
            ))}
          </div>
          <button type="button" onClick={onBack} className="mt-3 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
            Run away
          </button>
        </>
      )}
    </BattleScreen>
  )
}
