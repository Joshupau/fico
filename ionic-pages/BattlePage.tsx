'use client'

// Card battles: pick a monster, set up the deck (components/pet/deck.tsx), fight. Rules in utils/battle.ts.

import { useEffect, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { areaAt, landInfo, whereIs } from '@/utils/world'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { KindTag } from '@/components/pet/battle-card'
import { BattleView } from '@/components/pet/battle-view'
import { Deck } from '@/components/pet/deck'
import { FieldArt } from '@/components/pet/home-field'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { usePetGame } from '@/hooks/use-pet-game'
import { SoundButtons } from '@/components/pet/sound-buttons'
import { requestTune } from '@/lib/sound'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { saveFightWin } from '@/queries/user/pet/fight-win'
import { useBattleHand } from '@/store/battle-store'
import { FED_BONUS, MONSTERS, monsterById, monsterState, petMaxHp, validHand } from '@/utils/battle'
import { BOSSES, bossById, bossState } from '@/utils/bosses'
import { DAILY_ID, dailyFoe, dailyState } from '@/utils/daily-foe'
import { XP_PER_BOSS, XP_PER_DAILY } from '@/utils/pet'
import { inSeason, seasonOfBoss } from '@/utils/seasons'
import type { PetState } from '@/utils/pet'
import { skyFor } from '@/utils/pet-scene'
import { cn } from '@/lib/utils'

const today = () => format(new Date(), 'yyyy-MM-dd')

export default function BattlePage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Cards and monsters" title="Battle" guide="battle">
      <Gate game={game}>{(state) => <Arena state={state} loggedToday={game.facts.loggedDays.includes(today())} />}</Gate>
    </Shell>
  )
}

const BATTLE_TABS = ['fight', 'monsters', 'bosses'] as const

function Arena({ state, loggedToday }: { state: PetState; loggedToday: boolean }) {
  const queryClient = useQueryClient()
  const { hand: saved, setHand } = useBattleHand()
  const hand = validHand(saved, state)
  const nextUp = MONSTERS.find((m) => monsterState(m.id, state.beaten) === 'next') ?? MONSTERS[MONSTERS.length - 1]
  const [picked, setPickedRaw] = useState<string | null>(null)
  const [tab, setTab] = useSubTab(BATTLE_TABS)
  // Picking a monster or boss from its list opens it on the Fight tab.
  const setPicked = (id: string | null) => {
    setPickedRaw(id)
    if (id) setTab('fight')
  }
  // A number per battle, so "Try again" starts a clean one.
  const [fight, setFight] = useState(0)
  const count = useRef(0)
  const top = useRef<HTMLDivElement>(null)
  // Monster of the day: grown to this pet's level, with the day's twist. Only met on the Map.
  const daily = dailyFoe(today(), state.level)
  const dailyNow = dailyState(state.dayCounted, state.dailyToday)
  const monster = picked === DAILY_ID ? daily.monster : (monsterById(picked ?? '') ?? bossById(picked ?? '') ?? nextUp)
  const boss = bossById(monster.id)
  const bossWoken = (id: string) => {
    const b = bossById(id)
    // A season boss only comes out in its own month.
    if (b && seasonOfBoss(b.id) && !inSeason(b.id)) return false
    return !!b && bossState(b, state.beaten, new Set(state.bosses.map((x) => `boss:${x}`))) !== 'asleep'
  }
  const name = state.name || 'Fico'
  // Where it stands on the Map, for "Show on map". The monster of the day moves, so it has none.
  const spotOf = monster.id === DAILY_ID ? null : whereIs(monster.id)
  const where = spotOf ? (areaAt(spotOf.land, spotOf.x, spotOf.y)?.name ?? landInfo(spotOf.land).name) : null

  // Walked into a monster on the Map: the fight starts right away, and leaving it goes back there.
  const history = useHistory()
  const { pathname, search } = useLocation()
  const here = pathname === '/pet/battle'
  const params = new URLSearchParams(search)
  const met = here ? (params.get('daily') ? daily.monster : (monsterById(params.get('fight') ?? '') ?? bossById(params.get('boss') ?? ''))) : undefined
  const fromMap = !!met && (met.id === DAILY_ID ? dailyNow !== 'asleep' : bossById(met.id) ? bossWoken(met.id) : monsterState(met.id, state.beaten) !== 'ahead')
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
  if (fight) {
    return (
      <div ref={top} className="scroll-mt-4">
        <BattleView key={fight} monster={monster} hand={hand} state={state} loggedToday={loggedToday} onWin={() => saveFightWin(queryClient, state, monster.id, false, params.get('wild') === '1')} onAgain={start} onLeave={leave} prizeXp={monster.id === DAILY_ID ? (state.dailyToday || !state.dayCounted ? 0 : XP_PER_DAILY) : boss ? (state.bosses.includes(boss.id) ? 0 : XP_PER_BOSS) : undefined} rules={monster.id === DAILY_ID ? daily.twist.rules : undefined} intro={monster.id === DAILY_ID ? `${monster.name} appears! ${daily.twist.name}: ${daily.twist.text}` : undefined} />
        <SoundButtons className="mt-3 justify-center" />
      </div>
    )
  }

  return (
    <div ref={top} className="scroll-mt-4">
      <SubTabs
        label="Battle"
        tabs={[
          { value: 'fight', label: 'Fight' },
          { value: 'monsters', label: 'Monsters', badge: `${state.beaten.filter((id) => MONSTERS.some((m) => m.id === id)).length}/${MONSTERS.length}` },
          { value: 'bosses', label: 'Bosses', badge: `${state.bosses.filter((id) => BOSSES.some((b) => b.id === id)).length}/${BOSSES.length}` },
        ]}
        value={tab}
        onChange={setTab}
        className="mb-3"
      />
      {tab === 'fight' && (
      <TabPanel value="fight">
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
          <Deck hand={hand} setHand={setHand} player={state} foe={monster} className="mt-4" />
          <button type="button" onClick={start} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
            {state.beaten.includes(monster.id) || state.bosses.includes(monster.id) ? 'Fight again' : 'Fight'}
          </button>
          {where && (
            <button type="button" onClick={() => history.push(`/pet/world?go=${monster.id}`)} className="mt-2 h-11 w-full border-2 border-(--ink) bg-card text-sm font-semibold text-foreground">
              Show on map <span className="font-normal text-muted-foreground">· {where}</span>
            </button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {name} has {petMaxHp(state.level, loggedToday)} HP
            {loggedToday ? `, ${FED_BONUS} of it from logging today.` : `. Log something today for ${FED_BONUS} more.`} Losing costs nothing.
          </p>
        </div>
      </section>
      </TabPanel>
      )}

      {tab === 'monsters' && (
      <TabPanel value="monsters">
      <div className="flex items-baseline justify-between gap-3 px-1">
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
                <MonsterSprite id={m.id} hidden={s === 'ahead'} still className={cn('h-11 w-auto', s === 'ahead' && 'opacity-50')} />
                <span className={cn('text-[11px] font-semibold leading-tight', s === 'beaten' ? 'text-success' : 'text-muted-foreground')}>{s === 'beaten' ? '✓ Beaten' : s === 'next' ? 'Next' : '???'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      </TabPanel>
      )}

      {tab === 'bosses' && (
      <TabPanel value="bosses">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="font-heading text-lg font-semibold text-foreground">Bosses</h2>
        <span className="text-sm text-muted-foreground">
          {state.bosses.filter((id) => BOSSES.some((b) => b.id === id)).length} of {BOSSES.length} beaten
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
                <MonsterSprite id={b.id} hidden={s === 'asleep'} still className={cn('h-11 w-auto', s === 'asleep' && 'opacity-50')} />
                <span className={cn('text-[11px] font-semibold leading-tight', s === 'beaten' ? 'text-success' : s === 'awake' ? 'text-warning' : 'text-muted-foreground')}>{s === 'beaten' ? '✓ Beaten' : s === 'awake' ? 'Awake!' : 'Asleep'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      </TabPanel>
      )}
    </div>
  )
}
