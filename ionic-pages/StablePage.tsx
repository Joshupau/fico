'use client'

// The Stable, on the Map: a room the pet walks into, with Hal the stable hand and the stalls where the
// mounts found so far rest. Walk up to the stalls to open the list and pick the one the pet rides. A mount makes every step
// on the Map quicker and gives a little HP and a block in your own fights on days you log. The four land
// mounts come out of the tall grass with wild monsters, and the bosses carry the rarer ones. Rules in
// utils/mounts.ts.

import { useMemo } from 'react'
import { MountSprite } from '@/components/pet/mount-art'
import { IonContent, IonPage } from '@ionic/react'
import { BattleScreen } from '@/components/pet/battle-screen'
import { WalkRoom } from '@/components/pet/walk-room'
import { RarityTag, Sparkle } from '@/components/pet/sub-pet-art'
import { usePetGame } from '@/hooks/use-pet-game'
import { cn } from '@/lib/utils'
import { Gate } from '@/ionic-pages/PetPage'
import { useSavePet } from '@/queries/user/pet/pet'
import { monsterById } from '@/utils/battle'
import { bossById } from '@/utils/bosses'
import { MOUNTS, MOUNT_RARITY, mountRarityName, ownsMount, rideOf, rideSpeedPct, rideTag, type Mount, type MountRarity, type Ride } from '@/utils/mounts'
import { outfit, type PetState } from '@/utils/pet'
import { RARITY_ORDER, SUB_PETS } from '@/utils/sub-pets'
import { landInfo } from '@/utils/world'

const box = 'game-window p-4'
const pill =
  'inline-flex h-11 items-center justify-center gap-1.5 border-2 border-(--ink) px-3 text-sm font-semibold transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60'

/** The rarity tag reads a sub pet; this gives it one with the mount's rarity. */
const tag = (rarity: MountRarity, shiny = false) => ({ pet: { ...SUB_PETS[0], rarity }, shiny })

const helpLine = (r: MountRarity) => {
  const m = MOUNT_RARITY[r]
  return `${rideSpeedPct(r)}% faster on the Map · +${m.hp} HP${m.block ? ` · blocks ${m.block}` : ''}`
}

export default function StablePage() {
  const game = usePetGame()
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <BattleScreen label="Stable" fill>
          <Gate game={game}>{(state) => <StableRoom state={state} earned={game.pet?.earned ?? {}} />}</Gate>
        </BattleScreen>
      </IonContent>
    </IonPage>
  )
}

function StableRoom({ state, earned }: { state: PetState; earned: Record<string, string> }) {
  const name = state.name || 'Fico'
  const ride = rideOf(state.drawn)
  const plain = MOUNTS.filter((m) => ownsMount(m.id, false, earned)).length
  const shiny = MOUNTS.filter((m) => ownsMount(m.id, true, earned)).length
  const met = useMemo(() => new Set([...state.bosses, ...state.beaten]), [state.bosses, state.beaten])
  // Hal, the stable hand: a hello, a hint for the next mount, and the rules.
  const lines = useMemo(() => {
    const hunt = MOUNTS.find((m) => !ownsMount(m.id, false, earned) && !('gift' in m.from) && ('wild' in m.from || met.has(metKey(m))))
    return [
      ride ? `${ride.mount.name} is fed and saddled. ${rideSpeedPct(ride.mount.rarity)}% faster than walking!` : plain || shiny ? `Howdy, ${name}! Pick a mount below and I’ll saddle it up.` : `Howdy, ${name}! The stalls are empty. Bring me a mount and I’ll keep it fed.`,
      hunt ? ('wild' in hunt.from ? `Word is a ${hunt.name} runs with the wild monsters in the tall grass of ${landInfo(hunt.from.wild as Parameters<typeof landInfo>[0]).name}.` : `${'boss' in hunt.from ? bossById(hunt.from.boss)?.name : monsterById(metKey(hunt))?.name} keeps a ${hunt.name}. Beat it on a day you log.`) : 'Every stall is full. You found them all!',
      'Already ride one? Find it again and it may come back Shiny.',
      'A mount helps a bit in fights, only on days you log. Levels make you strong.',
    ]
  }, [earned, met, name, plain, shiny, ride])

  // The ones in the stalls: found, and not the one being ridden.
  const found = MOUNTS.filter((m) => ownsMount(m.id, false, earned) || ownsMount(m.id, true, earned))
  const resting = found.filter((m) => m.id !== ride?.mount.id).slice(0, 3)
  return (
    <WalkRoom
      room="stable"
      state={state}
      title="Stable"
      lines={lines}
      collection={{ name: 'Stalls', line: found.length ? `${found.length} of ${MOUNTS.length} mounts found. Open the stalls to pick what ${name} rides.` : 'The stalls are empty for now. Mounts you find will rest here.', open: 'Open the stalls' }}
      residents={resting.map((m) => (
        <MountSprite key={m.id} ride={{ mount: m, shiny: !ownsMount(m.id, false, earned) }} className="h-[95%] w-[150%] shrink-0" />
      ))}
    >
      <Stable state={state} earned={earned} />
    </WalkRoom>
  )
}

function Stable({ state, earned }: { state: PetState; earned: Record<string, string> }) {
  const { mutate: save, isPending } = useSavePet()
  const ride = rideOf(state.drawn)
  const pick = (r: Ride | null) => save({ wearing: outfit(state.wearing, state.color, state.buddy, rideTag(r)) })
  const name = state.name || 'Fico'
  const plain = MOUNTS.filter((m) => ownsMount(m.id, false, earned)).length
  const shiny = MOUNTS.filter((m) => ownsMount(m.id, true, earned)).length
  const met = useMemo(() => new Set([...state.bosses, ...state.beaten]), [state.bosses, state.beaten])

  return (
    <div className="grid gap-7">
      <section aria-labelledby="ride-h" className={box}>
        <h2 id="ride-h" className="font-heading text-lg font-semibold text-foreground">
          {name} is riding
        </h2>
        {ride ? (
          <div className="mt-3 flex items-center gap-4">
            <MountSprite ride={ride} label={ride.mount.name} className="h-24 w-28 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-heading text-xl leading-tight text-foreground">{ride.mount.name}</span>
                <RarityTag found={tag(ride.mount.rarity, ride.shiny)} />
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{ride.mount.about}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{helpLine(ride.mount.rarity)}</p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{plain || shiny ? `Saddle up a mount below and ${name} will ride it on the Map.` : 'No mount yet. Win wild fights in tall grass and boss fights on days you log, and one may let you ride it.'}</p>
        )}
        {ride && (
          <button type="button" disabled={isPending} onClick={() => pick(null)} className={cn(pill, 'mt-3 bg-secondary text-foreground')}>
            Walk instead
          </button>
        )}
      </section>

      <section aria-labelledby="stable-h">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 id="stable-h" className="font-heading text-lg font-semibold text-foreground">
            Your stable
          </h2>
          <span className="text-sm text-muted-foreground">
            {plain} of {MOUNTS.length} found{shiny ? ` · ${shiny} Shiny` : ''}
          </span>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4">
          {MOUNTS.map((m) => (
            <li key={m.id}>
              <Tile mount={m} earned={earned} met={'wild' in m.from || 'gift' in m.from || met.has(metKey(m)) || ownsMount(m.id, false, earned) || ownsMount(m.id, true, earned)} ride={ride} busy={isPending} onRide={pick} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mount-odds-h" className={box}>
        <h2 id="mount-odds-h" className="font-heading text-lg font-semibold text-foreground">
          How they are found
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Each land has a mount that runs with the wild monsters in its tall grass, and bosses carry the rarer ones. Win on a day you log and it may let you ride it, once per land or boss a day. A mount you already have can come back Shiny.
        </p>
        <ul className="mt-3 grid gap-1.5">
          {RARITY_ORDER.map((r) => (
            <li key={r} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
              <RarityTag found={tag(r)} />
              <span className="tabular-nums text-muted-foreground">{helpLine(r)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">The HP and block only help in your own fights on days you log, and with a sub pet they stay under one level. Levels make your pet strong, never money.</p>
      </section>
    </div>
  )
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`
/** The boss or monster that carries it ('' for land and gift mounts). */
const metKey = (m: Mount) => ('boss' in m.from ? m.from.boss : 'foe' in m.from ? m.from.foe : '')
const whereFrom = (m: Mount, met: boolean) =>
  'gift' in m.from ? 'Christmas gift' : 'wild' in m.from ? `Tall grass in ${landInfo(m.from.wild as Parameters<typeof landInfo>[0]).name}` : 'boss' in m.from ? (met ? `From ${bossById(m.from.boss)?.name}` : 'From a boss not met yet') : met ? `From ${monsterById(metKey(m))?.name}` : 'From a monster not met yet'

function Tile({ mount, earned, met, ride, busy, onRide }: { mount: Mount; earned: Record<string, string>; met: boolean; ride: Ride | null; busy: boolean; onRide: (r: Ride) => void }) {
  const has = ownsMount(mount.id, false, earned)
  const shiny = ownsMount(mount.id, true, earned)
  const any = has || shiny
  const on = (s: boolean) => ride?.mount.id === mount.id && ride.shiny === s
  return (
    <article className={cn('flex h-full flex-col items-center gap-1 border-2 border-(--ink) px-2 py-3 text-center', any ? 'bg-card' : 'bg-secondary')} aria-label={any ? `${mount.name}, ${mountRarityName(mount.rarity)}` : `Not found yet, ${mountRarityName(mount.rarity)}`}>
      <span className="relative">
        <MountSprite ride={{ mount, shiny: shiny && !has }} hidden={!any} className="h-20 w-24" />
        {has && shiny && <Sparkle className="absolute -right-2 -top-1 size-4" />}
      </span>
      <span className={cn('text-sm font-semibold leading-tight', any ? 'text-foreground' : 'text-muted-foreground')}>{any ? mount.name : '???'}</span>
      <RarityTag found={tag(mount.rarity)} />
      <span className="text-[11px] leading-tight text-muted-foreground">
        {whereFrom(mount, met)} · {'gift' in mount.from ? 'Dec 25' : pct(mount.chance)}
      </span>
      {any && (
        <span className="mt-auto flex w-full flex-col gap-1 pt-1">
          {has && <RideButton on={on(false)} busy={busy} label="Ride" onClick={() => onRide({ mount, shiny: false })} />}
          {shiny && <RideButton on={on(true)} busy={busy} label="Ride Shiny" onClick={() => onRide({ mount, shiny: true })} />}
        </span>
      )}
    </article>
  )
}

function RideButton({ on, busy, label, onClick }: { on: boolean; busy: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" disabled={on || busy} aria-pressed={on} onClick={onClick} className={cn(pill, 'h-11 w-full px-2 text-xs', on ? 'bg-primary text-primary-foreground disabled:opacity-100' : 'bg-secondary text-foreground')}>
      {on ? 'Riding' : label}
    </button>
  )
}
