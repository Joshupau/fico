// What a won fight adds to the pet: the monster or boss marked beaten, the day's win, a loot roll and a
// (very rare) sub pet roll.
// Used by battles alone (BattlePage) and with others (TeamBattlePage).

import type { QueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { monsterById, winRewards } from '@/utils/battle'
import { bossById, bossRewards } from '@/utils/bosses'
import { DAILY_ID, dailyRewards } from '@/utils/daily-foe'
import { dropLine, rollDrop } from '@/utils/loot'
import { CLOTHES, PET_COLORS, type PetRow, type PetState } from '@/utils/pet'
import { rollSubPet, subDropLine } from '@/utils/sub-pets'
import { seasonOfBoss } from '@/utils/seasons'

const today = () => format(new Date(), 'yyyy-MM-dd')

/**
 * Saves the win and rolls for loot. Returns a line for the end of the battle. `helped` is for a boss that
 * is still asleep for this player (beaten in someone else's party): the day's win and loot, but not the
 * first-win XP and color, which wait until it wakes up for them too.
 */
export function saveFightWin(queryClient: QueryClient, state: PetState, id: string, helped = false): string | void {
  const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
  if (!pet) return
  // The monster of the day: the day's daily win and battle win, no loot (it is not a monster of a land).
  if (id === DAILY_ID) {
    const patch = dailyRewards(pet.earned, today())
    if (Object.keys(patch).length) savePet(queryClient, { earned: { ...pet.earned, ...patch } }).catch(() => toast.error('Could not save the win. Check your connection and try again.'))
    return
  }
  const b = bossById(id)
  const firstBoss = !!b && !helped && !(`boss:${id}` in pet.earned)
  const day = `win:${today()}`
  const extra = helped ? (day in pet.earned ? {} : { [day]: today() }) : b ? bossRewards(id, pet.earned, today()) : winRewards(id, pet.earned, today())
  // A boss's first win gives its color; after that, bosses roll for loot like monsters.
  const drop = firstBoss ? null : rollDrop(id, today(), pet.earned, state.dayCounted, pet.id)
  // Every win also rolls, very rarely, for the foe's sub pet (utils/sub-pets.ts).
  const sub = rollSubPet(id, today(), pet.earned, state.dayCounted, pet.id)
  const patch = { ...extra, ...(drop?.patch ?? {}), ...sub.patch }
  if (Object.keys(patch).length) savePet(queryClient, { earned: { ...pet.earned, ...patch } }).catch(() => toast.error('Could not save the win. Check your connection and try again.'))
  const foeName = (b ?? monsterById(id))!.name
  const season = seasonOfBoss(id)
  const lines = [
    firstBoss && season
      ? `You won the ${CLOTHES.find((c) => c.id === season.outfit)?.name}! Put it on in Dress up.`
      : firstBoss
        ? `The ${PET_COLORS.find((c) => 'from' in c && c.from === `boss:${id}`)?.name} pet color is yours!`
        : drop && dropLine(drop, foeName),
    subDropLine(sub, foeName),
  ].filter(Boolean)
  return lines.length ? lines.join(' ') : undefined
}
