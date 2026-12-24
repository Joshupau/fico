'use client'

// The world: walk the pet through four small lands with the arrows on screen, the keyboard, or by tapping
// where to go. Houses open the money pages, monsters start a battle. Rules and maps are in utils/world.ts.

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { BattleScreen } from '@/components/pet/battle-screen'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PlantSprite } from '@/components/pet/page-sprites'
import { PixelPet, type PixelPiece } from '@/components/pet/pixel-pet'
import { BridgeSprite, EnvelopeSprite, NestSprite } from '@/components/pet/pixel-sprites'
import { SayBubble, WorldPlayers } from '@/components/pet/world-players'
import { SubTabs, TabPanel } from '@/components/pet/game-ui'
import { GuideList, MapTour } from '@/components/pet/guide'
import { SoundButtons } from '@/components/pet/sound-buttons'
import { TextBox } from '@/components/pet/text-box'
import { StableSprite, isRiding } from '@/components/pet/mount-art'
import { CampSprite, DenSprite, GateSprite, GroundLayer, HouseSprite, LairSprite, MiniMap, SignSprite, TowerSprite, isHouse } from '@/components/pet/world-art'
import { usePetGame } from '@/hooks/use-pet-game'
import { useLiveWorld, type Other } from '@/hooks/use-live-world'
import { useOneMapDevice } from '@/hooks/use-one-map-device'
import { useWorldFacts } from '@/hooks/use-world-facts'
import { Gate } from '@/ionic-pages/PetPage'
import { playSound, requestTune } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { PHRASES, joinFight, type Look } from '@/queries/user/world/live-world'
import { useBattleHand } from '@/store/battle-store'
import { useWorldStore } from '@/store/world-store'
import { useCelebrationStore } from '@/store/celebration-store'
import { MONSTERS, monsterById, monsterState, validHand } from '@/utils/battle'
import { bossById, bossState } from '@/utils/bosses'
import { dailyFoe, dailyState, dailyTalk, type DailyState } from '@/utils/daily-foe'
import { LANDS } from '@/utils/page-scenes'
import { nestStage } from '@/utils/pet-scene'
import type { PetState } from '@/utils/pet'
import { seasonFor } from '@/utils/seasons'
import { nextStep, thingById } from '@/utils/guides'
import { rideOf, rideStepMs } from '@/utils/mounts'
import { AREAS, PLACES, canStand, areaAt, sizeOf, spotBeside, whereIs, SEASON_START, THINGS, facing, isOpen, landInfo, pathTo, step, talk, tileAt, validSpot, wildFoe, type Dir, type PlaceId, type Spot, type Thing, type WorldFacts } from '@/utils/world'
import { TrailFollower, useTrail } from '@/components/pet/sub-pet-art'
import { StepDust, useSpringCamera, useStepTiming } from '@/components/pet/walker'

/** Size of a tile on screen, and how long one step takes. */
const TILE = 48
const STEP_MS = 170
const TURN: Record<Dir, number> = { down: 0, right: -Math.PI / 2, left: Math.PI / 2, up: Math.PI }
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }

/** Game pages that used to sit on Manage. The map is now their one way in. */
const PET_PAGES = [
  { name: 'Pet', href: '/pet', line: 'Level up, dress up and see your trophies.' },
  { name: 'Stats', href: '/pet/stats', line: 'HP, hits, block and speed, where each comes from, and your records.' },
  { name: 'Battle', href: '/pet/battle', line: 'Collect cards and beat the money monsters.' },
  { name: 'Trail', href: '/pet/milestones', line: 'Every level, the clothes on the way, and your streak.' },
  { name: 'Friends', href: '/pet/friends', line: 'See friends\u2019 pets, and invite one for a Friendship scarf.' },
  { name: 'Most active', href: '/pet/ranks', line: 'Who used Fico on the most days. No money shown.' },
  { name: 'With friends', href: '/together', line: 'Save together, or plan and split a trip.' },
]

export default function WorldPage() {
  const game = usePetGame()
  return (
    // The Map takes the whole screen, like a battle: no top bar, tabs, plus or chat button. The land
    // stretches into the room the buttons leave, so they stay under the thumb on any phone.
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <BattleScreen label="Map" fill>
          <Gate game={game}>{(state) => <World state={state} />}</Gate>
        </BattleScreen>
      </IonContent>
    </IonPage>
  )
}

type ListTab = 'land' | 'guide' | 'pet' | 'places' | 'lands'

function World({ state }: { state: PetState }) {
  const history = useHistory()
  const location = useLocation()
  const here = location.pathname === '/pet/world'
  const facts = useWorldFacts()
  // Another device of this account opened the Map: this one steps off until it takes it back.
  const { taken, claim } = useOneMapDevice(here)
  const takenRef = useRef(taken)
  takenRef.current = taken
  const saved = useWorldStore((s) => s.spot)
  const setSaved = useWorldStore((s) => s.setSpot)
  const [spot, setSpot] = useState<Spot>(() => validSpot(saved, state.level))
  /** A closed way out or a wild monster, said until the next step. */
  const [notice, setNotice] = useState<{ speaker: string; line: string } | null>(null)
  /** Places and lands, as a list over the map. */
  const [list, setList] = useState(false)
  const [listTab, setListTab] = useState<ListTab>('land')
  /** The first-time tour: once by itself, then again from the Guide tab. */
  const toured = useWorldStore((s) => s.toured)
  const setToured = useWorldStore((s) => s.setToured)
  const [touring, setTouring] = useState(false)
  /** A pop-up (like the Christmas sleigh gift) is open or waiting: the tour waits until it closes, so the two never cover each other. */
  const popUp = useCelebrationStore((st) => st.current !== null || st.queue.length > 0)

  // Other players, once the player has said yes to it.
  const online = useWorldStore((s) => s.online)
  const setOnline = useWorldStore((s) => s.setOnline)
  const [asking, setAsking] = useState(online === null)
  const [saying, setSaying] = useState(false)
  // The season land is walked alone for now: the shared Map only has rooms for the four lands.
  const live = useLiveWorld({ on: here && online === true && spot.land !== 'season', spot, stepMs: STEP_MS, handedOff: taken })
  const savedHand = useBattleHand((s) => s.hand)
  const [joining, setJoining] = useState(false)

  const at = useRef(spot)
  const held = useRef<Dir | null>(null)
  const route = useRef<Dir[]>([])
  const timer = useRef(0)
  const level = useRef(state.level)
  level.current = state.level
  const beaten = useRef(state.beaten)
  beaten.current = state.beaten
  const wild = useRef(0)
  // Riding a mount makes every step quicker (utils/mounts.ts).
  const stepMs = rideStepMs(STEP_MS, rideOf(state.drawn))
  const pace = useRef(stepMs)
  pace.current = stepMs
  const keepNotice = useRef(0)

  // One step, then the next: the one held down, or the next one of a tapped walk.
  const go = useCallback((dir: Dir) => {
    const move = step(at.current, dir, level.current)
    const turned = at.current.dir !== dir
    at.current = move.to
    setSpot(move.to)
    // A new place's name stays up for a few steps, so it can be read while walking on.
    if (move.type === 'closed') setNotice({ speaker: 'Closed', line: `${landInfo(move.land).name} opens at level ${landInfo(move.land).from}.` })
    else if (--keepNotice.current <= 0) setNotice(null)
    if (move.type === 'walk') playSound('step')
    else if (move.type === 'travel') playSound('travel')
    else if (turned || move.type === 'closed') playSound('bump')
    if (move.type === 'travel') route.current = []
    // A part of the big land walked into for the first time: say its name.
    const area = move.type === 'walk' || move.type === 'travel' ? areaAt(move.to.land, move.to.x, move.to.y) : null
    const world = useWorldStore.getState()
    if (area && !world.found.includes(`${area.land}-${area.id}`)) {
      world.find(`${area.land}-${area.id}`)
      const of = AREAS.filter((a) => a.land === area.land)
      const known = of.filter((a) => a.id === area.id || world.found.includes(`${a.land}-${a.id}`)).length
      playSound('find')
      keepNotice.current = 8
      setNotice({ speaker: 'New place!', line: `${area.name}. ${known} of ${of.length} places in ${landInfo(area.land).name} found.` })
    }
    // Tall grass: now and then a monster already beaten here jumps out, for a rematch and a loot roll.
    const foe = move.type === 'walk' && tileAt(move.to.land, move.to.x, move.to.y) === 'w' ? wildFoe(move.to.land, beaten.current, Math.random()) : null
    if (foe) {
      held.current = null
      route.current = []
      playSound('find')
      setNotice({ speaker: 'Wild!', line: `A wild ${monsterById(foe)!.name} jumps out of the tall grass!` })
      wild.current = window.setTimeout(() => history.push(`/pet/battle?fight=${foe}&wild=1`), 900)
      timer.current = window.setTimeout(() => (timer.current = 0), 900)
      return
    }
    timer.current = window.setTimeout(() => {
      timer.current = 0
      const next = held.current ?? route.current.shift()
      if (next) go(next)
    }, pace.current)
  }, [history])
  const press = useCallback(
    (dir: Dir) => {
      if (takenRef.current) return
      held.current = dir
      route.current = []
      if (!timer.current) go(dir)
    },
    [go]
  )
  const release = useCallback((dir?: Dir) => {
    if (!dir || held.current === dir) held.current = null
  }, [])
  const walkTo = (x: number, y: number) => {
    if (taken) return
    const path = pathTo(at.current, x, y)
    if (!path) return playSound('bump')
    held.current = null
    route.current = path
    if (!timer.current && path.length) go(route.current.shift()!)
  }

  const found = useWorldStore((s) => s.found)
  /** From the mini map: walk to the sign of an area, or its middle when it has none. */
  const walkToArea = (id: string) => {
    const a = AREAS.find((x) => x.land === at.current.land && x.id === id)
    if (!a) return
    setList(false)
    const sign = THINGS.find((t) => t.land === a.land && t.kind === 'sign' && areaAt(t.land, t.x, t.y) === a)
    if (sign) return walkTo(sign.x, sign.y)
    for (let r = 0; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (pathTo(at.current, a.x + (a.w >> 1) + dx, a.y + (a.h >> 1) + dy)) return walkTo(a.x + (a.w >> 1) + dx, a.y + (a.h >> 1) + dy)
  }

  /** Take the pet straight to a monster, boss or place: from "Show on map" on the Battle page, the list below the mini map, a guide or the next step. */
  const goTo = useCallback(
    (id: string) => {
      const t = whereIs(id) ?? thingById(id)
      const to = t && spotBeside(t)
      if (!t || !to) return
      held.current = null
      route.current = []
      setList(false)
      if (!isOpen(t.land, level.current)) {
        setNotice({ speaker: 'Not yet', line: `That one is in ${landInfo(t.land).name}, which opens at level ${landInfo(t.land).from}.` })
        return
      }
      at.current = to
      setSpot(to)
      playSound('travel')
      const name = monsterById(id)?.name ?? bossById(id)?.name ?? (t.kind === 'place' ? `The ${PLACES[t.id as PlaceId].name}` : t.kind === 'daily' ? 'The monster of the day' : t.kind === 'gate' ? 'The Season Gate' : 'It')
      const area = areaAt(to.land, to.x, to.y)
      if (area) useWorldStore.getState().find(`${area.land}-${area.id}`)
      keepNotice.current = 4
      setNotice({ speaker: 'Found it', line: `${name} is right in front of you${area ? `, in ${area.name}` : ''}.` })
    },
    []
  )
  const goParam = here ? new URLSearchParams(location.search).get('go') : null
  useEffect(() => {
    if (!goParam || takenRef.current) return
    goTo(goParam)
    history.replace('/pet/world')
  }, [goParam, goTo, history])

  useEffect(() => setSaved(spot), [spot, setSaved])
  useEffect(() => {
    if (!taken) return
    held.current = null
    route.current = []
  }, [taken])
  // Ionic keeps this page mounted under the one that opens: stop walking and stop the tune then.
  useEffect(() => {
    if (!here) return
    const stopTune = requestTune('map')
    const stop = () => {
      held.current = null
      route.current = []
    }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      stopTune()
      stop()
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [here])
  useEffect(() => () => {
    clearTimeout(timer.current)
    clearTimeout(wild.current)
  }, [])

  const thing = facing(spot)
  const daily = dailyFoe(format(new Date(), 'yyyy-MM-dd'), state.level)
  const dailyNow = dailyState(state.dayCounted, state.dailyToday)
  const says: ReturnType<typeof talk> | null = thing?.kind === 'daily' ? dailyTalk(daily, dailyNow) : thing ? talk(thing, facts, state.beaten, state.earned, state.bosses) : null
  // Nothing in front of the pet: the text box says where to go next, and the big button goes there.
  const next = thing ? null : nextStep(state)
  const act = () => {
    if (taken) return
    if (next) {
      playSound('open')
      if (next.thing) goTo(next.thing)
      else if (next.href) history.push(next.href)
      return
    }
    if (!says?.action) return
    if (says.action.travel) {
      held.current = null
      route.current = []
      at.current = SEASON_START
      setSpot(SEASON_START)
      setNotice(null)
      playSound('travel')
      return
    }
    playSound('open')
    history.push(says.action.href ?? (says.action.boss ? `/pet/battle?boss=${says.action.boss}` : `/pet/battle?fight=${says.action.fight}`))
  }
  const together = online && live.status === 'on' && thing?.kind === 'boss' && thing.land !== 'season' ? thing.id : null
  const waiting = live.parties.find((p) => p.boss === together)?.count ?? 0
  const fightTogether = () => {
    if (!together || joining) return
    playSound('open')
    setJoining(true)
    joinFight(together, { name: state.name, look: state.look, wearing: state.drawn, level: state.level, hand: validHand(savedHand, state), leftTurn: null })
      .then((id) => {
        live.partyNews()
        history.push(`/pet/team?fight=${id}`)
      })
      .catch(() => toast.error('Could not join the party. Check your connection and try again.'))
      .finally(() => setJoining(false))
  }
  const party = live.parties[0]
  const idle = party ? `${party.count === 1 ? 'A player waits' : `${party.count} players wait`} at ${bossById(party.boss)?.name}. Walk up to join them!` : (next?.line ?? `${state.name || 'Fico'} looks around. Walk up to something.`)
  const actRef = useRef(act)
  actRef.current = act

  useEffect(() => {
    if (!here) return
    const typing = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey || !!document.querySelector('[role=dialog][data-state=open]') || (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]')
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      const dir = KEYS[e.key]
      if (dir) {
        e.preventDefault()
        if (!e.repeat) press(dir)
      } else if (e.key === 'Enter' && !(e.target as HTMLElement)?.closest?.('button, a')) actRef.current()
    }
    const up = (e: KeyboardEvent) => KEYS[e.key] && release(KEYS[e.key])
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [here, press, release])

  useEffect(() => {
    if (!list) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setList(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [list])

  const land = landInfo(spot.land)
  // This land's boss first, then its monsters in the order they are met.
  const bossSet = new Set(state.bosses.map((x) => `boss:${x}`))
  const foes = THINGS.filter((t) => t.land === spot.land && (t.kind === 'boss' || t.kind === 'monster'))
    .sort((a, b) => +(b.kind === 'boss') - +(a.kind === 'boss'))
    .map((t) => {
      if (t.kind === 'boss') {
        const b = bossById(t.id)!
        const s = bossState(b, state.beaten, bossSet)
        const line = s === 'asleep' ? `Asleep. Beat ${monsterById(b.after)!.name} to wake it.` : s === 'awake' ? 'Awake and ready to fight!' : 'Beaten. Fight it again for loot.'
        return { id: t.id, x: t.x, y: t.y, boss: true, hidden: s === 'asleep', done: s === 'beaten', title: s === 'asleep' ? 'Sleeping boss' : b.name, line }
      }
      const m = monsterById(t.id)!
      const s = monsterState(m.id, state.beaten)
      const first = MONSTERS.find((x) => monsterState(x.id, state.beaten) === 'next')
      const line = s === 'beaten' ? 'Beaten. Battle again any time.' : s === 'next' ? 'Your next battle!' : `Beat ${first?.name ?? 'the others'} first.`
      return { id: t.id, x: t.x, y: t.y, boss: false, hidden: s === 'ahead', done: s === 'beaten', title: s === 'ahead' ? '???' : m.name, line }
    })
  const area = areaAt(spot.land, spot.x, spot.y)
  const areaName = area && found.includes(`${area.land}-${area.id}`) ? area.name : null
  const name = state.name || 'Fico'
  const leave = () => {
    playSound('back')
    if (history.length > 1) history.goBack()
    else history.replace('/pet')
  }
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <button type="button" onClick={leave} className="game-outline h-11 shrink-0 bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <span aria-hidden="true">◀{'\uFE0E'} </span>Leave
        </button>
        <h1 className="min-w-0 flex-1 truncate font-heading text-lg leading-tight sm:text-xl text-foreground">
          {land.name}
          {areaName && <span className="block truncate font-sans text-xs font-normal text-muted-foreground">{areaName}</span>}
        </h1>
        <button
          type="button"
          aria-pressed={!!online}
          onClick={() => (online ? setOnline(false) : setAsking(true))}
          aria-label={online ? `Online${live.status === 'on' ? `, ${live.others.length} other players here` : ''}. Go offline` : 'Go online'}
          className="flex h-11 shrink-0 items-center gap-1.5 border-2 border-(--ink) bg-card px-2.5 text-xs font-semibold tabular-nums text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true" className={cn('size-2', live.status === 'on' ? 'bg-success' : online ? 'bg-gold' : 'bg-muted-foreground')} />
          {live.status === 'on' ? live.others.length + 1 : ''}
          <span className={cn(live.status === 'on' && 'max-sm:hidden')}>{!online ? 'Offline' : live.status === 'on' ? 'here' : live.status === 'lost' ? 'Retrying' : 'Joining'}</span>
        </button>
        <button type="button" aria-expanded={list} onClick={() => setList(!list)} className={cn('h-11 shrink-0 border-2 border-(--ink) px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', list ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground')}>
          Places
        </button>
        <SoundButtons className="max-sm:hidden" />
      </div>

      <Scene key={spot.land} spot={spot} stepMs={stepMs} state={state} facts={facts} onTile={walkTo} others={live.others} parties={live.parties} mySay={live.mySay} />

      {/* One height for every line, so the buttons below stay under the thumb. */}
      {saying && live.status === 'on' ? (
        <div role="group" aria-label="Say something" className="mt-3 grid min-h-[6.75rem] shrink-0 grid-cols-2 gap-2">
          {PHRASES.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                playSound('select')
                live.say(i)
                setSaying(false)
              }}
              className="min-h-11 border-2 border-(--ink) bg-card px-2 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {p}
            </button>
          ))}
        </div>
      ) : (
        <TextBox
          key={notice?.line ?? thing?.id ?? idle}
          speaker={notice ? notice.speaker : (says?.title ?? (party ? undefined : 'Where to next'))}
          pages={[notice?.line ?? says?.line ?? idle]}
          className="mt-3 min-h-[6.75rem] shrink-0"
        />
      )}

      <div className="mt-3 flex shrink-0 items-center justify-between gap-4">
        <Pad onPress={press} onRelease={release} />
        <div className="grid min-w-0 flex-1 justify-items-center gap-2">
          <button type="button" onClick={act} disabled={!says?.action && !next} className="h-14 w-full max-w-60 truncate bg-primary px-3 text-base font-semibold text-primary-foreground disabled:opacity-40">
            {says?.action?.label ?? next?.label ?? 'Nothing here'}
          </button>
          {together ? (
            <button type="button" disabled={joining} onClick={fightTogether} className="h-11 w-full max-w-60 truncate border-2 border-(--ink) bg-gold/20 px-3 text-sm font-semibold text-foreground disabled:opacity-50">
              {waiting ? `Join ${waiting} waiting here` : 'Fight together'}
            </button>
          ) : live.status === 'on' ? (
            <button type="button" aria-expanded={saying} onClick={() => setSaying(!saying)} className="h-11 w-full max-w-60 border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground">
              {saying ? 'Never mind' : 'Say something'}
            </button>
          ) : (
            <>
          <p className="text-center text-xs text-muted-foreground max-lg:hidden">Arrow keys to walk, Enter to open</p>
          <p className="text-center text-xs text-muted-foreground lg:hidden">Or tap the map to walk there</p>
            </>
          )}
        </div>
      </div>

      {asking && !list && (
        <section aria-label="Walk with others" className="game-window absolute inset-x-2 top-20 z-10 p-4">
          <h2 className="font-heading text-xl leading-tight text-foreground">Walk with other players?</h2>
          <p className="mt-2 text-sm text-foreground">See everyone else on the Map and fight bosses together.</p>
          <p className="mt-2 text-sm text-muted-foreground">They see your pet&rsquo;s name, look and level while you&rsquo;re here. Never your username or anything about your money.</p>
          <button
            type="button"
            onClick={() => {
              playSound('open')
              setOnline(true)
              setAsking(false)
            }}
            className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground"
          >
            Go online
          </button>
          <button
            type="button"
            onClick={() => {
              setOnline(false)
              setAsking(false)
            }}
            className="mt-2 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Walk alone
          </button>
        </section>
      )}

      {(touring || (!toured && online !== null)) && !asking && !list && !taken && !popUp && (
        <MapTour
          onDone={() => {
            setToured(true)
            setTouring(false)
          }}
        />
      )}

      {taken && (
        <section role="alertdialog" aria-labelledby="map-taken-h" className="absolute inset-0 z-20 grid place-items-center bg-background/90 p-4">
          <div className="game-window w-full max-w-sm p-5 text-center">
            <h2 id="map-taken-h" className="font-heading text-xl leading-tight text-foreground">
              Map open on another device
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{name} can only walk in one place at a time, so this screen stepped off the map.</p>
            <button type="button" autoFocus onClick={claim} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
              Play here instead
            </button>
            <button type="button" onClick={leave} className="mt-2 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
              Leave the map
            </button>
          </div>
        </section>
      )}

      {list && (
        <section aria-label="Places and lands" className="absolute inset-x-0 bottom-0 top-14 z-10 overflow-y-auto overscroll-contain border-2 border-(--ink) bg-background p-3">
          <SoundButtons className="mb-3 sm:hidden" />
          <SubTabs
            label="Map menu"
            tabs={[
              { value: 'land', label: 'Here', badge: foes.length || undefined },
              { value: 'guide', label: 'Guide' },
              { value: 'pet', label: 'Pet' },
              { value: 'places', label: 'Places' },
              { value: 'lands', label: 'Lands' },
            ]}
            value={listTab}
            onChange={setListTab}
            className="mb-2"
          />
          {listTab === 'land' && (
          <TabPanel value="land">
          {spot.land !== 'season' && (
            <>
              <h2 className="px-1 font-heading text-lg text-foreground">Map of {land.name}</h2>
              <p className="mt-1 px-1 text-xs text-muted-foreground">
                {AREAS.filter((a) => a.land === spot.land && found.includes(`${a.land}-${a.id}`)).length} of {AREAS.filter((a) => a.land === spot.land).length} places found. Tap one to walk there.
              </p>
              <div className="mx-auto mt-2 max-w-xl">
                <MiniMap spot={spot} found={found} onArea={walkToArea} marks={foes.map((f) => ({ id: f.id, x: f.x, y: f.y, boss: f.boss, hidden: f.hidden, done: f.done, label: `Go to ${f.title}` }))} onMark={goTo} />
              </div>
            </>
          )}
          {foes.length > 0 && (
            <>
              <h2 className={cn('px-1 font-heading text-lg text-foreground', spot.land !== 'season' && 'mt-6')}>Boss and monsters here</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {foes.map((f) => (
                  <li key={f.id} className="flex min-h-14 items-center gap-3 border border-border bg-card px-3 py-2 rounded-2xl">
                    <MonsterSprite id={f.id} hidden={f.hidden} still className="h-9 w-12 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">
                        {f.title}
                        {f.boss && <span className="ml-1.5 border border-(--ink) bg-gold/30 px-1 text-[10px] font-bold uppercase">Boss</span>}
                      </span>
                      <span className="block text-xs text-muted-foreground">{f.line}</span>
                    </span>
                    <button type="button" onClick={() => goTo(f.id)} className="h-10 shrink-0 border-2 border-(--ink) bg-primary px-3 text-sm font-semibold text-primary-foreground">
                      Go
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {spot.land === 'season' && !foes.length && <p className="px-1 text-sm text-muted-foreground">Nothing to fight here right now.</p>}
          </TabPanel>
          )}
          {listTab === 'guide' && (
          <TabPanel value="guide">
            <GuideList
              onShow={goTo}
              onTour={() => {
                setList(false)
                setTouring(true)
              }}
            />
          </TabPanel>
          )}
          {listTab === 'pet' && (
          <TabPanel value="pet">
          <h2 className="px-1 font-heading text-lg text-foreground">Your pet</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {PET_PAGES.map((p) => (
              <li key={p.href}>
                <Link to={p.href} className="flex min-h-14 flex-col justify-center border border-border bg-card px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl">
                  <span className="text-sm font-semibold text-foreground">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.line}</span>
                </Link>
              </li>
            ))}
          </ul>
          </TabPanel>
          )}
          {listTab === 'places' && (
          <TabPanel value="places">
          <h2 className="px-1 font-heading text-lg text-foreground">Places</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {(Object.keys(PLACES) as PlaceId[]).map((id) => (
              <li key={id}>
                <Link to={PLACES[id].href} className="flex min-h-14 flex-col justify-center border border-border bg-card px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl">
                  <span className="text-sm font-semibold text-foreground">
                    {PLACES[id].name} <span className="font-normal text-muted-foreground">· {PLACES[id].page}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{PLACES[id].line(facts)}</span>
                </Link>
              </li>
            ))}
          </ul>
          </TabPanel>
          )}
          {listTab === 'lands' && (
          <TabPanel value="lands">
          <h2 className="px-1 font-heading text-lg text-foreground">Lands</h2>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LANDS.map((l) => (
              <li key={l.id} className={cn('border border-border px-3 py-2 text-sm rounded-2xl', isOpen(l.id, state.level) ? 'bg-card text-foreground' : 'bg-secondary text-muted-foreground')}>
                <span className="block font-semibold">{l.name}</span>
                <span className="text-xs text-muted-foreground">{l.id === spot.land ? `${name} is here` : isOpen(l.id, state.level) ? 'Open' : `Opens at level ${l.from}`}</span>
              </li>
            ))}
            <li className="border border-border bg-card px-3 py-2 text-sm text-foreground rounded-2xl">
              <span className="block font-semibold">{seasonFor().name}</span>
              <span className="text-xs text-muted-foreground">{spot.land === 'season' ? `${name} is here` : 'This month, through the Season Gate'}</span>
            </li>
          </ul>
          </TabPanel>
          )}
        </section>
      )}
    </div>
  )
}

/** The land under a camera that follows the pet and stops at the edges. */
function Scene({ spot, stepMs, state, facts, onTile, others, parties, mySay }: { spot: Spot; stepMs: number; state: PetState; facts: WorldFacts; onTile: (x: number, y: number) => void; others: Other[]; parties: Look['parties']; mySay: string | null }) {
  const view = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = view.current!
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const W = sizeOf(spot.land).w * TILE
  const H = sizeOf(spot.land).h * TILE
  const cam = (pos: number, room: number, full: number) => (room >= full ? (room - full) / 2 : Math.min(0, Math.max(room - full, room / 2 - (pos + 0.5) * TILE)))
  const cx = size ? cam(spot.x, size.w, W) : 0
  const cy = size ? cam(spot.y, size.h, H) : 0
  const slide = 'world-slide'
  const trail = useTrail(spot, (x, y) => canStand(spot.land, x, y), spot.land)
  const world = useRef<HTMLDivElement>(null)
  useSpringCamera(world, cx, cy, `${spot.land}|${size ? 1 : 0}`)
  const timing = useStepTiming(spot.x, spot.y, stepMs)
  const riding = isRiding(state.drawn)
  return (
    <div
      ref={view}
      role="img"
      aria-label={`${landInfo(spot.land).name}. ${state.name || 'Fico'} is walking here. All the houses are listed under the Places button.`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        onTile(Math.floor((e.clientX - r.left - e.currentTarget.clientLeft - cx) / TILE), Math.floor((e.clientY - r.top - e.currentTarget.clientTop - cy) / TILE))
      }}
      className="relative min-h-40 flex-1 cursor-pointer touch-manipulation overflow-hidden border-2 border-(--ink) bg-[#1B2A41]"
    >
      {size && (
        <div ref={world} style={{ position: 'absolute', width: W, height: H }}>
          <GroundLayer land={spot.land} />
          <Things land={spot.land} facts={facts} beaten={state.beaten} earned={state.earned} bosses={state.bosses} parties={parties} dailySprite={dailyFoe(format(new Date(), 'yyyy-MM-dd'), state.level).monster.sprite!} dailyNow={dailyState(state.dayCounted, state.dailyToday)} />
          <WorldPlayers others={others} land={spot.land} tile={TILE} stepMs={STEP_MS} turn={TURN} />
          <TrailFollower wear={state.drawn} trail={trail} tile={TILE} stepMs={stepMs} />
          <StepDust x={spot.x} y={spot.y} tile={TILE} dir={spot.dir} big={riding} />
          <div className={slide} style={{ position: 'absolute', zIndex: spot.y * 2 + 3, width: TILE, height: TILE, transform: `translate(${spot.x * TILE}px, ${spot.y * TILE}px)`, ...timing }}>
            <div className={cn('absolute bottom-0', riding ? '-left-12 h-36 w-36' : '-left-2 h-20 w-16')}>
              <PixelPet ride piece={state.look} wear={state.drawn} spin={false} facing={TURN[spot.dir]} step={`${spot.land}:${spot.x},${spot.y}`} stepMs={stepMs} className="h-full w-full" />
            </div>
            {mySay && (
              <span className="absolute bottom-16 left-1/2">
                <SayBubble text={mySay} />
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const Things = memo(function Things({ land, facts, beaten, earned, bosses, parties, dailySprite, dailyNow }: { land: Spot['land']; facts: WorldFacts; beaten: string[]; earned: Set<string>; bosses: string[]; parties: Look['parties']; dailySprite: string; dailyNow: DailyState }) {
  return (
    <>
      {THINGS.filter((t) => t.land === land).map((t) => (
        <div key={t.id} className="absolute flex items-end justify-center" style={{ left: t.x * TILE, top: t.y * TILE, width: t.w * TILE, height: t.h * TILE, zIndex: (t.y + t.h - 1) * 2 + 2 }}>
          <ThingArt t={t} facts={facts} beaten={beaten} earned={earned} bosses={bosses} daily={{ sprite: dailySprite, state: dailyNow }} />
          {t.kind === 'boss' && parties.some((p) => p.boss === t.id) && (
            <span className="absolute left-1/2 top-full z-10 -translate-x-1/2 whitespace-nowrap border-2 border-[#0B1020] bg-[#F0A630] px-1.5 text-[11px] font-bold leading-4 text-[#0B1020]">Party {parties.find((p) => p.boss === t.id)!.count}/4</span>
          )}
        </div>
      ))}
    </>
  )
})

/** Today's monster of the day: which look it wears and whether it is awake. */
type DailyLook = { sprite: string; state: DailyState }

function ThingArt({ t, facts, beaten, earned, bosses, daily }: { t: Thing; facts: WorldFacts; beaten: string[]; earned: Set<string>; bosses: string[]; daily: DailyLook }): ReactNode {
  if (t.kind === 'daily')
    return (
      <span className="relative flex flex-col items-center">
        {daily.state === 'awake' && <span className="game-bob absolute -top-7 z-10 border-2 border-(--ink) bg-[#F0A630] px-1.5 font-heading text-base leading-tight text-[#0B1020]">{'\u2605'}</span>}
        {daily.state === 'asleep' && <span className="absolute -top-6 right-0 z-10 font-heading text-base leading-tight text-white [text-shadow:1px_1px_0_#0B1020]">z z</span>}
        {daily.state === 'done' && <span className="absolute -top-6 z-10 border-2 border-(--ink) bg-white px-1 font-heading text-sm leading-tight text-success">{'\u2713'}</span>}
        <MonsterSprite id={daily.sprite} label="Monster of the day" className={cn('h-16 w-auto max-w-none', daily.state === 'awake' ? 'drop-shadow-[0_0_5px_#F0A630]' : 'opacity-70')} />
      </span>
    )
  if (t.kind === 'boss') {
    const s = bossState(bossById(t.id)!, beaten, new Set(bosses.map((id) => `boss:${id}`)))
    return (
      <span className="relative flex flex-col items-center">
        {s === 'awake' && <span className="game-bob absolute -top-8 z-10 border-2 border-(--ink) bg-white px-1.5 font-heading text-base leading-tight text-[#B3261E]">!!</span>}
        {s === 'asleep' && <span className="absolute -top-6 right-0 z-10 font-heading text-base leading-tight text-white [text-shadow:1px_1px_0_#0B1020]">z z</span>}
        <MonsterSprite id={t.id} hidden={s === 'asleep'} className={cn('-mb-1 h-24 w-auto max-w-none', s === 'asleep' && 'opacity-70')} />
      </span>
    )
  }
  if (t.kind === 'sign') return <SignSprite className="h-11 w-auto" />
  if (t.kind === 'gate') return <GateSprite className="-mb-1 h-16 w-auto max-w-none" />
  if (t.kind === 'trophy')
    return (
      <span className="flex flex-col items-center">
        <PixelPet piece={t.id as PixelPiece} locked={!earned.has(t.id)} spin={earned.has(t.id)} className="h-11 w-12" />
        <span className="-mt-1 h-3 w-11 border-2 border-(--ink) bg-[#C9D4E3]" />
      </span>
    )
  if (t.kind === 'monster') {
    const s = monsterState(t.id, beaten)
    return (
      <span className="relative flex flex-col items-center">
        {s === 'next' && <span className="game-bob absolute -top-6 border-2 border-(--ink) bg-white px-1.5 font-heading text-base leading-tight text-[#B3261E]">!</span>}
        <MonsterSprite id={t.id} hidden={s === 'ahead'} className={cn('h-14 w-auto max-w-none', s === 'ahead' && 'opacity-60')} />
      </span>
    )
  }
  const id = t.id as PlaceId
  if (id === 'camp') return <CampSprite className="h-24 w-auto" />
  if (id === 'den') return <DenSprite className="h-24 w-auto" />
  if (id === 'stable') return <StableSprite className="h-24 w-auto" />
  if (id === 'lair') return <LairSprite className="h-24 w-auto" />
  if (id === 'tower') return <TowerSprite className="-mb-1 h-36 w-auto max-w-none" />
  if (isHouse(id))
    return (
      <span className="relative">
        <HouseSprite kind={id} className="h-36 w-36" />
        {id === 'post' && !!facts.billsDue && (
          <span className="absolute -right-1 bottom-0 flex items-center gap-1">
            <EnvelopeSprite state="soon" className="h-8 w-auto" />
          </span>
        )}
      </span>
    )
  if (id === 'garden')
    return (
      <span className="flex h-full w-full items-end justify-around border-4 border-[#8A5423] bg-[#B5682A] pb-1">
        {(facts.plants ?? []).slice(0, 3).map((p, i) => (
          <PlantSprite key={i} growth={p.growth} type={p.type} className="h-16 w-10" />
        ))}
      </span>
    )
  if (id === 'nest') return <NestSprite pct={facts.goalPct ?? 0} stage={nestStage(facts.goalPct ?? 0)} reached={false} className="mb-2 w-24" />
  return <BridgeSprite pct={facts.debtPct ?? 0} settled={facts.debts === 0} className="mb-2 w-36" />
}

/** Four arrows to hold down. */
export function Pad({ onPress, onRelease }: { onPress: (d: Dir) => void; onRelease: (d?: Dir) => void }) {
  const arrow = (dir: Dir, mark: string, place: string) => (
    <button
      type="button"
      aria-label={`Walk ${dir}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onPress(dir)
      }}
      onPointerUp={() => onRelease(dir)}
      onPointerCancel={() => onRelease(dir)}
      onLostPointerCapture={() => onRelease(dir)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // Keyboard and screen reader presses: one step. A finger already walked on the way down.
        if (e.detail !== 0) return
        onPress(dir)
        onRelease(dir)
      }}
      className={cn('game-outline grid size-12 touch-none select-none place-items-center bg-card text-lg text-foreground active:bg-primary active:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', place)}
    >
      <span aria-hidden="true">{mark}</span>
    </button>
  )
  return (
    <div role="group" aria-label="Walk" className="grid shrink-0 grid-cols-3 gap-1 [-webkit-touch-callout:none]">
      {arrow('up', '▲', 'col-start-2 row-start-1')}
      {arrow('left', '◀\uFE0E', 'col-start-1 row-start-2')}
      {arrow('right', '▶\uFE0E', 'col-start-3 row-start-2')}
      {arrow('down', '▼', 'col-start-2 row-start-2')}
    </div>
  )
}
