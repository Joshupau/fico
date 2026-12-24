'use client'

// A live battle with a friend (/pet/live?match=<id>): wait for them to accept, then both pick a card
// each turn and watch the turn play out. The rules are utils/live-pvp.ts; the server keeps the moves
// (queries/user/friends/live.ts). Full screen, like every battle.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { MoveButton } from '@/components/pet/battle-card'
import { BattleScreen } from '@/components/pet/battle-screen'
import { BattleChat, Bubble, useBattleBubbles, useBattleFriendship } from '@/components/pet/battle-chat'
import { FieldArt } from '@/components/pet/home-field'
import { HitPops, hasBig } from '@/components/pet/hit-pops'
import { HpBar } from '@/components/pet/hp-bar'
import { PixelPet } from '@/components/pet/pixel-pet'
import { TextBox } from '@/components/pet/text-box'
import { usePetGame } from '@/hooks/use-pet-game'
import { FRIENDS_KEY } from '@/queries/user/friends/friends'
import { CHALLENGE_SECONDS, finish, leave, move, useLiveMatch, type MatchData } from '@/queries/user/friends/live'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { FLAP, cardById } from '@/utils/battle'
import { BEATS, TURN_SECONDS, handOf, playLiveTurn, replay, seeded, startLive, type LiveState, type LiveStep, type Side } from '@/utils/live-pvp'
import { XP_PER_WIN_DAY, type PetRow } from '@/utils/pet'
import { skyFor } from '@/utils/pet-scene'
import { playSound, requestTune } from '@/lib/sound'
import { cn } from '@/lib/utils'

const stepMs = (text: string) => 650 + text.length * 26
const today = () => format(new Date(), 'yyyy-MM-dd')
const petName = (s: Side | null | undefined) => s?.name.trim() || 'Fico'

/** Seconds left until `from` + `seconds`, ticking once a second. */
function useCountdown(from: number | null, seconds: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (from === null) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [from])
  return from === null ? seconds : Math.min(seconds, Math.max(0, Math.ceil((from + seconds * 1000 - now) / 1000)))
}

export default function LiveBattlePage() {
  const { pathname, search } = useLocation()
  const id = pathname === '/pet/live' ? new URLSearchParams(search).get('match') : null
  const [shown, setShown] = useState(id)
  // Ionic keeps the page while another opens on top; keep the battle until a new one is asked for.
  useEffect(() => {
    if (id) setShown(id)
  }, [id])
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">{shown && <LiveBattle key={shown} id={shown} />}</IonContent>
    </IonPage>
  )
}

function LiveBattle({ id }: { id: string }) {
  const history = useHistory()
  const { data, missing, refresh } = useLiveMatch(id)
  const toFriends = () => history.replace('/pet/friends')

  if (missing) return <Notice text="This battle isn’t there any more." onBack={toFriends} />
  if (!data) return <Notice text="Getting the battle ready…" />
  const { match, me } = data
  const friend = match.sides[1 - me]
  const friendUser = me === 0 ? (friend?.username ?? '') : match.sides[0].username
  if (match.status === 'pending') return me === 0 ? <Waiting data={data} onBack={toFriends} /> : <Notice text="Starting the battle…" />
  if (match.status === 'declined') return <Notice text={`@${friendUser} can\u2019t battle right now. Try again later.`} onBack={toFriends} />
  if (match.status === 'cancelled' || !match.sides[1]) return <Notice text="The challenge was called off." onBack={toFriends} />
  return <Fight data={data} onBack={toFriends} refresh={refresh} />
}

function Notice({ text, onBack }: { text: string; onBack?: () => void }) {
  return (
    <BattleScreen label="Live battle">
      <TextBox className="mt-[30vh] min-h-20" pages={[text]} />
      {onBack && (
        <button type="button" autoFocus onClick={onBack} className="mt-5 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
          Back to friends
        </button>
      )}
    </BattleScreen>
  )
}

/** I sent the challenge: wait up to two minutes for my friend to say yes. */
function Waiting({ data, onBack }: { data: MatchData; onBack: () => void }) {
  const { match } = data
  const mine = match.sides[0]
  const [started] = useState(() => Math.min(Date.now(), Date.parse(match.createdAt) || Date.now()))
  const left = useCountdown(started, CHALLENGE_SECONDS)
  const cancel = () => {
    leave(match.id).catch(() => {})
    onBack()
  }
  useEffect(() => {
    if (left === 0) leave(match.id).catch(() => {})
  }, [left, match.id])
  if (left === 0) return <Notice text="No answer this time. Your friend may be busy." onBack={onBack} />
  return (
    <BattleScreen label="Waiting for your friend">
      <div className="flex flex-col items-center pt-[12vh]">
        <PixelPet piece={mine.look} wear={mine.wearing} spin={false} facing={-0.4} label={petName(mine)} className="h-40 w-40" />
        <TextBox className="mt-4 min-h-20 w-full" pages={[`Challenge sent! Waiting for your friend to accept\u2026`]} />
        <p className="mt-4 font-heading text-3xl tabular-nums text-foreground" aria-label={`${left} seconds left`}>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </p>
        <button type="button" onClick={cancel} className="mt-6 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
          Call it off
        </button>
      </div>
    </BattleScreen>
  )
}

const SOUND_FOR = (step: LiveStep, me: 0 | 1) =>
  step.act === 'hit' ? (step.who === me ? 'hurt' : hasBig(step.pops) ? 'crit' : 'hit') : step.act === 'heal' ? 'heal' : step.act === 'block' ? 'block' : null

function Fight({ data, onBack, refresh }: { data: MatchData; onBack: () => void; refresh: () => void }) {
  const queryClient = useQueryClient()
  const { state: pet } = usePetGame()
  const { match, moves, me } = data
  const sides = match.sides as [Side, Side]
  const foe = (1 - me) as 0 | 1
  const ids = [match.challengerId, match.defenderId]
  const [sky] = useState(() => skyFor(new Date().getHours()))
  const friendshipId = useBattleFriendship(sides[foe].username)
  const bubbles = useBattleBubbles(friendshipId, match.id)
  const [prizeXp] = useState(() => (!pet || pet.wonToday || !pet.dayCounted ? 0 : XP_PER_WIN_DAY))

  // Every turn with both cards, played out from the start.
  const full = useMemo(() => replay(match.id, sides, moves), [match.id, sides, moves])
  const done = full.state.turn - 1
  // Turns already shown. Opening the battle part-way shows where it stands, not every turn again.
  const [seen, setSeen] = useState(done)
  const [steps, setSteps] = useState<LiveStep[]>([])
  const [at, setAt] = useState(0)
  const animating = at < steps.length
  // Where the battle stood after the last turn shown.
  const shown = useMemo(() => replay(match.id, sides, moves.filter((m) => m.turn <= seen)).state, [match.id, sides, moves, seen])

  // A new turn came in: play it out step by step.
  useEffect(() => {
    if (animating || seen >= done) return
    let s: LiveState = startLive(sides[0], sides[1])
    for (let turn = 1; turn <= seen; turn++) {
      const a = moves.find((m) => m.player === 0 && m.turn === turn)!
      const b = moves.find((m) => m.player === 1 && m.turn === turn)!
      s = playLiveTurn(s, sides, [a.card, b.card], seeded(match.id, turn)).state
    }
    const turn = seen + 1
    const a = moves.find((m) => m.player === 0 && m.turn === turn)!
    const b = moves.find((m) => m.player === 1 && m.turn === turn)!
    setSteps(playLiveTurn(s, sides, [a.card, b.card], seeded(match.id, turn)).steps)
    setAt(0)
    setSeen(turn)
  }, [animating, seen, done, moves, sides, match.id])

  const step = animating ? steps[at] : undefined
  const pops = step?.pops ?? []
  const big = hasBig(pops)
  useEffect(() => {
    if (!step) return
    const sound = SOUND_FOR(step, me)
    if (sound) playSound(sound)
    const t = window.setTimeout(() => setAt((n) => n + 1), stepMs(step.text))
    return () => clearTimeout(t)
  }, [step, me])

  const caughtUp = !animating && seen >= done
  const result = full.state.result
  // The server's word wins when someone left or claimed the win.
  const ended = caughtUp && (match.status === 'done' || result !== 'on')
  const winnerSide: 0 | 1 | null =
    match.status === 'done' ? (match.winnerId === ids[0] ? 0 : match.winnerId === ids[1] ? 1 : null) : result === 'won-0' ? 0 : result === 'won-1' ? 1 : null
  const iWon = ended && winnerSide === me

  // Tell the server how it ended (the first phone to say so counts), give the day's win, and sound it.
  const told = useRef(false)
  useEffect(() => {
    if (!ended || told.current) return
    told.current = true
    if (match.status !== 'done') finish(match.id, winnerSide === null ? null : ids[winnerSide]).catch(() => {})
    queryClient.invalidateQueries({ queryKey: FRIENDS_KEY })
    playSound(iWon ? 'pvpWin' : 'pvpLose')
    if (iWon) {
      const row = queryClient.getQueryData<PetRow | null>(PET_KEY)
      const key = `win:${today()}`
      if (row && !(key in row.earned)) savePet(queryClient, { earned: { ...row.earned, [key]: today() } }).catch(() => toast.error('Could not save the win. Check your connection.'))
    }
  }, [ended]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => (ended ? undefined : requestTune('pvp')), [ended])

  // My card for this turn.
  const turn = full.state.turn
  const mineNow = moves.find((m) => m.player === me && m.turn === turn)
  // The card I just played, shown until the server's copy comes back.
  const [sending, setSending] = useState<string | null>(null)
  useEffect(() => setSending(null), [turn])
  const picked = mineNow?.card ?? sending
  const canPick = caughtUp && !ended && !picked
  const pick = (card: string) => {
    if (!canPick) return
    playSound('card')
    setSending(card)
    move(match.id, turn, card)
      .then(refresh)
      .catch(() => {
        toast.error('Could not play that card. Check your connection.')
        setSending(null)
      })
  }

  // Each turn has a timer: when mine runs out, Little Flap is played for me.
  const [turnFrom, setTurnFrom] = useState<number | null>(null)
  useEffect(() => setTurnFrom(canPick ? Date.now() : null), [canPick, turn])
  const left = useCountdown(turnFrom, TURN_SECONDS)
  useEffect(() => {
    if (canPick && turnFrom !== null && left === 0) {
      toast('Time\u2019s up! Little Flap it is.')
      pick('flap')
    }
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  // My friend went quiet (closed the app): after twice the turn time I may claim the win.
  const myAt = mineNow ? Date.parse(mineNow.at) : null
  const quiet = useCountdown(caughtUp && !ended && mineNow ? myAt : null, TURN_SECONDS * 2)
  const canClaim = caughtUp && !ended && !!mineNow && quiet === 0
  const [givingUp, setGivingUp] = useState(false)

  const hp = step?.hp ?? shown.hp
  const maxHp = full.state.maxHp
  const act = step?.act
  const hitOn = (who: 0 | 1) => act === 'hit' && step?.who === who

  const name = (i: 0 | 1) => petName(sides[i])
  const text = step
    ? step.text
    : ended
      ? match.status === 'done' && result === 'on'
        ? iWon
          ? `${name(foe)} left the battle. ${name(me)} wins!${prizeXp ? ` +${prizeXp} XP.` : ''}`
          : `${name(me)} left the battle. ${name(foe)} wins this one.`
        : winnerSide === null
          ? 'Both pets are tired out. It\u2019s a draw!'
          : iWon
            ? `${name(me)} won!${prizeXp ? ` +${prizeXp} XP.` : ''}`
            : `${name(foe)} wins this time. Good game!`
      : picked
        ? `${name(me)} is ready with ${(cardById(picked) ?? FLAP).name}. Waiting for ${name(foe)}\u2026`
        : turn === 1
          ? `@${sides[foe].username}\u2019s ${name(foe)} is here! What will ${name(me)} do?`
          : `What will ${name(me)} do?`

  const hand = handOf(sides[me])
  const usesLeft = full.state.uses[me]
  const outOfCards = hand.every((c) => (usesLeft[c] ?? 0) <= 0)
  const cards = outOfCards ? [FLAP] : hand.map((c) => cardById(c)!)
  const foeCards = handOf(sides[foe]).map((c) => cardById(c)!)

  const pane = (i: 0 | 1, className: string) => (
    <div className={cn('game-window absolute px-2.5 py-1.5', className)}>
      <p className="flex items-baseline justify-between gap-2 font-heading text-base leading-tight text-foreground">
        <span className="truncate">{name(i)}</span>
        <span className="shrink-0">Lv{sides[i].level}</span>
      </p>
      <HpBar pct={(hp[i] / maxHp[i]) * 100} className="mt-1" />
      <p className="mt-0.5 text-right text-xs font-semibold tabular-nums text-foreground">
        {hp[i]}/{maxHp[i]}
      </p>
    </div>
  )

  return (
    <BattleScreen label={`Live battle with ${name(foe)}`}>
      <div className="flex items-center justify-between pb-2 text-sm font-semibold text-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 animate-pulse bg-[#E5484D]" aria-hidden="true" /> LIVE
        </span>
        <span className="tabular-nums text-muted-foreground">
          {ended ? 'Over' : `Turn ${Math.min(turn, 30)}`}
          {canPick && ` · ${left}s`}
        </span>
      </div>
      <div key={big ? `shake-${seen}-${at}` : 'field'} className={cn('relative h-64 overflow-hidden border-2 border-(--ink)', big && 'bt-shake')}>
        <FieldArt sky={sky} />
        {big && <span className="bt-flash" />}
        <div className="absolute inset-y-0 left-1/2 w-full max-w-[26rem] -translate-x-1/2">
          <div className="absolute right-[6%] top-[11%] h-28 w-24">
            <HitPops key={`fp-${seen}-${at}`} pops={pops.filter((p) => p.on === foe)} />
          </div>
          <div key={`foe-${seen}-${at}`} className={cn('absolute right-[6%] top-[11%] h-28 w-24', hitOn(foe) && 'bt-hit', hitOn(me) && 'bt-lunge-left', ended && winnerSide === me && 'bt-gone')}>
            <PixelPet piece={sides[foe].look} wear={sides[foe].wearing} spin={false} facing={0.95} label={name(foe)} act={hitOn(me) ? { pose: 'attack', key: `${seen}-${at}` } : hitOn(foe) ? { pose: 'hurt', key: `${seen}-${at}` } : null} className="h-full w-full" />
          </div>
          {bubbles.them && (
            <div className="absolute right-[24%] top-[4%]">
              <Bubble text={bubbles.them.body} side="right" />
            </div>
          )}
          {pane(foe, 'left-3 top-3 w-[46%]')}
          <div key={`me-${seen}-${at}`} className={cn('absolute bottom-3 left-[calc(24%-4rem)] h-32 w-32', hitOn(me) && 'bt-hit', hitOn(foe) && 'bt-lunge-right', act === 'heal' && step?.who === me && 'bt-hop', ended && winnerSide === foe && 'bt-gone')}>
            <PixelPet piece={sides[me].look} wear={sides[me].wearing} spin={false} facing={-0.95} label={name(me)} act={hitOn(foe) ? { pose: 'attack', key: `${seen}-${at}` } : hitOn(me) ? { pose: 'hurt', key: `${seen}-${at}` } : null} className="h-full w-full" />
          </div>
          <div className="absolute bottom-3 left-[calc(24%-4rem)] h-32 w-32">
            <HitPops key={`mp-${seen}-${at}`} pops={pops.filter((p) => p.on === me)} className="top-0" />
          </div>
          {bubbles.me && (
            <div className="absolute bottom-[50%] left-[40%]">
              <Bubble text={bubbles.me.body} side="left" />
            </div>
          )}
          {pane(me, 'bottom-3.5 right-3 w-[48%]')}
        </div>
      </div>

      <div onClick={() => animating && setAt((n) => n + 1)}>
        <TextBox key={step ? `s${seen}-${at}` : ended ? 'end' : picked ? 'wait' : `ask${turn}`} className="mt-3 min-h-20" pages={[text]} />
      </div>
      <p role="status" className="sr-only">
        {text}
      </p>

      {ended ? (
        <>
          <button type="button" autoFocus onClick={onBack} className="mt-5 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
            Back to friends
          </button>
          <BattleChat friendshipId={friendshipId} matchId={match.id} />
        </>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Your cards">
            {cards.map((c) => (
              <MoveButton
                key={c.id}
                card={c}
                left={c === FLAP ? Infinity : (usesLeft[c.id] ?? 0)}
                note={picked === c.id ? 'Picked' : c.power && foeCards.some((f) => f.kind === BEATS[c.kind]) ? `Beats ${BEATS[c.kind] === 'save' ? 'Save' : BEATS[c.kind] === 'plan' ? 'Plan' : 'Calm'}` : undefined}
                disabled={!canPick}
                onPlay={() => pick(c.id)}
              />
            ))}
          </div>
          <BattleChat friendshipId={friendshipId} matchId={match.id} />
          {canClaim && (
            <button
              type="button"
              onClick={() => finish(match.id, ids[me]).catch(() => toast.error('Could not claim the win. Check your connection.'))}
              className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground"
            >
              {name(foe)} went quiet. Claim the win
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!givingUp) return setGivingUp(true)
              leave(match.id).catch(() => toast.error('Could not leave. Check your connection.'))
            }}
            onBlur={() => setGivingUp(false)}
            className={cn('mt-4 h-11 w-full text-sm font-semibold hover:text-foreground', givingUp ? 'text-destructive' : 'text-muted-foreground')}
          >
            {givingUp ? `Tap again to give up (${name(foe)} wins)` : 'Give up'}
          </button>
        </>
      )}
    </BattleScreen>
  )
}

