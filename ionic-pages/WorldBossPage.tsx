'use client'

// The Lair: the weekly world boss, one huge boss for every Fico player from Monday to Sunday. Each day
// you log gives one attack; everyone who helped gets the reward on Sunday. The server keeps the score
// (fico-api migration 0096); rules in utils/world-boss.ts. Reached from the Lair on the Map.

import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { BattleView } from '@/components/pet/battle-view'
import { SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { HpBar } from '@/components/pet/hp-bar'
import { LootArt } from '@/components/pet/loot-art'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { requestTune } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { keepWorldRewards, useWorldBoss, useWorldBossHit, type WorldBossWeek } from '@/queries/user/world/world-boss'
import { useBattleHand } from '@/store/battle-store'
import { validHand } from '@/utils/battle'
import { RAID_TURNS } from '@/utils/bosses'
import { lootById } from '@/utils/loot'
import type { PetRow, PetState } from '@/utils/pet'
import { WORLD_COLOR, rewardDay, weekLeft, worldBossById, worldRewardXp, type WorldReward } from '@/utils/world-boss'

const box = 'game-window p-4'

export default function WorldBossPage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Lair" title="World boss" guide="worldboss">
      <Gate game={game}>{(state) => <Lair state={state} />}</Gate>
    </Shell>
  )
}

const LAIR_TABS = ['boss', 'helpers', 'rules'] as const

function Lair({ state }: { state: PetState }) {
  const queryClient = useQueryClient()
  const here = useLocation().pathname === '/pet/world-boss'
  const world = useWorldBoss()
  const [fighting, setFighting] = useState(false)
  const [fresh, setFresh] = useState<WorldReward[]>([])
  const [tab, setTab] = useSubTab(LAIR_TABS)

  // Sunday rewards the server says are ready go into the pet's `earned` map once.
  useEffect(() => {
    if (!world.data) return
    keepWorldRewards(queryClient, world.data)
      .then((got) => got.length && setFresh(got))
      .catch(() => undefined)
  }, [world.data, queryClient])
  useEffect(() => (fighting && here ? requestTune('battle') : undefined), [fighting, here])

  if (world.isLoading) return <div className="game-window h-72 animate-pulse" />
  if (world.data === null) return <p className={cn(box, 'text-sm text-muted-foreground')}>The world boss needs you to be signed in and online.</p>
  if (world.isError || !world.data) return <p className={cn(box, 'text-sm text-muted-foreground')}>Couldn&apos;t reach the lair. Check your connection.</p>

  const w = world.data
  if (fighting) return <Attack week={w} state={state} onDone={() => setFighting(false)} />
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {fresh.length > 0 && <RewardNote rewards={fresh} />}
      <SubTabs
        label="World boss"
        tabs={[
          { value: 'boss', label: 'Boss' },
          { value: 'helpers', label: 'Helpers', badge: w.helpers },
          { value: 'rules', label: 'Rules' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'boss' && (
        <TabPanel value="boss">
          <BossCard week={w} state={state} onFight={() => setFighting(true)} />
        </TabPanel>
      )}
      {tab === 'helpers' && (
        <TabPanel value="helpers">
          <Helpers week={w} />
        </TabPanel>
      )}
      {tab === 'rules' && (
      <TabPanel value="rules" className={box}>
      <p className="text-sm text-muted-foreground">
        A new boss wakes every Monday. Each day you log something is one attack of {RAID_TURNS} turns, and your level decides how hard you hit, never how much money you have. Every player who joins gives the boss more HP, so it only falls if everyone keeps logging. On Sunday, everyone who helped gets {worldRewardXp(false)} XP; if the boss fell, {worldRewardXp(true)} XP, its keepsake and the Starlight pet color.
      </p>
      </TabPanel>
      )}
      <Link to="/pet/world" className="game-outline flex h-12 items-center justify-center bg-card text-sm font-semibold text-foreground">
        Back to the Map
      </Link>
    </div>
  )
}

function BossCard({ week, state, onFight }: { week: WorldBossWeek; state: PetState; onFight: () => void }) {
  const boss = worldBossById(week.boss)!
  const pct = Math.max(0, Math.round((week.hp / week.maxHp) * 100))
  const won = week.status === 'won'
  const logged = week.loggedToday || state.dayCounted
  return (
    <article className={box} aria-label={`World boss: ${boss.name}`}>
      <div className="flex items-center gap-4">
        <MonsterSprite id={boss.id} label={boss.name} className={cn('h-24 w-auto shrink-0', won && 'opacity-50 grayscale')} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted-foreground">{weekLeft(week.week, week.today)}</p>
          <p className="font-heading text-xl leading-tight text-foreground">{boss.name}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{won ? boss.friendLine : boss.about}</p>
          <HpBar pct={pct} className="mt-2" />
          <p className="mt-0.5 flex justify-between text-xs font-semibold tabular-nums text-foreground">
            <span className="font-normal text-muted-foreground">
              {week.helpers} {week.helpers === 1 ? 'pet' : 'pets'} fighting
            </span>
            {won ? 'Beaten!' : `${week.hp}/${week.maxHp}`}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-center">
        <p className="border-2 border-(--ink) bg-card px-2 py-2">
          <span className="block font-heading text-lg tabular-nums text-foreground">{week.myDamage}</span>
          <span className="text-[11px] text-muted-foreground">your damage this week</span>
        </p>
        <p className="border-2 border-(--ink) bg-card px-2 py-2">
          <span className="block font-heading text-lg tabular-nums text-foreground">{week.myDays} of 7</span>
          <span className="text-[11px] text-muted-foreground">days you attacked</span>
        </p>
      </div>

      {won ? (
        <p className="mt-3 text-sm text-foreground">
          {week.myDays ? `It fell, and you helped. Your reward opens on Sunday${week.today >= rewardDay(week.week) ? ': it is in your bag now' : ''}.` : 'Everyone beat it this week. Help next week to share the reward.'}
        </p>
      ) : (
        <>
          <button type="button" onClick={onFight} disabled={week.hitToday || !logged} className="mt-3 h-12 w-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
            {week.hitToday ? 'Attack done. Come back tomorrow' : "Fight today's attack"}
          </button>
          {!logged && !week.hitToday && <p className="mt-2 text-xs text-muted-foreground">Log something today to get your attack. Attacks come from using Fico, not from how much money you have.</p>}
        </>
      )}
    </article>
  )
}

/** Today's attack: the boss with the HP it has left, for a few turns. The server keeps the damage fair. */
function Attack({ week, state, onDone }: { week: WorldBossWeek; state: PetState; onDone: () => void }) {
  const queryClient = useQueryClient()
  const { hand: saved } = useBattleHand()
  const hand = validHand(saved, state)
  const hit = useWorldBossHit()
  const base = worldBossById(week.boss)!
  const [foe] = useState(() => ({ ...base, hp: week.hp }))

  const send = (damage: number) =>
    hit.mutate(
      { damage, level: state.level },
      {
        onSuccess: (r) => {
          if (r.result === 'hit') {
            // An attack is the day's battle win, like a raid round (paid only on a logged day).
            const today = week.today
            const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
            if (pet && !(`win:${today}` in pet.earned)) savePet(queryClient, { earned: { ...pet.earned, [`win:${today}`]: today } }).catch(() => undefined)
            toast(r.status === 'won' ? `${base.name} falls! Everyone who helped gets the reward on Sunday.` : `${r.damage} damage counted. ${r.hp} HP left.`)
          } else if (r.result === 'already') toast('You already attacked today.')
          else if (r.result === 'no_log') toast('Log something today first, then attack.')
          else toast('This week\u2019s boss is already beaten.')
        },
        onError: () => toast.error('Could not reach the lair. Check your connection and try again.'),
      }
    )

  return (
    <BattleView
      monster={foe}
      hand={hand}
      state={state}
      loggedToday={state.dayCounted}
      onWin={() => undefined}
      onAgain={onDone}
      onLeave={onDone}
      round={{ turns: RAID_TURNS, onRound: send }}
    />
  )
}

function Helpers({ week }: { week: WorldBossWeek }) {
  return (
    <section aria-labelledby="helpers-h">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="helpers-h" className="font-heading text-lg font-semibold text-foreground">
          Top helpers
        </h2>
        <span className="text-sm text-muted-foreground">This week</span>
      </div>
      {week.top.length ? (
        <ol className="mt-3 grid gap-2">
          {week.top.map((h, i) => (
            <li key={i} className={cn('flex items-center gap-3 border-2 border-(--ink) px-3 py-2', h.me ? 'bg-primary/15' : 'bg-card')}>
              <span className="w-6 shrink-0 text-center font-heading text-base tabular-nums text-muted-foreground">{h.rank}</span>
              <PixelPet piece={h.look} wear={h.wearing} spin={false} className="h-10 w-9 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {h.me ? 'You' : h.petName}
                  {h.friend && <span className="font-normal text-muted-foreground"> · friend</span>}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  Lv{h.level} · {h.days} {h.days === 1 ? 'day' : 'days'}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{h.damage} dmg</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={cn(box, 'mt-3 text-sm text-muted-foreground')}>Nobody has attacked yet this week. Be the first.</p>
      )}
      <p className="mt-2 px-1 text-xs text-muted-foreground">Only pet names show here. Pets without a name, or hidden from the Everyone board, still count but aren&apos;t listed.</p>
    </section>
  )
}

function RewardNote({ rewards }: { rewards: WorldReward[] }) {
  const won = rewards.filter((r) => r.won)
  const xp = rewards.reduce((s, r) => s + worldRewardXp(r.won), 0)
  const loot = [...new Set([...won.map((r) => worldBossById(r.boss)?.keepsake), won.length ? WORLD_COLOR : undefined])].flatMap((id) => (id ? (lootById(id) ?? []) : []))
  return (
    <section className={cn(box, 'bg-gold/15')} aria-live="polite">
      <p className="font-heading text-lg text-foreground">Sunday reward!</p>
      <p className="mt-1 text-sm text-foreground">
        +{xp} XP for helping{won.length ? ', and the boss fell' : ''}.
      </p>
      {loot.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-3">
          {loot.map((l) => (
            <span key={l.id} className="flex items-center gap-2 border-2 border-(--ink) bg-card px-2 py-1.5 text-sm font-semibold text-foreground">
              <LootArt loot={l} className="size-7" />
              {l.name}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
