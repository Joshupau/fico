'use client'

import { Eye, EyeOff } from '@/components/ui/icons'
import { HomeField } from '@/components/pet/home-field'
import { PixelIcon } from '@/components/pet/pixel-icons'
import { MyPetAvatar } from '@/components/pet/my-pet'
import { QuestLog } from '@/components/pet/quest-log'
import { TextBox } from '@/components/pet/text-box'
import { usePetGame } from '@/hooks/use-pet-game'
import { TROPHIES } from '@/utils/pet'
import type { HomeScene } from '@/utils/pet-scene'
import { Skeleton } from '@/components/ui/skeleton'

export type Period = 'today' | 'week' | 'month'

export const PERIODS: { label: string; value: Period; phrase: string }[] = [
  { label: 'Today', value: 'today', phrase: 'today' },
  { label: 'Week', value: 'week', phrase: 'this week' },
  { label: 'Month', value: 'month', phrase: 'this month' },
]

interface FicoBalanceCardProps {
  /** What Fico has to say, typed in the text box. */
  note: string
  balance: string
  income: string
  expenses: string
  statsLoading?: boolean
  balanceLoading?: boolean
  noteLoading?: boolean
  period: Period
  onPeriodChange: (period: Period) => void
  showAmounts: boolean
  onToggleAmounts: () => void
  /** What the pet shows: tail fan from Safe to spend, a bill envelope, the evening nudge. */
  scene: HomeScene
}

/**
 * The top of the home screen, laid out like a handheld game's battle screen: the pet on a field
 * across from the next bill, a text box with what it has to say, and the balance card below.
 */
export function FicoBalanceCard({
  note,
  balance,
  income,
  expenses,
  statsLoading,
  balanceLoading,
  noteLoading,
  period,
  onPeriodChange,
  showAmounts,
  onToggleAmounts,
  scene,
}: FicoBalanceCardProps) {
  const { state } = usePetGame()
  const name = state?.name || 'Fico'
  return (
    <section>
      <HomeField scene={scene} />
      {/* Everything the field shows is also written here, a page at a time. */}
      <TextBox
        className="mb-4 mt-3"
        speaker={name}
        loading={noteLoading}
        pages={[note, scene.line].filter((p): p is string => !!p)}
      />
      <QuestLog className="mb-5" />

      {/* Balance */}
      <div className="relative overflow-hidden rounded-3xl bg-primary px-4 pb-4 text-white shadow-ios-lg">
        {/* Player card: a title strip, diagonal bands behind, the pet's portrait beside the total. */}
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.08] [background:repeating-linear-gradient(135deg,#fff_0_12px,transparent_12px_24px)]" />
        <div className="relative -mx-4 mb-3 flex items-center justify-between bg-[#003F80] px-4 py-1.5">
          <p className="font-heading text-lg leading-tight">Player card</p>
          {state && (
            <p className="text-xs font-semibold text-white/85">
              {state.trophyCount} of {TROPHIES.length} trophies
            </p>
          )}
        </div>
        <MyPetAvatar className="absolute right-4 top-14 h-20 w-20 border-2 border-(--ink)" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-white/85">Total balance</p>
            <button
              type="button"
              onClick={onToggleAmounts}
              aria-label={showAmounts ? 'Hide amounts' : 'Show amounts'}
              className="hit rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white"
            >
              {showAmounts ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {balanceLoading ? (
            <Skeleton className="mt-2 h-10 w-52 bg-white/20 sm:h-12" />
          ) : (
            <p className="mt-1 pr-24 font-heading text-3xl font-semibold tracking-tight tabular-nums sm:text-5xl">{balance}</p>
          )}

          <div role="group" aria-label="Time range" className="mt-4 inline-flex rounded-full bg-white/15 p-1 text-xs font-semibold">
            {PERIODS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={period === option.value}
                onClick={() => onPeriodChange(option.value)}
                className={`hit rounded-full px-3.5 py-1.5 transition-colors ${
                  period === option.value ? 'bg-white text-primary' : 'text-white/80 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="border-2 border-[#003F80] bg-white/12 p-2.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/75">
                <PixelIcon name="moneyIn" className="size-5 text-[#6FF0A3]" />
                Money in
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{statsLoading ? <Skeleton className="h-6 w-24 bg-white/20" /> : income}</p>
            </div>
            <div className="border-2 border-[#003F80] bg-white/12 p-2.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/75">
                <PixelIcon name="moneyOut" className="size-5 text-[#FFB08F]" />
                Money out
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{statsLoading ? <Skeleton className="h-6 w-24 bg-white/20" /> : expenses}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
