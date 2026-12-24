'use client'

// The Camp: raids with friends and the loot bag. A raid is one of the land bosses, fought by up to four
// friends over three days, one round each a day on a day they logged something. The server keeps the
// score and picks the loot (fico-api migration 0089). Rules in utils/bosses.ts and utils/loot.ts.

import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format, formatDistanceToNowStrict } from 'date-fns'
import toast from 'react-hot-toast'
import { BattleView } from '@/components/pet/battle-view'
import { SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { HpBar } from '@/components/pet/hp-bar'
import { LootArt, RARITY } from '@/components/pet/loot-art'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { requestTune } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { useFriends } from '@/queries/user/friends/friends'
import { keepRaidLoot, raidError, useRaidHit, useRaidLeave, useRaidRespond, useRaids, useStartRaid, type Raid } from '@/queries/user/friends/raids'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { useBattleHand } from '@/store/battle-store'
import { monsterById, validHand } from '@/utils/battle'
import { BOSSES, RAID_DAYS, RAID_PARTY, RAID_TURNS, bossById, bossState } from '@/utils/bosses'
import { LOOT, lootById } from '@/utils/loot'
import type { PetRow, PetState } from '@/utils/pet'

const today = () => format(new Date(), 'yyyy-MM-dd')
const box = 'game-window p-4'

export default function RaidsPage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Camp" title="Raids & loot" guide="raids">
      <Gate game={game}>{(state) => <Camp state={state} />}</Gate>
    </Shell>
  )
}

const CAMP_TABS = ['raids', 'bag'] as const

function Camp({ state }: { state: PetState }) {
  const queryClient = useQueryClient()
  const here = useLocation().pathname === '/pet/raids'
  const raids = useRaids()
  const [fighting, setFighting] = useState<Raid | null>(null)
  const [tab, setTab] = useSubTab(CAMP_TABS)

  // Loot the server picked for a won raid goes into the pet's bag.
  useEffect(() => {
    if (raids.data?.length) keepRaidLoot(queryClient, raids.data).catch(() => undefined)
  }, [raids.data, queryClient])
  useEffect(() => (fighting && here ? requestTune('battle') : undefined), [fighting, here])

  if (fighting) return <RaidRound raid={fighting} state={state} onDone={() => setFighting(null)} />

  const list = raids.data ?? []
  const open = list.some((r) => r.status === 'open' && r.myState === 'joined')
  return (
    <div>
      <SubTabs
        label="Camp"
        tabs={[
          { value: 'raids', label: 'Raids', badge: list.filter((r) => r.status === 'open').length || undefined },
          { value: 'bag', label: 'Loot bag', badge: `${state.loot.length}/${LOOT.length}` },
        ]}
        value={tab}
        onChange={setTab}
        className="mb-3"
      />
      {tab === 'raids' && (
      <TabPanel value="raids" className="grid gap-7">
      <section aria-labelledby="raids-h">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 id="raids-h" className="font-heading text-lg font-semibold text-foreground">
            Your raids
          </h2>
          <span className="text-sm text-muted-foreground">Up to {RAID_PARTY} friends · {RAID_DAYS} days</span>
        </div>
        {raids.isLoading ? (
          <div className="game-window mt-3 h-40 animate-pulse" />
        ) : raids.data === null ? (
          <p className={cn(box, 'mt-3 text-sm text-muted-foreground')}>Raids need you to be signed in and online.</p>
        ) : raids.isError ? (
          <p className={cn(box, 'mt-3 text-sm text-muted-foreground')}>Couldn&apos;t load your raids. Check your connection.</p>
        ) : list.length ? (
          <ul className="mt-3 grid gap-3">
            {list.map((r) => (
              <li key={r.id}>
                <RaidCard raid={r} state={state} onFight={() => setFighting(r)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn(box, 'mt-3 text-sm text-muted-foreground')}>No raid yet. Pick a boss below and bring your friends.</p>
        )}
      </section>

      {raids.data !== null && !open && <StartRaid state={state} />}
      </TabPanel>
      )}

      {tab === 'bag' && (
        <TabPanel value="bag">
          <Bag state={state} />
        </TabPanel>
      )}
    </div>
  )
}

function RaidCard({ raid, state, onFight }: { raid: Raid; state: PetState; onFight: () => void }) {
  const boss = bossById(raid.boss)!
  const respond = useRaidRespond()
  const leave = useRaidLeave()
  const pct = Math.max(0, Math.round((raid.hp / raid.maxHp) * 100))
  const joined = raid.members.filter((m) => m.state === 'joined')
  return (
    <article className={box} aria-label={`Raid on ${boss.name}`}>
      <div className="flex items-center gap-3">
        <MonsterSprite id={boss.id} label={boss.name} className={cn('h-16 w-auto shrink-0', raid.status !== 'open' && 'opacity-50 grayscale')} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="truncate font-heading text-lg leading-tight text-foreground">{boss.name}</span>
            <span className="shrink-0 text-xs font-semibold text-muted-foreground">
              {raid.status === 'won' ? 'Beaten!' : raid.status === 'ended' ? 'Time ran out' : `${formatDistanceToNowStrict(new Date(raid.endsAt))} left`}
            </span>
          </p>
          <HpBar pct={pct} className="mt-1.5" />
          <p className="mt-0.5 text-right text-xs font-semibold tabular-nums text-foreground">
            {raid.hp}/{raid.maxHp}
          </p>
        </div>
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Party">
        {raid.members.map((m, i) => (
          <li key={i} className={cn('flex items-center gap-2 border-2 border-(--ink) bg-card px-2 py-1.5', m.state === 'invited' && 'opacity-60')}>
            <PixelPet piece={m.look} wear={m.wearing} spin={false} className="h-10 w-9 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-foreground">
                {m.me ? 'You' : m.petName || m.username}
                {m.leader && <span className="text-muted-foreground"> · lead</span>}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Lv{m.level} · {m.state === 'invited' ? 'invited' : `${m.damage} dmg`}
                {m.state === 'joined' && raid.status === 'open' && (m.hitToday ? ' · ✓ today' : '')}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {raid.status === 'won' && (
        <div className="mt-3">
          {raid.myLoot.length ? (
            <>
              <p className="text-sm font-semibold text-foreground">Your raid loot</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {raid.myLoot.map((id) => {
                  const l = lootById(id)
                  return l ? (
                    <span key={id} className="flex items-center gap-2 border-2 border-(--ink) bg-card px-2 py-1.5 text-sm font-semibold text-foreground">
                      <LootArt loot={l} className="size-7" />
                      {l.name}
                    </span>
                  ) : null
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Your friends beat it. Hit the boss at least once next time to share the loot.</p>
          )}
        </div>
      )}

      {raid.status === 'open' && raid.myState === 'invited' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={respond.isPending} onClick={() => respond.mutate({ raid: raid.id, accept: true }, { onSuccess: (r) => r === 'busy' && toast('You are already in another raid. Finish or leave it first.'), onError: (e) => toast.error(raidError(e)) })} className="h-12 bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
            Join the raid
          </button>
          <button type="button" disabled={respond.isPending} onClick={() => respond.mutate({ raid: raid.id, accept: false })} className="game-outline h-12 bg-card text-sm font-semibold text-foreground">
            No thanks
          </button>
        </div>
      )}

      {raid.status === 'open' && raid.myState === 'joined' && (
        <div className="mt-3">
          <button type="button" onClick={onFight} disabled={raid.hitToday || !state.dayCounted} className="h-12 w-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
            {raid.hitToday ? 'Round done. Come back tomorrow' : "Fight today's round"}
          </button>
          <p className="mt-2 text-xs text-muted-foreground">
            {!state.dayCounted && !raid.hitToday
              ? 'Log something today to fight your round. Rounds come from using Fico, not from how much money you have.'
              : `One round of ${RAID_TURNS} turns a day each. ${joined.length} of ${RAID_PARTY} joined; each one makes the boss tougher, so a bigger party isn't a shortcut.`}
          </p>
          <button type="button" disabled={leave.isPending} onClick={() => leave.mutate(raid.id)} className="mt-1 h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground">
            Leave the raid
          </button>
        </div>
      )}
    </article>
  )
}

/** Today's round: the boss with the HP it has left, for a few turns. The server keeps the damage fair. */
function RaidRound({ raid, state, onDone }: { raid: Raid; state: PetState; onDone: () => void }) {
  const queryClient = useQueryClient()
  const { hand: saved } = useBattleHand()
  const hand = validHand(saved, state)
  const hit = useRaidHit()
  const base = bossById(raid.boss)!
  const [foe] = useState(() => ({ ...base, hp: raid.hp }))

  const send = (damage: number) =>
    hit.mutate(
      { raid: raid.id, damage, level: state.level },
      {
        onSuccess: (r) => {
          if (r.result === 'hit') {
            // A raid round is the day's battle win, like any other (paid only on a logged day).
            const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
            if (pet && !(`win:${today()}` in pet.earned)) savePet(queryClient, { earned: { ...pet.earned, [`win:${today()}`]: today() } }).catch(() => undefined)
            toast(r.status === 'won' ? `${base.name} falls! Raid loot is in your bag.` : `${r.damage} damage counted. ${r.hp} HP left.`)
          } else if (r.result === 'already') toast('You already fought your round today.')
          else if (r.result === 'no_log') toast('Log something today first, then fight your round.')
          else toast('This raid is over.')
        },
        onError: (e) => toast.error(raidError(e)),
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

function StartRaid({ state }: { state: PetState }) {
  const friends = (useFriends().data ?? []).filter((f) => f.kind === 'friend')
  const start = useStartRaid()
  const woken = new Set(state.bosses.map((id) => `boss:${id}`))
  const ready = BOSSES.filter((b) => bossState(b, state.beaten, woken) !== 'asleep')
  const [boss, setBoss] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const chosen = boss ?? ready[0]?.id ?? null

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= RAID_PARTY - 1 ? (toast(`A party is at most ${RAID_PARTY}, you included.`), p) : [...p, id]))
  const go = () => {
    if (!chosen) return
    start.mutate(
      { boss: chosen, friendships: picked },
      { onSuccess: () => (toast('Raid started. Your friends see the invite on their Camp page.'), setPicked([])), onError: (e) => toast.error(raidError(e)) }
    )
  }

  return (
    <section aria-labelledby="start-h">
      <h2 id="start-h" className="px-1 font-heading text-lg font-semibold text-foreground">
        Start a raid
      </h2>
      <div className={cn(box, 'mt-3')}>
        {!ready.length ? (
          <p className="text-sm text-muted-foreground">
            Wake a boss first: beat the last monster of a land on the <Link to="/pet/world" className="font-semibold text-primary underline">Map</Link>. Then you can raid it with friends.
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold text-foreground">Boss</p>
            <div role="group" aria-label="Boss" className="mt-2 grid grid-cols-4 gap-2">
              {BOSSES.map((b) => {
                const can = ready.includes(b)
                const on = chosen === b.id
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!can}
                    aria-pressed={on}
                    aria-label={can ? b.name : 'Boss, still asleep'}
                    onClick={() => setBoss(b.id)}
                    className={cn('game-outline flex h-22 flex-col items-center justify-center gap-1 px-1', on ? 'bg-gold/20' : 'bg-card')}
                  >
                    <MonsterSprite id={b.id} hidden={!can} still className={cn('h-11 w-auto', !can && 'opacity-50')} />
                    <span className="text-[11px] font-semibold leading-tight text-muted-foreground">{can ? `Lv${b.level}+` : 'Asleep'}</span>
                  </button>
                )
              })}
            </div>

            <p className="mt-4 text-sm font-semibold text-foreground">
              Bring friends <span className="font-normal text-muted-foreground">· {picked.length} of {RAID_PARTY - 1}</span>
            </p>
            {friends.length ? (
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {friends.map((f) => {
                  const on = picked.includes(f.id)
                  return (
                    <li key={f.id}>
                      <button type="button" aria-pressed={on} onClick={() => toggle(f.id)} className={cn('flex w-full items-center gap-2 border-2 border-(--ink) px-2 py-1.5 text-left', on ? 'bg-primary/15' : 'bg-card')}>
                        <PixelPet piece={f.look} wear={f.wearing} spin={false} className="h-10 w-9 shrink-0" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-foreground">{f.petName || f.username}</span>
                          <span className="block text-[11px] text-muted-foreground">Lv{f.level}{on ? ' · ✓ coming' : ''}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                No friends yet. <Link to="/pet/friends" className="font-semibold text-primary underline">Add one</Link>, or start alone and invite later raids.
              </p>
            )}
            <button type="button" onClick={go} disabled={!chosen || start.isPending} className="mt-4 h-12 w-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
              {start.isPending ? 'Starting…' : picked.length ? `Start raid with ${picked.length} ${picked.length === 1 ? 'friend' : 'friends'}` : 'Start raid alone'}
            </button>
            <p className="mt-2 text-xs text-muted-foreground">Everyone fights one round a day on a day they log something. The boss gets more HP for each friend who joins, and the loot is only for show: a crest and a raid-only pet color.</p>
          </>
        )}
      </div>
    </section>
  )
}

function Bag({ state }: { state: PetState }) {
  const found = useMemo(() => new Set(state.loot), [state.loot])
  const count = LOOT.filter((l) => found.has(l.id)).length
  return (
    <section aria-labelledby="bag-h">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="bag-h" className="font-heading text-lg font-semibold text-foreground">
          Loot bag
        </h2>
        <span className="text-sm text-muted-foreground">
          {count} of {LOOT.length} found
        </span>
      </div>
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">Wins on a day you logged can drop loot, once per foe a day. Boss colors come with the first win and show in the wardrobe. Loot is only for show and never makes a pet stronger.</p>
      <ul className="mt-3 grid grid-cols-3 gap-2 min-[420px]:grid-cols-4 sm:grid-cols-6">
        {LOOT.map((l) => {
          const has = found.has(l.id)
          return (
            <li key={l.id} title={has ? l.about : undefined} className={cn('flex flex-col items-center gap-1 border-2 border-(--ink) px-1 py-2 text-center', has ? 'bg-card' : 'bg-secondary')}>
              <LootArt loot={l} hidden={!has} className="size-10" />
              <span className={cn('text-[11px] font-semibold leading-tight', has ? 'text-foreground' : 'text-muted-foreground')}>{has ? l.name : '???'}</span>
              <span className="text-[10px] leading-tight" style={{ color: has ? RARITY[l.rarity].fill : undefined }}>
                {has ? RARITY[l.rarity].name : l.from === 'raid' ? 'From raids' : l.from === 'world' ? 'World boss' : (bossById(l.from) ?? monsterById(l.from))?.name}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
