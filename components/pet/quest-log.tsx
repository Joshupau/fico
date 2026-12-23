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
import { XP_PER_CHEST, canSayNoSpend, chestBonus, type PetRow } from '@/utils/pet'
import { challengeFor, dailyQuests } from '@/utils/quests'
import { cn } from '@/lib/utils'

const addDay = (day: string, n: number) => format(new Date(new Date(`${day}T12:00:00`).getTime() + n * 86_400_000), 'yyyy-MM-dd')

/** Link to the tracker's talent tree, with the points waiting to be spent. */
function TalentLink({ free }: { free: number }) {
  return (
    <Link to="/talents" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary">
      <span aria-hidden="true" className="text-xs">✦</span>
      Talent tree{free > 0 ? ` · ${free} point${free === 1 ? '' : 's'} to spend` : ''}
      <span aria-hidden="true" className="text-xs">▶</span>
    </Link>
  )
}

/** Today's two quests on Home (log something, the day's challenge) and the chest they open. One quiet line once it is open. */
export function QuestLog({ className }: { className?: string }) {
  const { state, facts, pet } = usePetGame()
  const queryClient = useQueryClient()
  const store = useQuestStore()
  const today = format(new Date(), 'yyyy-MM-dd')
  if (!state) return null

  if (state.chestToday) {
    return (
      <div className={cn('game-window flex flex-wrap items-center justify-between gap-x-4 px-4 py-1 text-sm text-muted-foreground', className)}>
        <p className="py-2">
          <span className="font-semibold text-success">✓ Quests done.</span> New ones tomorrow.
        </p>
        <TalentLink free={state.talent.free} />
      </div>
    )
  }

  const marks = store.day === today ? store.marks : []
  const { quests, allDone } = dailyQuests({ loggedToday: facts.loggedDays.includes(today), noSpendToday: state.noSpend.includes(today), today: facts.today, marks, day: today })
  const chestXp = XP_PER_CHEST + (pet ? chestBonus(pet.earned, today) : 0)
  const canSwap = state.perks.reroll && !marks.includes('reroll')
  const left = quests.filter((q) => !q.done).length
  const open = () => {
    const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
    if (!pet || `quest:${today}` in pet.earned) return
    savePet(queryClient, { earned: { ...pet.earned, [`quest:${today}`]: today } })
      .then(() => showChest(state.name || 'Fico', chestXp))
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
        <p className="text-xs text-muted-foreground">{allDone ? 'All done. Open the chest!' : `${left} to go for the chest: +${chestXp} XP and a talent point`}</p>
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
                  <span>
                    {q.name && <span className="mr-1.5 bg-gold/20 px-1 text-xs uppercase tracking-wide text-gold">{q.name}</span>}
                    {q.text}
                  </span>
                </Link>
              )}
              {q.id === 'challenge' && !q.done && canSwap && (
                <button type="button" onClick={() => store.mark(today, 'reroll')} className="min-h-11 text-xs font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
                  Swap
                </button>
              )}
              {q.id === 'log' && !q.done && pet && canSayNoSpend(pet.earned, today) && (
                <button type="button" onClick={nothingSpent} className="min-h-11 text-xs font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
                  Nothing spent
                </button>
              )}
            </li>
          ))}
        </ul>
        {state.perks.preview && <p className="text-xs text-muted-foreground">Tomorrow: {challengeFor(addDay(today, 1)).name}</p>}
        <TalentLink free={state.talent.free} />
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
