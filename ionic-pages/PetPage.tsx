'use client'

// Gamified Fico: the pet (name, level, streak) with its trophy shelf, the Dress up page and the
// Trail map. Design source: Joshupau/Skills-Mods showcase/fico-gamified.html.

import { GuideButton } from '@/components/pet/guide'
import type { GuideId } from '@/utils/guides'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { useState, type ReactNode } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import { Link } from 'react-router-dom'
import { format, subDays } from 'date-fns'
import { ChevronDown, ChevronRight, Map as MapIcon, Pause, RotateCw, Shirt } from '@/components/ui/icons'
import { EmptyState } from '@/components/peacock-mascot'
import { BadgeCase } from '@/components/pet/badge-case'
import { PixelIcon } from '@/components/pet/pixel-icons'
import { PixelPet } from '@/components/pet/pixel-pet'
import { ScenerySprite, type SceneryKind } from '@/components/pet/page-sprites'
import { FlagSprite } from '@/components/pet/pixel-sprites'
import { SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { LevelBar, NameDialog, NameTag, StreakChip } from '@/components/pet/pet-parts'
import { Skeleton } from '@/components/ui/skeleton'
import { celebrate } from '@/store/celebration-store'
import { GREW, usePetGame, type PetGame } from '@/hooks/use-pet-game'
import { usePetSpinStore } from '@/store/pet-spin-store'
import { useSavePet } from '@/queries/user/pet/pet'
import { SubPetSprite } from '@/components/pet/sub-pet-art'
import { buddyOf } from '@/utils/sub-pets'
import { LANDS, landAt, type Land } from '@/utils/page-scenes'
import { cn } from '@/lib/utils'
import {
  ACHIEVEMENTS,
  CLOTHES,
  GROW,
  LEVELS,
  LOOK_NAME,
  PET_COLORS,
  colorLock,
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

export function Shell({ eyebrow, title, guide, children }: { eyebrow: string; title: string; /** Adds a "How it works" button under the title. */ guide?: GuideId; children: ReactNode }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">{title}</h1>
          <div className="mt-5">
            {guide && <GuideButton id={guide} />}
            {children}
          </div>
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
  const { spin, setSpin } = usePetSpinStore()
  const buddy = buddyOf(state.drawn)
  return (
    <div className="relative">
      <div className="flex justify-center pt-1">
        <NameTag state={state} onOpen={onName} />
      </div>
      <PixelPet piece={state.look} wear={state.drawn} spin={spin} turnable label={label} className={cn('mt-2 w-full', height)} />
      {buddy && <SubPetSprite found={buddy} flip={false} label={`${buddy.pet.name}, your sub pet`} className="pointer-events-none absolute bottom-0 right-[14%] h-16 w-20" />}
      {/* With reduced motion the pet never turns on its own, so there is nothing to stop. */}
      <button
        type="button"
        onClick={() => setSpin(!spin)}
        className="absolute bottom-0 left-0 inline-flex h-11 items-center gap-1.5 border-2 border-(--ink) bg-card px-3 text-xs font-semibold text-foreground transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:hidden"
      >
        {spin ? <Pause className="h-3.5 w-3.5" /> : <RotateCw className="h-3.5 w-3.5" />}
        {spin ? 'Stop' : 'Spin'}
        <span className="sr-only"> the pet</span>
      </button>
      {children}
    </div>
  )
}

// --- the pet and its trophies ----------------------------------------------------------------------

const PET_TABS = ['pet', 'trophies'] as const
const TRAIL_TABS = ['trail', 'streak', 'badges'] as const

export default function PetPage() {
  const game = usePetGame({ drive: true })
  const [naming, setNaming] = useState(false)
  const [tab, setTab] = useSubTab(PET_TABS)
  return (
    <Shell eyebrow="Levels, clothes and trophies" title="Pet" guide="day">
      <Gate game={game}>
        {(state) => (
          <>
            <SubTabs
              label="Pet"
              tabs={[
                { value: 'pet', label: 'Pet' },
                { value: 'trophies', label: 'Trophies', badge: `${state.trophyCount}/${TROPHIES.length}` },
              ]}
              value={tab}
              onChange={setTab}
              className="mb-3"
            />
            {tab === 'pet' && (
            <TabPanel value="pet">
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
              <Link to="/pet/world" className={cn(linkButton, 'mt-3 w-full border border-border bg-secondary text-foreground')}>
                <PixelIcon name="signpost" className="h-4 w-4" />
                Walk the map
              </Link>
              <Link to="/pet/raids" className={cn(linkButton, 'mt-3 w-full border border-border bg-secondary text-foreground')}>
                <PixelIcon name="crown" className="h-4 w-4" />
                Raids with friends & loot bag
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
            </TabPanel>
            )}

            {tab === 'trophies' && (
            <TabPanel value="trophies">
            <section aria-labelledby="trophies-title">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 id="trophies-title" className="font-heading text-lg font-semibold text-foreground">
                  Trophies
                </h2>
                <span className="text-sm font-semibold text-gold">
                  {state.trophyCount} of {TROPHIES.length}
                </span>
              </div>
              <p className="mt-0.5 px-1 text-sm text-muted-foreground">Won once, by real money milestones. They never make Fico stronger: only levels do.</p>
              <div className="mt-3">
                <BadgeCase state={state} facts={game.facts} earnedOn={game.pet?.earned ?? {}} />
              </div>
            </section>
            </TabPanel>
            )}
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
  // Colors start folded away so the wardrobe sits right under the pet.
  const [colorsOpen, setColorsOpen] = useState(false)
  const { mutate: save } = useSavePet()
  return (
    <Shell eyebrow="Your pet" title="Dress up">
      <Gate game={game}>
        {(state) => {
          const owned = CLOTHES.filter((c) => owns(c, state.level, state.earned))
          // Unlocked pieces first, then locked ones in the order they unlock (sort is stable).
          const shown = CLOTHES.filter((c) => slot === 'all' || c.slot === slot).sort((a, b) => Number(owns(b, state.level, state.earned)) - Number(owns(a, state.level, state.earned)))
          const wear = (id: string) => save({ wearing: outfit(toggleWear(state.wearing, id), state.color, state.buddy, state.ride) })
          const current = PET_COLORS.find((c) => c.id === state.color) ?? PET_COLORS[0]
          return (
            <>
              <section className="relative rounded-3xl border border-border bg-[radial-gradient(circle_at_50%_70%,color-mix(in_srgb,var(--primary)_18%,transparent),transparent_70%),var(--card)] px-4 pb-4 pt-3 shadow-ios" aria-label="Your pet">
                <Stage state={state} onName={() => setNaming(true)} height="h-60" />
                <button
                  type="button"
                  onClick={() => save({ wearing: outfit([], state.color, state.buddy, state.ride) })}
                  disabled={state.wearing.length === 0}
                  className="absolute bottom-3 right-3 rounded-full bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-opacity hover:text-foreground disabled:opacity-40"
                >
                  Take all off
                </button>
              </section>

              <h2 className="mt-6 font-heading text-lg font-semibold text-foreground">
                <button
                  type="button"
                  id="pet-color"
                  aria-expanded={colorsOpen}
                  aria-controls="pet-color-list"
                  onClick={() => setColorsOpen((o) => !o)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-1 text-left"
                >
                  <span className="flex items-center gap-1.5">
                    <ChevronDown aria-hidden="true" className={cn('size-4 text-muted-foreground transition-transform duration-(--dur-press)', !colorsOpen && '-rotate-90')} />
                    Color
                  </span>
                  <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <span aria-hidden="true" className="grid size-5 grid-cols-[2fr_1fr] border-2 border-(--ink)">
                      <span style={{ backgroundColor: current.body }} />
                      <span style={{ backgroundColor: current.accent }} />
                    </span>
                    {current.name}
                  </span>
                </button>
              </h2>
              {colorsOpen && (
                <>
                  <div id="pet-color-list" role="group" aria-labelledby="pet-color" className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {PET_COLORS.map((c) => {
                      const on = state.color === c.id
                      const lock = state.colors.includes(c.id) ? null : colorLock(c.id)
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={on}
                          disabled={!!lock}
                          aria-label={lock ? `${c.name}, locked: ${lock}` : undefined}
                          onClick={() => save({ wearing: outfit(state.wearing, c.id, state.buddy, state.ride) })}
                          className={cn(
                            'grid min-h-16 justify-items-center gap-1 rounded-2xl border px-1 py-2 transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                            on ? 'border-gold bg-gold/10' : 'border-border bg-card',
                            lock && 'opacity-60'
                          )}
                        >
                          <span aria-hidden="true" className={cn('grid size-7 grid-cols-[2fr_1fr] border-2 border-(--ink)', lock && 'grayscale')}>
                            <span style={{ backgroundColor: c.body }} />
                            <span style={{ backgroundColor: c.accent }} />
                          </span>
                          <span className={cn('text-xs font-semibold leading-tight', on ? 'text-gold' : 'text-foreground')}>{c.name}</span>
                          {lock && <span className="text-[10px] leading-tight text-muted-foreground">{lock}</span>}
                        </button>
                      )
                    })}
                  </div>
                  {state.look === 'egg' && <p className="mt-2 px-1 text-xs text-muted-foreground">An egg only shows it in its speckles. It really shows once your pet hatches.</p>}
                </>
              )}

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
                        <PixelEmoji emoji={c.em} className="size-9" />
                      </span>
                      <span className={cn('text-xs font-semibold leading-tight', has ? 'text-foreground' : 'text-muted-foreground')}>{c.name}</span>
                      <span className={cn('text-[10.5px] leading-tight', on ? 'text-gold' : 'text-muted-foreground')}>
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

// --- the trail: a town map ---------------------------------------------------------------------------

const ROW = 100
/** A stop's place across the map, in % of its width: the path winds from side to side. */
const stopX = (i: number) => [22, 50, 74, 50, 24, 48, 76, 52, 24, 46, 74, 50][i % 12]
const stopY = (i: number) => i * ROW + 34

const LAND_ART: Record<Land, { ground: string; blade: string; path: string; edge: string; scenery: SceneryKind[] }> = {
  meadow: { ground: '#8FD69B', blade: '#6FBF80', path: '#F1DFB4', edge: '#C9A96A', scenery: ['flowers', 'rock', 'flowers'] },
  grove: { ground: '#6DBB74', blade: '#54A05D', path: '#EBD3A0', edge: '#B98F50', scenery: ['mango', 'tree', 'mango'] },
  lake: { ground: '#7CC8DC', blade: '#A6E2EC', path: '#E3C48D', edge: '#8A5423', scenery: ['lantern', 'rock', 'lantern'] },
  summit: { ground: '#C3CCDB', blade: '#A9B5C8', path: '#F4F7FB', edge: '#7D8BA1', scenery: ['peak', 'rock', 'peak'] },
}

/** The path between two stops as square stepping stones: gold where the pet has walked. */
function PathStones({ level }: { level: number }) {
  const stones: { x: number; y: number; walked: boolean; land: Land }[] = []
  for (let i = 0; i < LEVELS.length - 1; i++)
    for (let k = 1; k < 7; k++) {
      const t = k / 7
      stones.push({ x: stopX(i) + (stopX(i + 1) - stopX(i)) * t, y: stopY(i) + ROW * t, walked: i + 1 < level, land: landAt(t < 0.5 ? i + 1 : i + 2).id })
    }
  return (
    <>
      {stones.map((s, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 border-2"
          style={{ left: `${s.x}%`, top: s.y, backgroundColor: s.walked ? '#FFD064' : LAND_ART[s.land].path, borderColor: s.walked ? '#B5730E' : LAND_ART[s.land].edge }}
        />
      ))}
    </>
  )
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
  const [tab, setTab] = useSubTab(TRAIL_TABS)
  return (
    <Shell eyebrow="Your pet" title="Trail">
      <Gate game={game}>
        {(state) => {
          const logged = new Set([...game.facts.loggedDays, ...game.facts.activeDays])
          const rested = new Set(state.noSpend)
          const last7 = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i))
          const streakGoals = ACHIEVEMENTS.filter((a) => a.streak && a.streak <= 14)
          return (
            <>
              <SubTabs
                label="Trail"
                tabs={[
                  { value: 'trail', label: 'Trail' },
                  { value: 'streak', label: 'Streak', badge: state.streak },
                  { value: 'badges', label: 'Achievements', badge: `${state.achievementCount}/${ACHIEVEMENTS.length}` },
                ]}
                value={tab}
                onChange={setTab}
                className="mb-3"
              />
              {tab === 'trail' && (
              <TabPanel value="trail">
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
                {state.name || 'Your pet'} walks one stop per level, through four lands. Trophies stand beside the path.
              </p>
              {/* One town map: four lands, a stop per level, the path between them, and trophies as landmarks. */}
              <ol className="relative mt-3 overflow-hidden border-2 border-(--ink)" aria-label="Levels, what each one unlocks, and trophies" style={{ height: LEVELS.length * ROW }}>
                {LANDS.map((land) => {
                  const art = LAND_ART[land.id]
                  const rows = land.to - land.from + 1
                  return (
                    <li
                      key={land.id}
                      aria-hidden="true"
                      className="absolute inset-x-0 border-t-4 first:border-t-0"
                      style={{
                        top: (land.from - 1) * ROW,
                        height: rows * ROW,
                        backgroundColor: art.ground,
                        borderColor: art.blade,
                        backgroundImage: `linear-gradient(90deg, ${art.blade} 0 5px, transparent 5px), linear-gradient(90deg, ${art.blade} 0 3px, transparent 3px)`,
                        backgroundSize: '46px 3px, 62px 3px',
                        backgroundRepeat: 'repeat-x',
                        backgroundPosition: '12px 22px, 34px 74px',
                      }}
                    >
                      {Array.from({ length: rows }, (_, r) => {
                        const x = stopX(land.from - 1 + r)
                        return <ScenerySprite key={r} kind={art.scenery[r % 3]} className="absolute h-9 w-auto" style={{ top: r * ROW + 58, ...(x > 45 ? { left: '4%' } : { right: '5%' }) }} />
                      })}
                    </li>
                  )
                })}
                <li aria-hidden="true">
                  <PathStones level={state.level} />
                </li>
                {LEVELS.map((xp, i) => {
                  const n = i + 1
                  const done = n < state.level
                  const now = n === state.level
                  const land = LANDS.find((l) => l.from === n)
                  const rewards = [...(GROW[n] ? [GROW[n][1]] : []), ...CLOTHES.filter((c) => c.level === n || (n === 1 && c.start)).map((c) => c.name)]
                  const trophy = TROPHIES[i - 2]
                  const got = trophy && state.earned.has(trophy.id)
                  const x = stopX(i)
                  const right = x < 45 // the sign stands on the side with room
                  return (
                    <li key={n} className="absolute inset-x-0" style={{ top: i * ROW, height: ROW }} aria-current={now ? 'step' : undefined}>
                      <FlagSprite state={done ? 'done' : now ? 'now' : 'ahead'} className="absolute top-0 h-9 w-auto" style={{ left: `calc(${x}% - 6px)` }} />
                      {now && (
                        <PixelPet
                          piece={state.look}
                          wear={state.drawn}
                          spin={false}
                          label={`${state.name || 'Your pet'} is here`}
                          className="game-bob absolute -top-4 z-10 h-16 w-14"
                          style={{ left: `calc(${x}% - 28px)` }}
                        />
                      )}
                      <div
                        className={cn('absolute top-1 border-2 border-(--ink) px-2 py-1 text-xs leading-snug', done || now ? 'bg-white text-[#1B2A41]' : 'bg-[#E6EBF2] text-[#4A5A74]')}
                        style={right ? { left: `calc(${x}% + 36px)`, maxWidth: `calc(${100 - x}% - 112px)` } : { right: `calc(${100 - x}% + 36px)`, maxWidth: `calc(${x}% - 44px)` }}
                      >
                        {land && <span className="block font-heading text-sm leading-tight text-[#0066CC]">{land.name}</span>}
                        <span className="block text-[13px] font-semibold">
                          Level {n}
                          {now ? ' · here' : ''}
                        </span>
                        <span className="line-clamp-2">{rewards.join(', ')}</span>
                        <span className="block">{xp} XP</span>
                      </div>
                      {trophy && (
                        <div
                          className="absolute top-1 w-16 text-center"
                          style={{ right: 4 }}
                          aria-label={`Trophy, ${trophy.name}: ${got ? 'earned' : `locked, ${trophy.how}`}`}
                          role="img"
                        >
                          <PixelPet piece={trophy.id} locked={!got} spin={false} className={cn('h-11 w-full', !got && 'opacity-50')} />
                          <span className="block truncate bg-white/85 px-0.5 text-[10.5px] font-medium text-[#1B2A41]">{trophy.name}</span>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
              </TabPanel>
              )}

              {tab === 'streak' && (
              <TabPanel value="streak">
              <section className={cn(card, 'p-4 sm:p-5')} aria-label="Logging streak">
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
                      const key = format(d, 'yyyy-MM-dd')
                      const on = logged.has(key) || rested.has(key)
                      return (
                        <li
                          key={i}
                          aria-label={`${format(d, 'EEEE')}: ${logged.has(key) ? 'logged' : on ? 'nothing spent' : 'not logged'}`}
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
                        <PixelEmoji emoji={c.em} /> {c.name}
                      </span>
                    )
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">A day with nothing spent keeps your streak when you say so in Today’s quests. Missing a day only resets the streak.</p>
              </section>
              </TabPanel>
              )}

              {tab === 'badges' && (
              <TabPanel value="badges">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="font-heading text-lg font-semibold text-foreground">Achievements</h2>
                <span className="text-sm text-muted-foreground">
                  {state.achievementCount} of {ACHIEVEMENTS.length}
                </span>
              </div>
              <ul className={cn(card, 'mt-2 divide-y divide-border px-4')}>
                {ACHIEVEMENTS.map((a) => {
                  const got = state.earned.has(a.id)
                  const c = CLOTHES.find((x) => x.ach === a.id)
                  const prog = a.streak && !got ? ` · ${Math.min(state.best, a.streak)}/${a.streak}` : a.days && !got ? ` · ${Math.min(state.days, a.days)}/${a.days}` : ''
                  const body = (
                    <>
                      <span aria-hidden="true" className={cn('grid size-[38px] shrink-0 place-items-center rounded-xl text-lg', got ? 'bg-gold/15' : 'bg-secondary opacity-60 grayscale')}>
                        <PixelEmoji emoji={a.em} className="size-8" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">{a.name}</span>
                        <span className="block text-xs leading-snug text-muted-foreground">
                          {a.how}
                          {prog}
                          {c ? ` · unlocks ${c.name}` : ''}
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
              </TabPanel>
              )}
            </>
          )
        }}
      </Gate>
    </Shell>
  )
}
