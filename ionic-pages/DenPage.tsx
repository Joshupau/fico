'use client'

// The Den, on the Map: a room the pet walks into, with Old Moss the keeper and the beds where the sub pets
// found so far rest. Walk up to the beds to open the list and pick the one that follows the pet. Every
// monster and boss has one, and a win on a day you logged can very rarely bring it home. Rules in
// utils/sub-pets.ts, the room in components/pet/walk-room.tsx.

import { useMemo } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import { BattleScreen } from '@/components/pet/battle-screen'
import { WalkRoom } from '@/components/pet/walk-room'
import { RarityTag, Sparkle, SubPetSprite } from '@/components/pet/sub-pet-art'
import { usePetGame } from '@/hooks/use-pet-game'
import { cn } from '@/lib/utils'
import { Gate } from '@/ionic-pages/PetPage'
import { useSavePet } from '@/queries/user/pet/pet'
import { monsterById } from '@/utils/battle'
import { bossById } from '@/utils/bosses'
import { outfit, type PetState } from '@/utils/pet'
import { RARITY_ORDER, SUB_PETS, SUB_RARITY, buddyOf, buddyTag, ownsSubPet, type Found, type SubPet } from '@/utils/sub-pets'

const box = 'game-window p-4'
const pill =
  'inline-flex h-11 items-center justify-center gap-1.5 border-2 border-(--ink) px-3 text-sm font-semibold transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60'

export default function DenPage() {
  const game = usePetGame()
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <BattleScreen label="Den" fill>
          <Gate game={game}>{(state) => <DenRoom state={state} earned={game.pet?.earned ?? {}} />}</Gate>
        </BattleScreen>
      </IonContent>
    </IonPage>
  )
}

function DenRoom({ state, earned }: { state: PetState; earned: Record<string, string> }) {
  const name = state.name || 'Fico'
  const found = SUB_PETS.filter((s) => ownsSubPet(s.id, false, earned) || ownsSubPet(s.id, true, earned))
  const plain = SUB_PETS.filter((s) => ownsSubPet(s.id, false, earned)).length
  const met = useMemo(() => new Set([...state.beaten, ...state.bosses]), [state.beaten, state.bosses])
  const buddy = buddyOf(state.drawn)
  // Old Moss, the den keeper: a hello, a hint for the next one to find, and the rules.
  const lines = useMemo(() => {
    const hunt = SUB_PETS.find((s) => !ownsSubPet(s.id, false, earned) && met.has(s.from))
    const foe = hunt && (bossById(hunt.from) ?? monsterById(hunt.from))?.name
    return [
      plain ? `Welcome back, ${name}. ${plain} of ${SUB_PETS.length} sub pets sleep here now.` : `Welcome to the Den, ${name}. It is quiet. Win a fight on a day you log, and someone small may follow you home.`,
      hunt ? `I hear ${hunt.name} hides near ${foe}. Beat it on a day you log and see.` : `Meet more monsters on the Map. Every one of them has a little friend.`,
      'Already have one? The next time, it may come back Shiny.',
      'They help a little in your own fights. Your level does the real work.',
    ]
  }, [earned, met, name, plain])

  // The ones resting on the beds: found, and not the one out walking with the pet.
  const resting = found.filter((s) => s.id !== buddy?.pet.id).slice(0, 3)
  return (
    <WalkRoom
      room="den"
      state={state}
      title="Den"
      lines={lines}
      collection={{ name: 'Sub pet beds', line: found.length ? `${found.length} of ${SUB_PETS.length} sub pets found. Open the beds to pick who follows ${name}.` : 'The beds are empty for now. Sub pets you find will rest here.', open: 'Open the beds' }}
      residents={resting.map((s) => (
        <SubPetSprite key={s.id} found={{ pet: s, shiny: !ownsSubPet(s.id, false, earned) }} className="h-[70%] w-[85%]" />
      ))}
    >
      <Den state={state} earned={earned} />
    </WalkRoom>
  )
}

function Den({ state, earned }: { state: PetState; earned: Record<string, string> }) {
  const { mutate: save, isPending } = useSavePet()
  const buddy = buddyOf(state.drawn)
  const follow = (b: Found | null) => save({ wearing: outfit(state.wearing, state.color, buddyTag(b)[0] ?? null, state.ride) })
  const name = state.name || 'Fico'
  const plain = SUB_PETS.filter((s) => ownsSubPet(s.id, false, earned)).length
  const shiny = SUB_PETS.filter((s) => ownsSubPet(s.id, true, earned)).length
  const met = useMemo(() => new Set([...state.beaten, ...state.bosses]), [state.beaten, state.bosses])

  return (
    <div className="grid gap-7">
      <section aria-labelledby="follow-h" className={box}>
        <h2 id="follow-h" className="font-heading text-lg font-semibold text-foreground">
          Following {name}
        </h2>
        {buddy ? (
          <div className="mt-3 flex items-center gap-4">
            <SubPetSprite found={buddy} label={buddy.pet.name} className="h-20 w-24 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-heading text-xl leading-tight text-foreground">{buddy.pet.name}</span>
                <RarityTag found={buddy} />
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{buddy.pet.about}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">+{SUB_RARITY[buddy.pet.rarity].hp} HP in your own fights on days you log</p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{plain ? `Pick a sub pet below and it will walk beside ${name}.` : 'No sub pet yet. Win fights on days you log, and one may follow you home.'}</p>
        )}
        {buddy && (
          <button type="button" disabled={isPending} onClick={() => follow(null)} className={cn(pill, 'mt-3 bg-secondary text-foreground')}>
            Let it rest in the den
          </button>
        )}
      </section>

      <section aria-labelledby="den-h">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 id="den-h" className="font-heading text-lg font-semibold text-foreground">
            Your den
          </h2>
          <span className="text-sm text-muted-foreground">
            {plain} of {SUB_PETS.length} found{shiny ? ` · ${shiny} Shiny` : ''}
          </span>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4">
          {SUB_PETS.map((s) => (
            <li key={s.id}>
              <Tile sub={s} earned={earned} met={met.has(s.from)} buddy={buddy} busy={isPending} onFollow={follow} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="odds-h" className={box}>
        <h2 id="odds-h" className="font-heading text-lg font-semibold text-foreground">
          How they are found
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Each monster and boss has one sub pet. Beat it on a day you log and it may follow you home, once per foe a day. Bosses give better odds. A sub pet you already have can come back Shiny.
        </p>
        <ul className="mt-3 grid gap-1.5">
          {RARITY_ORDER.map((r) => {
            const odds = SUB_PETS.filter((s) => s.rarity === r).map((s) => s.chance)
            const lo = Math.min(...odds)
            const hi = Math.max(...odds)
            return (
              <li key={r} className="flex items-center justify-between gap-3 text-sm">
                <RarityTag found={{ pet: { ...SUB_PETS[0], rarity: r }, shiny: false }} />
                <span className="tabular-nums text-muted-foreground">
                  {pct(lo)}
                  {hi !== lo ? ` to ${pct(hi)}` : ''} a win · +{SUB_RARITY[r].hp} HP
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">The HP help is always less than one level, and only in your own fights. Levels make your pet strong, never money.</p>
      </section>
    </div>
  )
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`

function Tile({ sub, earned, met, buddy, busy, onFollow }: { sub: SubPet; earned: Record<string, string>; met: boolean; buddy: Found | null; busy: boolean; onFollow: (b: Found) => void }) {
  const has = ownsSubPet(sub.id, false, earned)
  const shiny = ownsSubPet(sub.id, true, earned)
  const any = has || shiny
  const foe = (bossById(sub.from) ?? monsterById(sub.from))?.name
  const shown: Found = { pet: sub, shiny: shiny && !has }
  const on = (s: boolean) => buddy?.pet.id === sub.id && buddy.shiny === s
  return (
    <article className={cn('flex h-full flex-col items-center gap-1 border-2 border-(--ink) px-2 py-3 text-center', any ? 'bg-card' : 'bg-secondary')} aria-label={any ? `${sub.name}, ${SUB_RARITY[sub.rarity].name}` : `Not found yet, ${SUB_RARITY[sub.rarity].name}`}>
      <span className="relative">
        <SubPetSprite found={shown} hidden={!any} className="h-14 w-16" />
        {has && shiny && <Sparkle className="absolute -right-2 -top-1 size-4" />}
      </span>
      <span className={cn('text-sm font-semibold leading-tight', any ? 'text-foreground' : 'text-muted-foreground')}>{any ? sub.name : '???'}</span>
      <RarityTag found={{ pet: sub, shiny: false }} />
      <span className="text-[11px] leading-tight text-muted-foreground">{met ? `From ${foe}` : 'From a foe not met yet'}</span>
      {any && (
        <span className="mt-auto flex w-full flex-col gap-1 pt-1">
          {has && <FollowButton on={on(false)} busy={busy} label="Follow" onClick={() => onFollow({ pet: sub, shiny: false })} />}
          {shiny && <FollowButton on={on(true)} busy={busy} label="Follow Shiny" onClick={() => onFollow({ pet: sub, shiny: true })} />}
        </span>
      )}
    </article>
  )
}

function FollowButton({ on, busy, label, onClick }: { on: boolean; busy: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" disabled={on || busy} aria-pressed={on} onClick={onClick} className={cn(pill, 'h-11 w-full px-2 text-xs', on ? 'bg-primary text-primary-foreground disabled:opacity-100' : 'bg-secondary text-foreground')}>
      {on ? 'Following' : label}
    </button>
  )
}
