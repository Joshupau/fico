'use client'

// The pet's state from its row plus what the app already knows (utils/pet.ts), and the one place
// that saves newly earned achievements and trophies and shows their pop-ups.

import { useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { playSound } from '@/lib/sound'
import { useHistory } from 'react-router-dom'
import { PixelPet } from '@/components/pet/pixel-pet'
import { celebrate, type Celebration } from '@/store/celebration-store'
import { currentPetName, savePet, usePetFacts, usePetRow } from '@/queries/user/pet/pet'
import {
  CLOTHES,
  NO_FACTS,
  achievementById,
  clothesBetween,
  evaluate,
  isTrophy,
  lookFor,
  outfit,
  trophyById,
  type Look,
  type PetFacts,
  type PetRow,
  type PetState,
} from '@/utils/pet'
import { giftMount, rideSpeedPct, rideTag } from '@/utils/mounts'

const today = () => format(new Date(), 'yyyy-MM-dd')

export const GREW: Record<Exclude<Look, 'egg'>, { title: (name: string) => string; message: string }> = {
  chick: { title: (n) => `${n} hatched!`, message: 'The egg cracked open, and the clothes still fit.' },
  young: { title: (n) => `${n} is growing up`, message: 'The first tail feathers are in, and a crest.' },
  peacock: { title: (n) => `${n} is a peacock!`, message: 'The whole tail fan is open.' },
}

// Two components on screen at once (a page and its pop-up) must not save or celebrate twice.
let busy = false
// After a failed save (table not on the server yet), wait a minute before trying again.
let failedAt = 0

export interface PetGame {
  pet: PetRow | null
  state: PetState | null
  facts: PetFacts
  loading: boolean
  /** False when the pets table isn't on the server yet. */
  available: boolean
}

export function usePetGame({ drive = false }: { drive?: boolean } = {}): PetGame {
  const queryClient = useQueryClient()
  const history = useHistory()
  const { data: pet, isLoading: petLoading } = usePetRow()
  const { data: facts, isLoading: factsLoading } = usePetFacts(pet?.createdAt)
  const day = today()
  // Wait for the facts: without them any pet works out as a level 1 egg, which would flash on every page.
  const state = useMemo(() => (pet && facts ? evaluate(pet, facts, day) : null), [pet, facts, day])

  useEffect(() => {
    if (!drive || !pet || !state || !facts || busy || Date.now() - failedAt < 60_000) return
    const levelUp = state.level > pet.levelSeen
    // A gift mount for opening Fico on its day (Santa's Sleigh on December 25).
    const gift = giftMount(day, pet.earned)
    if (state.fresh.length === 0 && !levelUp && !gift) return
    busy = true

    const earned = { ...pet.earned, ...gift?.patch }
    for (const k of state.fresh) earned[k] = day
    const patch = { ...(state.fresh.length || gift ? { earned } : {}), ...(levelUp ? { levelSeen: state.level } : {}) }
    savePet(queryClient, patch)
      .then(() => {
        const name = () => currentPetName(queryClient)
        const trophies = state.fresh.filter(isTrophy).map((id) => trophyById(id)!)
        const achievements = state.fresh.filter((id) => !isTrophy(id)).map((id) => achievementById(id)!)

        if (gift) {
          const tag = rideTag({ mount: gift.mount, shiny: false })!
          playSound('chest')
          celebrate({
            kind: 'confetti',
            title: () => `Merry Christmas, ${name()}!`,
            message: `A gift for opening Fico today: ${gift.mount.name}. Ride it on the Map, ${rideSpeedPct(gift.mount.rarity)}% faster than walking.`,
            highlight: 'New mount',
            extra: 'It waits for you at the Stable.',
            art: <PixelPet piece={lookFor(state.level)} wear={[...state.drawn.filter((w) => !w.startsWith('ride:')), tag]} ride="fit" className="mx-auto h-40 w-44" />,
            actionLabel: 'Ride it now',
            onAction: () => {
              savePet(queryClient, { wearing: outfit(state.wearing, state.color, state.buddy, tag) }).catch(() => {})
              history.push('/pet/world')
            },
          })
        }
        if (achievements.length || trophies.length) playSound('badge')
        // Small news: a toast.
        const shown = achievements
        if (shown.length === 1) {
          const a = shown[0]
          const piece = CLOTHES.find((c) => c.ach === a.id)
          toast.success(`${a.em} ${a.name} · +${a.xp} XP${piece ? `. Unlocked ${piece.em} ${piece.name}` : ''}`, { duration: 4000 })
        } else if (shown.length > 1) {
          toast.success(`${shown.length} achievements · +${shown.reduce((s, a) => s + a.xp, 0)} XP`, { duration: 4000 })
        }

        // Big news: a pop-up each, trophies first.
        if (trophies.length === 1) {
          const t = trophies[0]
          const piece = CLOTHES.find((c) => c.trophy === t.id)
          celebrate({
            kind: 'confetti',
            title: t.title,
            message: t.message,
            highlight: 'Trophy earned',
            extra: piece ? `New in the wardrobe: ${piece.em} ${piece.name}` : undefined,
            art: <PixelPet piece={t.id} className="mx-auto h-32 w-40" />,
            actionLabel: 'Put it on the shelf',
            onAction: () => history.push('/pet'),
          })
        } else if (trophies.length > 1) {
          celebrate({
            kind: 'confetti',
            title: `${trophies.length} trophies earned!`,
            message: trophies.map((t) => t.name).join(' · '),
            art: <PixelPet piece={trophies[0].id} className="mx-auto h-32 w-40" />,
            actionLabel: 'See the shelf',
            onAction: () => history.push('/pet'),
          })
        }

        if (levelUp) {
          const before = pet.levelSeen
          const after = state.level
          const look = lookFor(after)
          const grew = look !== lookFor(before) && look !== 'egg' ? GREW[look] : null
          const unlocked = clothesBetween(before, after)
          const news: Celebration = {
            kind: 'confetti',
            // Read when the pop-up opens: a rename while it waits shows the new name.
            title: () => (grew ? grew.title(name()) : `${name()} reached level ${after}`),
            message: grew ? grew.message : 'Stronger in battle, too: more HP and harder hits.',
            highlight: `Level ${after}`,
            extra: unlocked.length ? `New in the wardrobe: ${unlocked.map((c) => `${c.em} ${c.name}`).join(', ')}` : after === 12 ? 'Max level: the name turns gold.' : undefined,
            art: <PixelPet piece={look} wear={state.drawn} className="mx-auto h-36 w-40" />,
            evolution: grew ? { from: lookFor(before), to: look, wear: state.drawn, name } : undefined,
            actionLabel: unlocked.length ? 'Try it on' : 'Nice',
            onAction: () => history.push(unlocked.length ? '/pet/dress' : '/pet'),
          }
          // Growing up fills the screen: let the coin or the chest that caused it be seen first.
          // The evolution scene plays its own sounds.
          if (grew) setTimeout(() => celebrate(news), 1800)
          else {
            celebrate(news)
            playSound('grow')
          }
        }
      })
      .catch((e) => {
        failedAt = Date.now()
        console.warn('[pet] could not save what was earned', e?.message ?? e)
      })
      .finally(() => {
        busy = false
      })
  }, [drive, pet, state, facts, day, queryClient, history])

  return { pet: pet ?? null, state, facts: facts ?? NO_FACTS, loading: petLoading || (!!pet && factsLoading), available: petLoading || !!pet }
}
