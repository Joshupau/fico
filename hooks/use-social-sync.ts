'use client'

// Keeps the friends side up to date from Home (where the app opens):
// - redeems an invite code kept from the sign-up link, once, after sign-in
// - puts the pet's name, shape, outfit, level and streak on the pet card friends see, when they change
// Both need the server and simply try again next time when offline.

import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { FRIENDS_KEY, PET_CARD_FIELDS, addFriend, redeemReferral, saveMyCard, type PetCard } from '@/queries/user/friends/friends'
import { PET_FACTS_KEY } from '@/queries/user/pet/pet'
import { clearReferral, pendingReferral } from '@/utils/referral'
import { useBattleHand } from '@/store/battle-store'
import { validHand } from '@/utils/battle'
import type { PetState } from '@/utils/pet'

const CARD_KEY = 'fico.petCard'
let redeeming = false
let savingCard = false

/** The pet as friends see it and fight it: clothes plus colour, level, streak and the battle hand. */
export function cardFor(state: PetState, savedHand: string[] = []): PetCard {
  return { petName: state.name, look: state.look, wearing: state.drawn, level: state.level, streak: state.streak, best: state.best, hand: validHand(savedHand, state) }
}

export function useSocialSync(state: PetState | null) {
  const queryClient = useQueryClient()

  // An invite link opened before sign-up: make the two friends and give both the reward.
  useEffect(() => {
    const code = pendingReferral()
    if (!code || redeeming || process.env.NEXT_PUBLIC_BACKEND !== 'supabase') return
    redeeming = true
    redeemReferral(code)
      .then(async (result) => {
        if (result === 'ok') {
          toast.success('You and your friend are now friends in Fico. You both got the Friendship scarf!', { duration: 5000 })
        } else if (result === 'too_late') {
          // Someone who already had an account opened a friend's link: send a friend request instead.
          const sent = await addFriend(code).catch(() => null)
          if (sent === 'sent') toast.success('Friend request sent')
          else if (sent === 'accepted') toast.success('You are now friends')
        }
        clearReferral()
        queryClient.invalidateQueries({ queryKey: FRIENDS_KEY })
        queryClient.invalidateQueries({ queryKey: PET_FACTS_KEY })
      })
      // Tables not on the server yet, or offline: keep the code and try next time.
      .catch((e) => console.warn('[friends] could not use the invite code', e?.message ?? e))
      .finally(() => {
        redeeming = false
      })
  }, [queryClient])

  // The pet card: saved only when something friends see has changed.
  const savedHand = useBattleHand((s) => s.hand)
  const card = state ? cardFor(state, savedHand) : null
  // Also saved once a day, so another account on this device, or a card lost on the server, catches up.
  const signature = card ? `${new Date().toDateString()}|${JSON.stringify(PET_CARD_FIELDS.map((k) => card[k]))}` : null
  useEffect(() => {
    if (!card || !signature || savingCard || typeof window === 'undefined') return
    if (window.localStorage.getItem(CARD_KEY) === signature) return
    savingCard = true
    saveMyCard(card)
      .then(() => window.localStorage.setItem(CARD_KEY, signature))
      .catch((e) => console.warn('[friends] could not update your pet card', e?.message ?? e))
      .finally(() => {
        savingCard = false
      })
    // card is rebuilt each render; signature says when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])
}
