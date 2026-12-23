'use client'

// Friends reaching out, on any page: a live battle challenge (Siren sound, Accept or Not now) and new
// chat messages (a pop-up that opens the chat), and friend requests and accepts (the list refreshes live). Muted friends stay quiet. Listens over Supabase
// Realtime, and checks challenges again when the app comes back to the front.

import { useCallback, useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PixelPet } from '@/components/pet/pixel-pet'
import { CHALLENGE_SECONDS, incomingChallenges, myId, onChallenge, respond, type LiveMatch } from '@/queries/user/friends/live'
import { CHAT_SUMMARY_KEY, useAppPresence, useChatLive, useChatSummary, type ChatMessage, type ChatSummary } from '@/queries/user/friends/chat'
import { FRIENDS_KEY, useFriendsLive, type Friend, type FriendEvent } from '@/queries/user/friends/friends'
import { playSound } from '@/lib/sound'

const answered = new Set<string>()

export function ChallengeListener() {
  const history = useHistory()
  const [offer, setOffer] = useState<LiveMatch | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const queryClient = useQueryClient()
  const { data: summary } = useChatSummary()
  const mutedIds = new Set((summary ?? []).filter((c) => c.muted).map((c) => c.otherId))

  // A message from a friend: a pop-up that opens the chat, unless that chat is open or they're muted.
  const onMessage = useCallback(
    (msg: ChatMessage) => {
      const chats = queryClient.getQueryData<ChatSummary[]>(CHAT_SUMMARY_KEY) ?? []
      if (chats.find((c) => c.friendshipId === msg.friendshipId)?.muted) return
      const here = window.location.pathname
      if (here === '/pet/chat' && new URLSearchParams(window.location.search).get('f') === msg.friendshipId) return
      if (here === '/pet/live' && msg.matchId) return
      const friend = (queryClient.getQueryData<Friend[] | null>(FRIENDS_KEY) ?? []).find((f) => f.id === msg.friendshipId)
      playSound('open')
      toast(
        (t) => (
          <button
            type="button"
            onClick={() => {
              toast.dismiss(t.id)
              history.push(`/pet/chat?f=${msg.friendshipId}`)
            }}
            className="max-w-[18rem] text-left text-sm text-foreground"
          >
            <strong>{friend ? `@${friend.username}` : 'A friend'}</strong>: {msg.body.length > 80 ? `${msg.body.slice(0, 80)}\u2026` : msg.body}
          </button>
        ),
        { id: `chat-${msg.friendshipId}`, duration: 5000 }
      )
    },
    [history, queryClient]
  )
  useChatLive(onMessage)
  useAppPresence()

  // Friend requests: the list refreshes on its own; a new request or an accept gets a pop-up.
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    myId().then(setMe)
  }, [])
  const onFriend = useCallback(
    ({ kind, friend }: FriendEvent) => {
      if (kind === 'request' && window.location.pathname === '/pet/friends') return
      playSound('friend')
      toast(
        (t) => (
          <button
            type="button"
            onClick={() => {
              toast.dismiss(t.id)
              history.push('/pet/friends')
            }}
            className="max-w-[18rem] text-left text-sm text-foreground"
          >
            <strong>@{friend.username}</strong> {kind === 'request' ? 'wants to be friends. Tap to answer.' : 'accepted your friend request!'}
          </button>
        ),
        { id: `friend-${friend.id}`, duration: 5000 }
      )
    },
    [history]
  )
  useFriendsLive(me, onFriend)

  const check = useCallback(() => {
    incomingChallenges().then((list) => {
      const next = list.find((m) => !answered.has(m.id)) ?? null
      setOffer((was) => {
        if (next && next.id !== was?.id) playSound('challenged')
        return next
      })
    })
  }, [])

  useEffect(() => {
    let stop = () => {}
    let gone = false
    myId().then((me) => {
      if (!me || gone) return
      check()
      stop = onChallenge(me, check)
    })
    const onShow = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      gone = true
      stop()
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [check])

  useEffect(() => {
    if (!offer) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [offer])

  if (!offer || mutedIds.has(offer.challengerId)) return null
  const left = Math.max(0, Math.ceil((Date.parse(offer.createdAt) + CHALLENGE_SECONDS * 1000 - now) / 1000))
  if (left === 0) return null
  const rival = offer.sides[0]
  const name = rival.name.trim() || 'Fico'

  const answer = async (accept: boolean) => {
    answered.add(offer.id)
    setBusy(true)
    try {
      const result = await respond(offer.id, accept)
      if (accept) {
        if (result === 'accepted') {
          playSound('versus')
          history.push(`/pet/live?match=${offer.id}`)
        } else toast('That challenge has ended.')
      }
    } catch {
      toast.error('Could not answer. Check your connection.')
    } finally {
      setBusy(false)
      setOffer(null)
    }
  }

  return (
    <div role="alertdialog" aria-labelledby="pvp-offer-title" className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[90] mx-auto max-w-md">
      <div className="game-window flex items-center gap-3 bg-card p-3">
        <PixelPet piece={rival.look} wear={rival.wearing} spin={false} facing={0.6} label={name} className="h-16 w-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <p id="pvp-offer-title" className="font-heading text-base font-bold leading-tight text-foreground">
            @{rival.username} wants a live battle!
          </p>
          <p className="text-sm text-muted-foreground">
            {name}, Lv {rival.level} · {left}s to answer
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy} autoFocus onClick={() => answer(true)} className="h-10 flex-1 bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
              Accept
            </button>
            <button type="button" disabled={busy} onClick={() => answer(false)} className="h-10 flex-1 border border-border text-sm font-semibold text-foreground disabled:opacity-60">
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
