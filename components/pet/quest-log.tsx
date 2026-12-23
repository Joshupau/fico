'use client'

import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { showChest } from '@/components/pet/fed-toast'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { useQuestStore } from '@/store/quest-store'
import { XP_PER_CHEST, canSayNoSpend, type PetRow } from '@/utils/pet'
import { dailyQuests } from '@/utils/quests'
import { cn } from '@/lib/utils'

/** Today's three quests on Home, and the chest they open. One quiet line once the chest is open. */
export function QuestLog({ className }: { className?: string }) {
  const { state, facts, pet } = usePetGame()
  const queryClient = useQueryClient()
  const store = useQuestStore()
  const today = format(new Date(), 'yyyy-MM-dd')
  if (!state) return null

  if (state.chestToday) {
    return (
      <p className={cn('game-window px-4 py-2.5 text-sm text-muted-foreground', className)}>
        <span className="font-semibold text-success">✓ Quests done.</span> New ones tomorrow.
      </p>
    )
  }

  const { quests, allDone } = dailyQuests({ loggedToday: facts.loggedDays.includes(today), noSpendToday: state.noSpend.includes(today), wonToday: state.wonToday, marks: store.day === today ? store.marks : [] })
  const left = quests.filter((q) => !q.done).length
  const open = () => {
    const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
    if (!pet || `quest:${today}` in pet.earned) return
    savePet(queryClient, { earned: { ...pet.earned, [`quest:${today}`]: today } })
      .then(() => showChest(state.name || 'Fico'))
      .catch(() => toast.error('Could not open the chest. Check your connection and try again.'))
  }

  // Kept on the pet, so it gives the day's XP and holds the streak on every device.
  const nothingSpent = () => {
    const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
    if (!pet) return
    savePet(queryClient, { earned: { ...pet.earned, [`none:${today}`]: today } }).catch(() => toast.error('Could not save that. Check your connection and try again.'))
  }

  return (
    <section aria-labelledby="quests-title" className={cn('game-window flex items-stretch gap-3 px-4 pb-3 pt-2.5', className)}>
      <div className="min-w-0 flex-1">
        <h2 id="quests-title" className="font-heading text-lg leading-tight text-foreground">
          Today&apos;s quests
        </h2>
        <p className="text-xs text-muted-foreground">{allDone ? 'All done. Open the chest!' : `${left} to go for the chest, +${XP_PER_CHEST} XP`}</p>
        <ul className="mt-1">
          {quests.map((q) => (
            <li key={q.id} className="flex min-h-11 flex-wrap items-center gap-x-3">
              {q.done ? (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span aria-hidden="true" className="w-4 font-bold text-success">✓</span>
                  <span className="line-through">{q.text}</span>
                  <span className="sr-only">, done</span>
                </span>
              ) : (
                <Link to={q.href!} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary">
                  <span aria-hidden="true" className="w-4 text-xs text-primary">▶</span>
                  {q.text}
                </Link>
              )}
              {q.id === 'log' && !q.done && pet && canSayNoSpend(pet.earned, today) && (
                <button type="button" onClick={nothingSpent} className="min-h-11 text-xs font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
                  Nothing spent
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex w-24 shrink-0 flex-col items-center justify-center">
        <PixelPet piece="chest" locked={!allDone} spin={false} className={cn('h-18 w-22', allDone ? 'game-bob' : 'dark:brightness-[2.2]')} />
        {allDone && (
          <button type="button" onClick={open} className="mt-2 h-11 w-full bg-primary text-sm font-semibold text-primary-foreground">
            Open
          </button>
        )}
      </div>
    </section>
  )
}
