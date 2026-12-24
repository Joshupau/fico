'use client'

// The endless tower, reached from its building on the Map. Floor after floor, each harder than the last;
// three tries a day on a day something was logged; every fifth floor a guardian that saves the spot. The
// board inside shows pet names and highest floors only. Rules in utils/tower.ts, server in fico-api
// migration 0097, data in queries/user/friends/tower.ts.

import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { KindTag } from '@/components/pet/battle-card'
import { BattleView } from '@/components/pet/battle-view'
import { Deck } from '@/components/pet/deck'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelPet } from '@/components/pet/pixel-pet'
import { RoomScene } from '@/components/pet/room-scene'
import { usePetGame } from '@/hooks/use-pet-game'
import { cardFor, useSocialSync } from '@/hooks/use-social-sync'
import { requestTune } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { climbFloor, endTry, markTryStart, saveTowerWin, startTry, towerError, useRefreshTower, useTowerBoard, useTowerState, type TowerRow, type TowerScope, type TowerState } from '@/queries/user/friends/tower'
import { useBattleHand } from '@/store/battle-store'
import { validHand } from '@/utils/battle'
import type { PetState } from '@/utils/pet'
import { GUARD_EVERY, MAX_RUN, TOWER_TRIES, floorFoe, restHp } from '@/utils/tower'

const today = () => format(new Date(), 'yyyy-MM-dd')
const box = 'game-window p-4'

export default function TowerPage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Endless tower" title="The tower">
      <Gate game={game}>{(state) => <Tower state={state} loggedToday={game.facts.loggedDays.includes(today())} />}</Gate>
    </Shell>
  )
}

interface Try {
  id: string
  start: number
  floor: number
  hp?: number
}

function Tower({ state, loggedToday }: { state: PetState; loggedToday: boolean }) {
  const queryClient = useQueryClient()
  const here = useLocation().pathname === '/pet/tower'
  const refresh = useRefreshTower()
  const tower = useTowerState(state.level)
  const { hand: saved, setHand } = useBattleHand()
  const hand = validHand(saved, state)
  const [run, setRun] = useState<Try | null>(null)
  const [starting, setStarting] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  // Floors are counted one after another, so each climb waits for the one before.
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => (run && here ? requestTune('battle') : undefined), [run, here])

  const t = tower.data
  const nextFloor = t?.start ?? 1
  const foe = floorFoe(nextFloor)
  const name = state.name || 'Fico'

  const begin = async () => {
    if (starting) return
    setStarting(true)
    setNote(null)
    try {
      const r = await startTry()
      markTryStart()
      setRun({ id: r.id, start: r.start, floor: r.start })
    } catch (e) {
      toast.error(towerError(e))
      refresh()
    } finally {
      setStarting(false)
    }
  }
  const finish = (line?: string) => {
    const done = run
    setRun(null)
    if (line) setNote(line)
    chain.current = chain.current.then(() => (done ? endTry(done.id) : undefined)).catch(() => undefined).finally(refresh)
  }

  if (run) {
    const floorFoeNow = floorFoe(run.floor)
    return (
      <div>
        <BattleView
          key={run.floor}
          monster={floorFoeNow}
          hand={hand}
          state={state}
          loggedToday={loggedToday}
          prizeXp={0}
          climb={{
            floor: run.floor,
            label: `Floor ${run.floor}${floorFoeNow.guard ? ' \u00b7 Guardian' : ''} \u00b7 ${run.floor - run.start + 1} of ${MAX_RUN} this try`,
            hp: run.hp,
            onNext: (hpLeft, maxHp) => {
              const next = run.floor + 1
              if (next - run.start >= MAX_RUN) return finish(`${name} climbed ${MAX_RUN} floors in one try. That\u2019s the most a try can go.`)
              if (t && next > t.cap) return finish(`Floor ${next} is too high for level ${state.level} for now. Level up to climb on.`)
              setRun({ ...run, floor: next, hp: restHp(hpLeft, maxHp) })
            },
          }}
          onWin={() => {
            saveTowerWin(queryClient)
            const floor = run.floor
            chain.current = chain.current
              .then(() => climbFloor(run.id, floor, state.level))
              .catch((e) => {
                toast.error(towerError(e))
                setRun(null)
              })
          }}
          onAgain={() => finish()}
          onLeave={() => finish()}
        />
      </div>
    )
  }

  const tries = t?.triesLeft ?? 0
  return (
    <div className="grid gap-7">
      <section aria-label={`Next floor: ${nextFloor}`}>
        <RoomScene
          room="tower"
          state={state}
          lines={pipLines(t, state.name || 'Fico', nextFloor)}
          extra={<MonsterSprite id={foe.id} label={foe.name} className="absolute bottom-[34%] right-[3%] h-20 w-auto sm:h-24" />}
        />
        <div className={cn(box, 'mt-3')}>
          {tower.isLoading ? (
            <div className="h-40 animate-pulse" />
          ) : !t ? (
            <p className="text-sm text-muted-foreground">The tower needs you to be signed in and online.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat label="Best floor" value={t.best || '–'} />
                <Stat label="Next try starts" value={`Floor ${nextFloor}`} />
                <Stat label="Tries today" value={`${tries} of ${TOWER_TRIES}`} />
              </div>
              {note && <p className="mt-3 text-sm font-semibold text-foreground">{note}</p>}
              <div className="mt-4 flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-xl leading-tight text-foreground">
                  Floor {nextFloor}: {foe.name}
                  {foe.guard && <span className="ml-2 text-sm text-warning">Guardian</span>}
                </h2>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{foe.hp} HP</span>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
                Weak spot <KindTag kind={foe.weak} /> <span className="ml-1">Resists</span> <KindTag kind={foe.tough} />
              </p>
              <p className="mt-2 text-xs text-muted-foreground">Each floor has a new foe with a new weak spot, so pick cards that work on all of them.</p>
              <Deck hand={hand} setHand={setHand} player={state} foe={foe} className="mt-4" />
              <button type="button" disabled={!tries || starting} onClick={begin} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
                {starting ? 'Opening the door\u2026' : tries ? 'Climb' : t.loggedToday ? 'No tries left today' : 'Log something to climb'}
              </button>
              <p className="mt-3 text-xs text-muted-foreground">
                {t.loggedToday ? `You get ${TOWER_TRIES} tries on each day you log something.` : `Log anything today to get ${TOWER_TRIES} tries.`} A try goes up to {MAX_RUN} floors. HP carries from floor to floor, with some back on the stairs. Every {GUARD_EVERY}th floor is a guardian: beat it and your next try starts after it. Losing costs nothing.
              </p>
            </>
          )}
        </div>
      </section>
      <Board state={state} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="game-outline bg-card px-1 py-2">
      <p className="font-heading text-lg leading-tight text-foreground tabular-nums">{value}</p>
      <p className="text-[11px] font-semibold leading-tight text-muted-foreground">{label}</p>
    </div>
  )
}

const MEDAL: Record<number, string> = { 1: 'bg-gold text-white', 2: 'bg-[#9AA3AE] text-white', 3: 'bg-[#B0723A] text-white' }
const SCOPES: { value: TowerScope; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'friends', label: 'Friends' },
]

function Board({ state }: { state: PetState }) {
  // Keeps your pet card (name, look, level) up to date, so your row matches your pet.
  useSocialSync(state)
  const savedHand = useBattleHand((s) => s.hand)
  const [scope, setScope] = useState<TowerScope>('everyone')
  const mine = cardFor(state, savedHand)
  const board = useTowerBoard(scope, { petName: mine.petName || 'Fico', look: mine.look, wearing: mine.wearing, level: mine.level })
  const rows = board.data ?? []
  return (
    <section aria-labelledby="tower-board-h">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-1">
        <h2 id="tower-board-h" className="font-heading text-lg font-semibold text-foreground">
          Highest floors
        </h2>
        <div role="group" aria-label="Who" className="inline-flex bg-secondary p-1">
          {SCOPES.map((o) => (
            <button key={o.value} type="button" aria-pressed={scope === o.value} onClick={() => setScope(o.value)} className={cn('px-4 py-1.5 text-sm font-semibold', scope === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      {board.isLoading ? (
        <div className="game-window mt-3 h-48 animate-pulse" />
      ) : !board.data ? (
        <p className={cn(box, 'mt-3 text-sm text-muted-foreground')}>The board needs you to be signed in and online.</p>
      ) : (
        <ul className="game-window mt-3 divide-y divide-border">
          {rows.map((r, i) => (
            <BoardRow key={r.isMe ? 'me' : `${r.petName}-${i}`} r={r} />
          ))}
          {rows.every((r) => r.isMe) && <li className="p-4 text-sm text-muted-foreground">{scope === 'friends' ? 'No friend has climbed yet.' : 'No one else has climbed yet. Be the first!'}</li>}
        </ul>
      )}
      <p className="mt-3 px-1 text-sm text-muted-foreground">Only pets show here: their name, look, level and highest floor. Never your money or your username.</p>
    </section>
  )
}

function BoardRow({ r }: { r: TowerRow }) {
  return (
    <li className={cn('flex items-center gap-3 p-3', r.isMe && 'bg-primary/5')} aria-label={`${r.rank ? `Place ${r.rank}` : 'Not ranked'}: ${r.isMe ? 'you, ' : ''}${r.petName}, level ${r.level}, floor ${r.floor}`}>
      <span className={cn('flex size-7 shrink-0 items-center justify-center font-heading text-sm font-bold tabular-nums', r.rank && MEDAL[r.rank] ? MEDAL[r.rank] : r.isMe ? 'text-primary' : 'text-muted-foreground')}>{r.rank ?? '–'}</span>
      <PixelPet piece={r.look} wear={r.wearing} spin={false} className="h-14 w-12 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate font-heading text-base font-bold text-foreground">{r.petName}</span>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {r.level}</span>
        </span>
        {r.isMe && <span className="block text-sm text-muted-foreground">{r.rank ? 'You' : 'You · hidden from Everyone'}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-heading text-xl font-bold leading-none text-foreground tabular-nums">{r.floor || '–'}</span>
        <span className="block text-xs text-muted-foreground">floor</span>
      </span>
    </li>
  )
}

/** Warden Pip at the tower door: tries and best floor, then the rules, one line at a time. */
function pipLines(t: TowerState | null | undefined, name: string, nextFloor: number): string[] {
  const first = !t
    ? `Halt, ${name}! The tower door only opens when you are signed in and online.`
    : !t.loggedToday
      ? `The door opens for climbers who logged something today, ${name}. Come back after you do.`
      : t.triesLeft
        ? `Floor ${nextFloor} is waiting, ${name}. You have ${t.triesLeft} ${t.triesLeft === 1 ? 'try' : 'tries'} left today.`
        : `No tries left today, ${name}. Rest up. The stairs will still be here tomorrow.`
  return [
    first,
    `Every ${GUARD_EVERY}th floor a guardian stands on the stairs. Beat it and your next climb starts above it.`,
    'Your HP comes with you up the stairs. You get a little back on each landing.',
    'Losing costs nothing here. Only your level makes the climb easier.',
  ]
}
