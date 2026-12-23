'use client'

// Gamified Fico: the pet (name, level, streak) with its trophy shelf, the Dress up page and the
// Milestones page. Design source: Joshupau/Skills-Mods showcase/fico-gamified.html.

import { useState, type ReactNode } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import { Link } from 'react-router-dom'
import { format, subDays } from 'date-fns'
import { ChevronRight, Map as MapIcon, Shirt } from 'lucide-react'
import { EmptyState } from '@/components/peacock-mascot'
import { PixelIcon } from '@/components/pet/pixel-icons'
import { PixelPet } from '@/components/pet/pixel-pet'
import { FlagSprite } from '@/components/pet/pixel-sprites'
import { LevelBar, NameDialog, NameTag, StreakChip } from '@/components/pet/pet-parts'
import { Skeleton } from '@/components/ui/skeleton'
import { celebrate } from '@/store/celebration-store'
import { GREW, usePetGame, type PetGame } from '@/hooks/use-pet-game'
import { useSavePet } from '@/queries/user/pet/pet'
import { cn } from '@/lib/utils'
import {
  ACHIEVEMENTS,
  CLOTHES,
  GROW,
  LEVELS,
  LOOK_NAME,
  PET_COLORS,
  SLOTS,
  TROPHIES,
  lockText,
  lookBefore,
  outfit,
  owns,
  toggleWear,
  type PetState,
  type Slot,
} from '@/utils/pet'

export function Shell({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">{title}</h1>
          <div className="mt-5">{children}</div>
        </main>
      </IonContent>
    </IonPage>
  )
}

/** Loading and "couldn't load" states shared by the three pages. */
export function Gate({ game, children }: { game: PetGame; children: (state: PetState) => ReactNode }) {
  if (game.loading) return <Skeleton className="h-96 rounded-3xl" />
  if (!game.state) {
    return (
      <div className="rounded-3xl border border-border bg-card p-10 shadow-ios">
        <EmptyState pose="advisor" title="Your pet couldn't load" description="Check your connection and open this page again. Your pet and its progress are safe." />
      </div>
    )
  }
  return <>{children(game.state)}</>
}

const card = 'rounded-3xl border border-border bg-card shadow-ios'
const linkButton =
  'flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-transform duration-(--dur-press) active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/** The pet as a picture, with the name above it. */
function Stage({ state, onName, height = 'h-56', children }: { state: PetState; onName: () => void; height?: string; children?: ReactNode }) {
  const label = `${state.name || 'Fico'}, a ${LOOK_NAME[state.look].toLowerCase()}${state.wearing.length ? ` wearing ${state.wearing.map((id) => CLOTHES.find((c) => c.id === id)?.name.toLowerCase()).join(', ')}` : ''}. Drag or use the arrow keys to turn.`
  return (
    <div className="relative">
      <div className="flex justify-center pt-1">
        <NameTag state={state} onOpen={onName} />
      </div>
      <PixelPet piece={state.look} wear={state.drawn} turnable label={label} className={cn('mt-2 w-full', height)} />
      {children}
    </div>
  )
}

// --- the pet and its trophies ----------------------------------------------------------------------

export default function PetPage() {
  const game = usePetGame({ drive: true })
  const [naming, setNaming] = useState(false)
  return (
    <Shell eyebrow="Levels, clothes and trophies" title="Pet">
      <Gate game={game}>
        {(state) => (
          <>
            <section className={cn(card, 'p-4 sm:p-5')} aria-label="Your pet">
              <Stage state={state} onName={() => setNaming(true)} height="h-64" />
              <div className="mt-1 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <span>
                  {LOOK_NAME[state.look]} · Level {state.level}
                </span>
                <StreakChip streak={state.streak} />
              </div>
              <LevelBar state={state} className="mt-4" />
              <Link to="/pet/battle" className={cn(linkButton, 'mt-4 w-full bg-primary text-primary-foreground shadow-ios')}>
                <PixelIcon name="shield" className="h-4 w-4" />
                Battle a monster
              </Link>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Link to="/pet/dress" className={cn(linkButton, 'border border-border bg-secondary text-foreground')}>
                  <Shirt className="h-4 w-4" />
                  Dress up
                </Link>
                <Link to="/pet/milestones" className={cn(linkButton, 'border border-border bg-secondary text-foreground')}>
                  <MapIcon className="h-4 w-4" />
                  Trail
                </Link>
              </div>
            </section>

            <section className="mt-7" aria-labelledby="trophies-title">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 id="trophies-title" className="font-heading text-lg font-semibold text-foreground">
                  Trophies
                </h2>
                <span className="text-sm font-semibold text-gold">
                  {state.trophyCount} of {TROPHIES.length}
                </span>
              </div>
              <p className="mt-0.5 px-1 text-sm text-muted-foreground">Earned once, by real money milestones. +100 XP each.</p>
              <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
                {TROPHIES.map((t) => {
                  const on = state.earned.has(t.id)
                  return (
                    <li key={t.id} className="text-center" aria-label={`${t.name}: ${on ? 'earned' : `locked, ${t.how}`}`}>
                      <div className="relative">
                        <PixelPet piece={t.id} locked={!on} className="h-28 w-full" />
                        {/* the ledge the trophies stand on */}
                        <span aria-hidden="true" className="absolute inset-x-0 -bottom-1 h-2.5 rounded-[3px] bg-gradient-to-b from-muted to-secondary shadow-ios" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-foreground">{t.name}</p>
                      <p className={cn('text-xs', on ? 'text-gold' : 'text-muted-foreground')}>{on ? 'Earned · +100 XP' : t.how}</p>
                    </li>
                  )
                })}
              </ul>
            </section>
            <NameDialog open={naming} onOpenChange={setNaming} current={state.name} />
          </>
        )}
      </Gate>
    </Shell>
  )
}

// --- dress up --------------------------------------------------------------------------------------

export function PetDressPage() {
  const game = usePetGame({ drive: true })
  const [naming, setNaming] = useState(false)
  const [slot, setSlot] = useState<Slot | 'all'>('all')
  const { mutate: save } = useSavePet()
  return (
    <Shell eyebrow="Your pet" title="Dress up">
      <Gate game={game}>
        {(state) => {
          const owned = CLOTHES.filter((c) => owns(c, state.level, state.earned))
          // Unlocked pieces first, then locked ones in the order they unlock (sort is stable).
          const shown = CLOTHES.filter((c) => slot === 'all' || c.slot === slot).sort((a, b) => Number(owns(b, state.level, state.earned)) - Number(owns(a, state.level, state.earned)))
          const wear = (id: string) => save({ wearing: outfit(toggleWear(state.wearing, id), state.color) })
          return (
            <>
              <section className="relative rounded-3xl border border-border bg-[radial-gradient(circle_at_50%_70%,color-mix(in_srgb,var(--primary)_18%,transparent),transparent_70%),var(--card)] px-4 pb-4 pt-3 shadow-ios" aria-label="Your pet">
                <Stage state={state} onName={() => setNaming(true)} height="h-60" />
                <button
                  type="button"
                  onClick={() => save({ wearing: outfit([], state.color) })}
                  disabled={state.wearing.length === 0}
                  className="absolute bottom-3 right-3 rounded-full bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-opacity hover:text-foreground disabled:opacity-40"
                >
                  Take all off
                </button>
              </section>

              <h2 id="pet-color" className="mt-6 px-1 font-heading text-lg font-semibold text-foreground">
                Color
              </h2>
              <div role="group" aria-labelledby="pet-color" className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {PET_COLORS.map((c) => {
                  const on = state.color === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => save({ wearing: outfit(state.wearing, c.id) })}
                      className={cn(
                        'grid min-h-16 justify-items-center gap-1 rounded-2xl border px-1 py-2 transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        on ? 'border-gold bg-gold/10' : 'border-border bg-card'
                      )}
                    >
                      <span aria-hidden="true" className="grid size-7 grid-cols-[2fr_1fr] border-2 border-(--ink)">
                        <span style={{ backgroundColor: c.body }} />
                        <span style={{ backgroundColor: c.accent }} />
                      </span>
                      <span className={cn('text-xs font-semibold leading-tight', on ? 'text-gold' : 'text-foreground')}>{c.name}</span>
                    </button>
                  )
                })}
              </div>
              {state.look === 'egg' && <p className="mt-2 px-1 text-xs text-muted-foreground">An egg only shows it in its speckles. It really shows once your pet hatches.</p>}

              <div className="mt-6 flex items-baseline justify-between gap-3 px-1">
                <h2 className="font-heading text-lg font-semibold text-foreground">Wardrobe</h2>
                <span className="text-sm text-muted-foreground">
                  {owned.length} of {CLOTHES.length} unlocked
                </span>
              </div>
              <div role="group" aria-label="Show" className="-mx-1 mt-2 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {([['all', 'All'], ...Object.entries(SLOTS)] as [Slot | 'all', string][]).map(([k, n]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={slot === k}
                    onClick={() => setSlot(k)}
                    className={cn(
                      'min-h-9 shrink-0 rounded-full border px-2.5 text-[13px] font-medium transition-colors',
                      slot === k ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {shown.map((c) => {
                  const has = owns(c, state.level, state.earned)
                  const on = state.wearing.includes(c.id)
                  const status = !has ? lockText(c) : on ? 'Wearing' : SLOTS[c.slot]
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!has}
                      aria-pressed={on}
                      onClick={() => wear(c.id)}
                      aria-label={`${c.name}, ${SLOTS[c.slot].toLowerCase()}: ${has ? (on ? 'wearing, press to take off' : 'press to wear') : `locked until ${lockText(c)}`}`}
                      className={cn(
                        'grid min-h-[92px] content-start justify-items-center gap-0.5 rounded-2xl border px-1 pb-2 pt-2.5 text-center transition-[transform,border-color] duration-(--dur-press) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        on ? 'border-gold bg-gold/10' : 'border-border bg-card',
                        has ? 'active:scale-[0.96]' : 'cursor-default'
                      )}
                    >
                      <span aria-hidden="true" className={cn('text-2xl leading-tight', !has && 'opacity-40 grayscale')}>
                        {c.em}
                      </span>
                      <span className={cn('text-xs font-semibold leading-tight', has ? 'text-foreground' : 'text-muted-foreground')}>{c.name}</span>
                      <span className={cn('text-[10.5px] leading-tight', on ? 'text-gold' : 'text-muted-foreground')}>
                        {!has && <span aria-hidden="true">🔒 </span>}
                        {status}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 px-1 text-xs text-muted-foreground">One item per slot: a new hat swaps out the old one.</p>
              <NameDialog open={naming} onOpenChange={setNaming} current={state.name} />
            </>
          )
        }}
      </Gate>
    </Shell>
  )
}

// --- milestones ------------------------------------------------------------------------------------

const ROW = 84
const nodeX = (i: number) => 28 + 56 * (0.5 + 0.5 * Math.sin(i * 1.1))
/** Trail points from stop `from` to stop `to` (the flag's foot), smoothed with a midpoint between stops. */
const trailPoints = (from: number, to: number) => {
  const pts: string[] = []
  for (let i = from; i <= to; i++) {
    pts.push(`${nodeX(i)},${i * ROW + 8 + 44}`)
    if (i < to) pts.push(`${(nodeX(i) + nodeX(i + 1)) / 2 + 10},${i * ROW + 8 + 44 + ROW / 2}`)
  }
  return pts.join(' ')
}

/** Plays the last evolution again. Nothing is earned or saved. */
function replayGrowth(state: PetState) {
  const from = lookBefore(state.look)
  if (!from || state.look === 'egg') return
  const name = state.name || 'Fico'
  celebrate({ kind: 'confetti', title: GREW[state.look].title(name), message: GREW[state.look].message, evolution: { from, to: state.look, wear: state.drawn, name: () => name } })
}

export function PetMilestonesPage() {
  const game = usePetGame({ drive: true })
  return (
    <Shell eyebrow="Your pet" title="Trail">
      <Gate game={game}>
        {(state) => {
          const logged = new Set([...game.facts.loggedDays, ...game.facts.activeDays])
          const last7 = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i))
          const streakGoals = ACHIEVEMENTS.filter((a) => a.streak && a.streak <= 14)
          return (
            <>
              <section className={cn(card, 'p-4 sm:p-5')}>
                <LevelBar state={state} />
                {state.look !== 'egg' && (
                  <button type="button" onClick={() => replayGrowth(state)} className={cn(linkButton, 'mt-4 w-full border border-border bg-secondary text-foreground')}>
                    <span aria-hidden="true" className="text-xs">▶</span>
                    Watch {state.name || 'Fico'} grow up again
                  </button>
                )}
              </section>

              <div className="mt-6 flex items-baseline justify-between gap-3 px-1">
                <h2 className="font-heading text-lg font-semibold text-foreground">The trail</h2>
                <span className="text-sm text-muted-foreground">{state.isMax ? 'All levels done' : `${state.levelSpan - state.intoLevel} XP to level ${state.level + 1}`}</span>
              </div>
              <p className="mt-0.5 px-1 text-sm text-muted-foreground">
                {state.name || 'Your pet'} walks one stop per level. Clothes wait at the stop where they&apos;re won; trophies stand beside the path.
              </p>
              {/* One trail instead of a level list and a trophy shelf: stops are levels (a flag each, green once
                  passed), the pet stands at the stop it has reached, and each trophy is a landmark by a stop. */}
              <ol className={cn(card, 'relative mt-3 overflow-hidden')} aria-label="Levels, what each one unlocks, and trophies" style={{ height: LEVELS.length * ROW + 16 }}>
                <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                  <polyline fill="none" className="stroke-secondary" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" points={trailPoints(0, LEVELS.length - 1)} />
                  <polyline fill="none" stroke="#E3AA45" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" points={trailPoints(0, state.level - 1)} />
                  <polyline fill="none" stroke="#C2841B" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" points={trailPoints(0, state.level - 1)} />
                </svg>
                {LEVELS.map((xp, i) => {
                  const n = i + 1
                  const done = n < state.level
                  const now = n === state.level
                  const rewards = [...(GROW[n] ? [GROW[n][1]] : []), ...CLOTHES.filter((c) => c.level === n || (n === 1 && c.start)).map((c) => `${c.em} ${c.name}`)]
                  const trophy = TROPHIES[i - 2]
                  const got = trophy && state.earned.has(trophy.id)
                  return (
                    <li key={n} className="absolute inset-x-0" style={{ top: i * ROW + 8, height: ROW }} aria-current={now ? 'step' : undefined}>
                      <FlagSprite state={done ? 'done' : now ? 'now' : 'ahead'} className="absolute top-2 h-9 w-auto" style={{ left: nodeX(i) - 6 }} />
                      {now && (
                        <PixelPet
                          piece={state.look}
                          wear={state.drawn}
                          spin={false}
                          label={`${state.name || 'Your pet'} is here`}
                          className="absolute -top-3 h-16 w-14"
                          style={{ left: nodeX(i) + 14 }}
                        />
                      )}
                      <div className="absolute top-3 text-xs leading-snug text-muted-foreground" style={{ left: nodeX(i) + (now ? 74 : 36), right: trophy ? 76 : 12 }}>
                        <span className={cn('block text-[13.5px] font-semibold', done || now ? 'text-foreground' : 'text-muted-foreground')}>
                          Level {n}
                          {now ? " · you're here" : ''}
                        </span>
                        <span className="line-clamp-2">{rewards.join(' · ')}</span>
                        <span className="block opacity-70">{xp} XP</span>
                      </div>
                      {trophy && (
                        <div className="absolute right-2 top-0 w-16 text-center" aria-label={`Trophy, ${trophy.name}: ${got ? 'earned' : `locked, ${trophy.how}`}`} role="img">
                          <PixelPet piece={trophy.id} locked={!got} spin={false} className={cn('h-12 w-full', !got && 'opacity-40')} />
                          <span className={cn('block truncate text-[10.5px] font-medium', got ? 'text-foreground' : 'text-muted-foreground')}>{trophy.name}</span>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>

              <section className={cn(card, 'mt-6 p-4 sm:p-5')} aria-label="Logging streak">
                <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5">
                  <div className="row-span-2 min-w-16 text-center font-heading text-[34px] font-bold leading-none text-warning">
                    {state.streak}
                    <span className="mt-1 block font-sans text-[11px] font-semibold text-muted-foreground">day{state.streak === 1 ? '' : 's'}</span>
                  </div>
                  <p className="text-sm">
                    <span className="font-semibold text-foreground">{state.streak ? 'On a streak' : 'No streak yet'}</span>{' '}
                    <span className="text-xs text-muted-foreground">· best {state.best}</span>
                  </p>
                  <ol className="flex gap-1.5" aria-label="Last 7 days">
                    {last7.map((d, i) => {
                      const on = logged.has(format(d, 'yyyy-MM-dd'))
                      return (
                        <li
                          key={i}
                          aria-label={`${format(d, 'EEEE')}: ${on ? 'logged' : 'not logged'}`}
                          className={cn('grid h-[22px] flex-1 place-items-center rounded-[7px] text-[10px]', on ? 'bg-warning/25 text-warning' : 'bg-secondary text-muted-foreground')}
                        >
                          {i === 6 ? 'Today' : ''}
                        </li>
                      )
                    })}
                  </ol>
                </div>
                <div className="mt-3 flex gap-1.5">
                  {streakGoals.map((a) => {
                    const c = CLOTHES.find((x) => x.ach === a.id)!
                    const got = state.earned.has(a.id)
                    return (
                      <span key={a.id} className={cn('flex-1 rounded-xl px-1 py-1.5 text-center text-[11.5px]', got ? 'bg-gold/15 text-gold' : 'bg-secondary text-muted-foreground')}>
                        {a.streak} days
                        <br />
                        {c.em} {c.name}
                      </span>
                    )
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Missing a day only resets the streak. Levels, clothes and trophies are never taken away.</p>
              </section>

              <div className="mt-6 flex items-baseline justify-between gap-3 px-1">
                <h2 className="font-heading text-lg font-semibold text-foreground">Achievements</h2>
                <span className="text-sm text-muted-foreground">
                  {state.achievementCount} of {ACHIEVEMENTS.length}
                </span>
              </div>
              <ul className={cn(card, 'mt-2 divide-y divide-border px-4')}>
                {ACHIEVEMENTS.map((a) => {
                  const got = state.earned.has(a.id)
                  const c = CLOTHES.find((x) => x.ach === a.id)
                  const prog = a.streak && !got ? ` · ${Math.min(state.best, a.streak)}/${a.streak}` : ''
                  const body = (
                    <>
                      <span aria-hidden="true" className={cn('grid size-[38px] shrink-0 place-items-center rounded-xl text-lg', got ? 'bg-gold/15' : 'bg-secondary opacity-60 grayscale')}>
                        {a.em}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">{a.name}</span>
                        <span className="block text-xs leading-snug text-muted-foreground">
                          {a.how}
                          {prog}
                          {c ? ` · unlocks ${c.em} ${c.name}` : ''}
                        </span>
                      </span>
                      <span className={cn('shrink-0 text-right text-[12.5px] font-semibold', got ? 'text-gold' : 'text-muted-foreground')}>
                        {got ? '✓ ' : ''}+{a.xp} XP
                      </span>
                      {!got && a.href && <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    </>
                  )
                  return (
                    <li key={a.id}>
                      {!got && a.href ? (
                        <Link to={a.href} className="flex min-h-14 items-center gap-3 py-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex min-h-14 items-center gap-3 py-2.5">{body}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )
        }}
      </Gate>
    </Shell>
  )
}
