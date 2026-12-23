'use client'

// Chat during a live battle: tap a quick line or type one. Messages show as speech bubbles over the
// pets for a few seconds and stay in your chat with that friend (marked "In a live battle").

import { useEffect, useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { Send } from '@/components/ui/icons'
import { useFriends } from '@/queries/user/friends/friends'
import { MESSAGE_MAX, QUICK_LINES, markRead, useChat, useSendMessage, type ChatMessage } from '@/queries/user/friends/chat'
import { playSound } from '@/lib/sound'
import { cn } from '@/lib/utils'

const BUBBLE_MS = 5000

/** The friendship with the person across the battle, found by their username. */
export function useBattleFriendship(username: string) {
  const { data: friends } = useFriends()
  return friends?.find((f) => f.kind === 'friend' && f.username === username)?.id ?? null
}

/** This battle's newest message from each side, while it's fresh enough to show as a bubble. */
export function useBattleBubbles(friendshipId: string | null, matchId: string) {
  const { data: messages } = useChat(friendshipId)
  const [now, setNow] = useState(() => Date.now())
  const mine = messages?.filter((m) => m.matchId === matchId) ?? []
  const latest = (fromMe: boolean) => [...mine].reverse().find((m) => m.fromMe === fromMe) ?? null
  const fresh = (m: ChatMessage | null) => (m && now - Date.parse(m.at) < BUBBLE_MS ? m : null)
  const last = mine.at(-1)?.id
  useEffect(() => {
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [last])
  useEffect(() => {
    if (friendshipId && last) markRead(friendshipId).catch(() => {})
  }, [friendshipId, last])
  return { me: fresh(latest(true)), them: fresh(latest(false)) }
}

export function Bubble({ text, side }: { text: string; side: 'left' | 'right' }) {
  return (
    <div className={cn('pointer-events-none absolute z-10 w-max max-w-[11rem] border-2 border-(--ink) bg-card px-2 py-1 text-[13px] leading-snug text-foreground shadow-ios animate-in fade-in-0 zoom-in-95', side === 'left' ? 'left-0' : 'right-0')}>
      {text}
    </div>
  )
}

export function BattleChat({ friendshipId, matchId }: { friendshipId: string | null; matchId: string }) {
  const send = useSendMessage(friendshipId, matchId)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  if (!friendshipId) return null
  const say = (body: string) => {
    const clean = body.trim()
    if (!clean || send.isPending) return
    send.mutate(clean, {
      onSuccess: () => {
        setText('')
        setTyping(false)
        playSound('select')
      },
      onError: (e) => toast.error(/slow down/.test((e as Error)?.message ?? '') ? 'Slow down a little.' : 'Could not send. Check your connection.'),
    })
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    say(text)
  }
  return (
    <div className="mt-4">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Say something">
        {QUICK_LINES.map((line) => (
          <button key={line} type="button" disabled={send.isPending} onClick={() => say(line)} className="h-8 shrink-0 border border-border bg-secondary px-3 text-[13px] text-foreground active:scale-[0.96] disabled:opacity-50">
            {line}
          </button>
        ))}
        <button type="button" onClick={() => setTyping((t) => !t)} aria-expanded={typing} className="h-8 shrink-0 border border-border bg-card px-3 text-[13px] font-semibold text-foreground">
          Type&hellip;
        </button>
      </div>
      {typing && (
        <form onSubmit={submit} className="mt-2 flex items-center gap-2">
          <label htmlFor="battle-chat" className="sr-only">
            Message
          </label>
          <input
            id="battle-chat"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MESSAGE_MAX}
            autoComplete="off"
            enterKeyHint="send"
            placeholder="Say something"
            className="h-10 min-w-0 flex-1 border-2 border-(--ink) bg-background px-3 text-base text-foreground outline-none focus-visible:border-primary"
          />
          <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send" className="grid h-10 w-10 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-50">
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  )
}
