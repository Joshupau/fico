'use client'

// Most active days: a leaderboard of pets ranked by how many days their owners used Fico, this month or
// all time, for everyone or just friends. Only pet cards and day counts: never money, never usernames.
// The server counts the days (migration 0085), the same way the pet counts a logged day, so logging lots
// on one day or typing in old entries doesn't move anyone up. Data: queries/user/friends/ranks.ts.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { EmptyState } from '@/components/peacock-mascot'
import { PixelPet } from '@/components/pet/pixel-pet'
import { Plate } from '@/components/pet/game-ui'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { usePetGame } from '@/hooks/use-pet-game'
import { cardFor, useSocialSync } from '@/hooks/use-social-sync'
import { useBoard, useSetOnBoard, type BoardPeriod, type BoardRow, type BoardScope } from '@/queries/user/friends/ranks'
import { useBattleHand } from '@/store/battle-store'
import { cn } from '@/lib/utils'

const card = 'rounded-3xl border border-border bg-card shadow-ios'

const SCOPES: { value: BoardScope; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'friends', label: 'Friends' },
]
const PERIODS: { value: BoardPeriod; label: string }[] = [
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
]

/** Gold, silver and bronze for the top three places. */
const MEDAL: Record<number, string> = {
  1: 'bg-gold text-white',
  2: 'bg-[#9AA3AE] text-white',
  3: 'bg-[#B0723A] text-white',
}

function Tabs<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-secondary p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${value === option.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

const dayWord = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

function Row({ r }: { r: BoardRow }) {
  return (
    <li
      className={cn('flex items-center gap-3 p-3 sm:p-4', r.isMe && 'bg-primary/5')}
      aria-label={`${r.rank ? `Place ${r.rank}` : 'Not ranked'}: ${r.isMe ? 'you, ' : ''}${r.petName}, level ${r.level}, ${dayWord(r.days)}`}
    >
      <span
        className={cn(
          'flex size-7 shrink-0 items-center justify-center font-heading text-sm font-bold tabular-nums',
          r.rank && MEDAL[r.rank] ? MEDAL[r.rank] : r.isMe ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {r.rank ?? '–'}
      </span>
      <PixelPet piece={r.look} wear={r.wearing} spin={false} className="h-16 w-14 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate font-heading text-base font-bold text-foreground">{r.petName}</span>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {r.level}</span>
        </span>
        {r.isMe && <span className="block text-sm text-muted-foreground">{r.rank ? 'You' : 'You · hidden from Everyone'}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-heading text-xl font-bold leading-none text-foreground tabular-nums">{r.days}</span>
        <span className="block text-xs text-muted-foreground">{r.days === 1 ? 'day' : 'days'}</span>
      </span>
    </li>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your pet</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">Most active days</h1>
          <div className="mt-5 space-y-6">{children}</div>
        </main>
      </IonContent>
    </IonPage>
  )
}

export default function RanksPage() {
  const { state } = usePetGame({ drive: true })
  // Keeps your pet card (name, look, level) up to date, so your row matches your pet.
  useSocialSync(state)
  const savedHand = useBattleHand((s) => s.hand)
  const [scope, setScope] = useState<BoardScope>('everyone')
  const [period, setPeriod] = useState<BoardPeriod>('month')
  const mine = state ? cardFor(state, savedHand) : null
  const me = { petName: mine?.petName || 'Fico', look: mine?.look ?? 'egg', wearing: mine?.wearing ?? [], level: mine?.level ?? 1 }
  const { data: board, isLoading } = useBoard(scope, period, me)
  const { mutate: setOnBoard, isPending: saving } = useSetOnBoard()

  const rows = board?.rows ?? []
  const others = rows.filter((r) => !r.isMe).length

  return (
    <Shell>
      <section className={cn(card, 'p-4 sm:p-5')}>
        <Plate title={scope === 'friends' ? 'You and your friends' : 'All Fico players'} icon="crown" />
        <div className="flex flex-wrap gap-2">
          <Tabs label="Who" options={SCOPES} value={scope} onChange={setScope} />
          <Tabs label="When" options={PERIODS} value={period} onChange={setPeriod} />
        </div>
        <div className="mt-4">
          {isLoading ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : !board ? (
            <EmptyState pose="advisor" title="The board isn't set up yet" description="Check your connection and open this page again." />
          ) : (
            <ul className="-mx-4 divide-y divide-border border-y border-border sm:-mx-5">
              {rows.map((r, i) => (
                <Row key={r.isMe ? 'me' : `${r.petName}-${i}`} r={r} />
              ))}
              {others === 0 && (
                <li className="p-4 text-sm text-muted-foreground">
                  {scope === 'friends' ? (
                    <>
                      No friends here yet.{' '}
                      <Link to="/pet/friends" className="font-semibold text-primary">
                        Add a friend
                      </Link>{' '}
                      and see who logs more days.
                    </>
                  ) : (
                    'No one else has logged a day yet. Be the first!'
                  )}
                </li>
              )}
            </ul>
          )}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          A day counts when you log something in Fico. Lots of entries on one day still count once, and old entries don&rsquo;t fill old days.
        </p>
      </section>

      {board && (
        <section className={cn(card, 'flex items-center gap-4 p-4 sm:p-5')}>
          <div className="min-w-0 flex-1">
            <label htmlFor="on-board" className="text-sm font-semibold text-foreground">
              Show my pet on the Everyone board
            </label>
            <p className="mt-0.5 text-sm text-muted-foreground">Friends always see you on the Friends board.</p>
          </div>
          <Switch
            id="on-board"
            checked={board.onBoard}
            disabled={saving}
            onCheckedChange={(show) => setOnBoard(show, { onError: () => toast.error('Couldn\u2019t save that. Check your connection and try again.') })}
          />
        </section>
      )}

      <p className="px-1 text-sm text-muted-foreground">The board shows only pets: their name, look, level and days. Never your money or your username.</p>
    </Shell>
  )
}
