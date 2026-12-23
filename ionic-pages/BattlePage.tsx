'use client'

// Card battles: pick a monster, choose four cards, fight. Rules in utils/battle.ts.

import { useEffect, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { BookCard, KindTag } from '@/components/pet/battle-card'
import { BattleView } from '@/components/pet/battle-view'
import { FieldArt } from '@/components/pet/home-field'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { usePetGame } from '@/hooks/use-pet-game'
import { SoundButtons } from '@/components/pet/sound-buttons'
import { requestTune } from '@/lib/sound'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { useBattleHand } from '@/store/battle-store'
import { CARDS, FED_BONUS, HAND_SIZE, MONSTERS, monsterById, monsterState, ownsCard, petMaxHp, validHand, winRewards } from '@/utils/battle'
import { BOSSES, bossById, bossRewards, bossState } from '@/utils/bosses'
import { dropLine, rollDrop } from '@/utils/loot'
import { PET_COLORS, XP_PER_BOSS } from '@/utils/pet'
import type { PetRow, PetState } from '@/utils/pet'
import { skyFor } from '@/utils/pet-scene'
import { cn } from '@/lib/utils'

const today = () => format(new Date(), 'yyyy-MM-dd')

export default function BattlePage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Cards and monsters" title="Battle">
      <Gate game={game}>{(state) => <Arena state={state} loggedToday={game.facts.loggedDays.includes(today())} />}</Gate>
    </Shell>
  )
}

function Arena({ state, loggedToday }: { state: PetState; loggedToday: boolean }) {
  const queryClient = useQueryClient()
  const { hand: saved, setHand } = useBattleHand()
  const hand = validHand(saved, state)
  const nextUp = MONSTERS.find((m) => monsterState(m.id, state.beaten) === 'next') ?? MONSTERS[MONSTERS.length - 1]
  const [picked, setPicked] = useState<string | null>(null)
  // A number per battle, so "Try again" starts a clean one.
  const [fight, setFight] = useState(0)
  const count = useRef(0)
  const top = useRef<HTMLDivElement>(null)
  const monster = monsterById(picked ?? '') ?? bossById(picked ?? '') ?? nextUp
  const boss = bossById(monster.id)
  const bossWoken = (id: string) => {
    const b = bossById(id)
    return !!b && bossState(b, state.beaten, new Set(state.bosses.map((x) => `boss:${x}`))) !== 'asleep'
  }
  const name = state.name || 'Fico'

  // Walked into a monster on the Map: the fight starts right away, and leaving it goes back there.
  const history = useHistory()
  const { pathname, search } = useLocation()
  const here = pathname === '/pet/battle'
  const params = new URLSearchParams(search)
  const met = here ? (monsterById(params.get('fight') ?? '') ?? bossById(params.get('boss') ?? '')) : undefined
  const fromMap = !!met && (bossById(met.id) ? bossWoken(met.id) : monsterState(met.id, state.beaten) !== 'ahead')
  const arrived = useRef('')
  useEffect(() => {
    if (!here) {
      arrived.current = ''
      return
    }
    if (!fromMap || arrived.current === met!.id) return
    arrived.current = met!.id
    setPicked(met!.id)
    setFight(++count.current)
  }, [here, fromMap, met])
  useEffect(() => (fight && here ? requestTune('battle') : undefined), [fight, here])

  const start = () => {
    setPicked(monster.id)
    setFight(++count.current)
    top.current?.scrollIntoView({ block: 'nearest' })
  }
  const leave = () => {
    setFight(0)
    setPicked(null)
    if (fromMap) history.replace('/pet/world')
  }
  // Saves the win and rolls for loot. Returns a line for the end of the battle.
  const saveWin = (id: string): string | void => {
    const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
    if (!pet) return
    const b = bossById(id)
    const firstBoss = !!b && !(`boss:${id}` in pet.earned)
    const extra = b ? bossRewards(id, pet.earned, today()) : winRewards(id, pet.earned, today())
    // A boss's first win gives its color; after that, bosses roll for loot like monsters.
    const drop = firstBoss ? null : rollDrop(id, today(), pet.earned, state.dayCounted, pet.id)
    const patch = { ...extra, ...(drop?.patch ?? {}) }
    if (Object.keys(patch).length) savePet(queryClient, { earned: { ...pet.earned, ...patch } }).catch(() => toast.error('Could not save the win. Check your connection and try again.'))
    if (firstBoss) return `The ${PET_COLORS.find((c) => 'from' in c && c.from === `boss:${id}`)?.name} pet color is yours!`
    return (drop && dropLine(drop, (b ?? monsterById(id))!.name)) ?? undefined
  }

  if (fight) {
    return (
      <div ref={top} className="scroll-mt-4">
        <BattleView key={fight} monster={monster} hand={hand} state={state} loggedToday={loggedToday} onWin={() => saveWin(monster.id)} onAgain={start} onLeave={leave} prizeXp={boss ? (state.bosses.includes(boss.id) ? 0 : XP_PER_BOSS) : undefined} />
        <SoundButtons className="mt-3 justify-center" />
      </div>
    )
  }

  const owned = CARDS.filter((c) => ownsCard(c, state))
  const book = [...owned, ...CARDS.filter((c) => !owned.includes(c))]
  const toggle = (id: string) => {
    if (hand.includes(id)) {
      if (hand.length === 1) return void toast('Keep at least one card in your hand.')
      setHand(hand.filter((c) => c !== id))
    } else if (hand.length >= HAND_SIZE) toast(`Your hand holds ${HAND_SIZE} cards. Tap one in your hand to take it out first.`)
    else setHand([...hand, id])
  }

  return (
    <div ref={top} className="scroll-mt-4">
      <section aria-label={`Next battle: ${monster.name}`}>
        <div className="relative h-44 overflow-hidden border-2 border-(--ink)">
          <FieldArt sky={skyFor(new Date().getHours())} />
          <MonsterSprite id={monster.id} label={monster.name} className="absolute inset-x-0 bottom-4 mx-auto h-32 w-auto" />
        </div>
        <div className="game-window mt-3 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-2xl leading-tight text-foreground">{monster.name}</h2>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{monster.hp} HP</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{monster.about}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
            Weak spot <KindTag kind={monster.weak} /> <span className="ml-1">Resists</span> <KindTag kind={monster.tough} />
          </p>
          <p className={cn('mt-3 text-sm', state.level < monster.level ? 'font-semibold text-warning' : 'text-muted-foreground')}>
            {state.level < monster.level ? `Tough for level ${state.level}. Best from level ${monster.level}.` : `A fair fight for level ${state.level}.`}
          </p>
          <button type="button" onClick={start} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
            {state.beaten.includes(monster.id) || state.bosses.includes(monster.id) ? 'Fight again' : 'Fight'}
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            {name} has {petMaxHp(state.level, loggedToday)} HP
            {loggedToday ? `, ${FED_BONUS} of it from logging today.` : `. Log something today for ${FED_BONUS} more.`} Losing costs nothing.
          </p>
        </div>
      </section>

      <div className="mt-7 flex items-baseline justify-between gap-3 px-1">
        <h2 className="font-heading text-lg font-semibold text-foreground">Monsters</h2>
        <span className="text-sm text-muted-foreground">
          {state.beaten.length} of {MONSTERS.length} beaten
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-3">
        {MONSTERS.map((m) => {
          const s = monsterState(m.id, state.beaten)
          const on = m.id === monster.id
          return (
            <li key={m.id} className="min-w-0">
              <button
                type="button"
                disabled={s === 'ahead'}
                aria-pressed={on}
                aria-label={s === 'ahead' ? 'Not met yet' : `${m.name}, ${s === 'beaten' ? 'beaten' : 'next'}`}
                onClick={() => setPicked(m.id)}
                className={cn('game-outline flex h-22 w-full flex-col items-center justify-center gap-1 px-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary', on ? 'bg-gold/20' : 'bg-card')}
              >
                <MonsterSprite id={m.id} hidden={s === 'ahead'} className={cn('h-11 w-auto', s === 'ahead' && 'opacity-50')} />
                <span className={cn('text-[11px] font-semibold leading-tight', s === 'beaten' ? 'text-success' : 'text-muted-foreground')}>{s === 'beaten' ? '✓ Beaten' : s === 'next' ? 'Next' : '???'}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-7 flex items-baseline justify-between gap-3 px-1">
        <h2 className="font-heading text-lg font-semibold text-foreground">Bosses</h2>
        <span className="text-sm text-muted-foreground">
          {state.bosses.length} of {BOSSES.length} beaten
        </span>
      </div>
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">Each land has one. It wakes up when the last monster of its land is beaten.</p>
      <ul className="mt-3 grid grid-cols-4 gap-3">
        {BOSSES.map((b) => {
          const s = bossState(b, state.beaten, new Set(state.bosses.map((x) => `boss:${x}`)))
          const on = b.id === monster.id
          return (
            <li key={b.id} className="min-w-0">
              <button
                type="button"
                disabled={s === 'asleep'}
                aria-pressed={on}
                aria-label={s === 'asleep' ? 'Boss, still asleep' : `${b.name}, ${s === 'beaten' ? 'beaten' : 'awake'}`}
                onClick={() => setPicked(b.id)}
                className={cn('game-outline flex h-22 w-full flex-col items-center justify-center gap-1 px-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary', on ? 'bg-gold/20' : 'bg-card')}
              >
                <MonsterSprite id={b.id} hidden={s === 'asleep'} className={cn('h-11 w-auto', s === 'asleep' && 'opacity-50')} />
                <span className={cn('text-[11px] font-semibold leading-tight', s === 'beaten' ? 'text-success' : s === 'awake' ? 'text-warning' : 'text-muted-foreground')}>{s === 'beaten' ? '✓ Beaten' : s === 'awake' ? 'Awake!' : 'Asleep'}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-7 flex items-baseline justify-between gap-3 px-1">
        <h2 className="font-heading text-lg font-semibold text-foreground">Cards</h2>
        <span className="text-sm text-muted-foreground">
          {hand.length} of {HAND_SIZE} in hand · {owned.length} of {CARDS.length} found
        </span>
      </div>
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">Tap a card to put it in your hand or take it out. New ones come from levels, achievements and beaten monsters, never from how much money you have.</p>
      <div className="mt-3 grid grid-cols-2 gap-3 min-[380px]:grid-cols-3 sm:grid-cols-5">
        {book.map((c) => (
          <BookCard key={c.id} card={c} owned={owned.includes(c)} inHand={hand.includes(c.id)} onToggle={() => toggle(c.id)} />
        ))}
      </div>
    </div>
  )
}
