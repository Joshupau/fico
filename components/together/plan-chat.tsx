'use client'

// Group chat for one plan with friends (/together?plan=<id>&chat=1). Same look as the friend chat.
// Everyone who joined the plan reads it; someone you block can't see your messages and you can't see
// theirs. Mute and block per person are in the menu. Data: queries/user/friends/plan-chat.ts (0088).

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { format, isToday, isYesterday } from 'date-fns'
import toast from 'react-hot-toast'
import { ArrowLeft, MoreVertical, Send } from '@/components/ui/icons'
import { PixelPet } from '@/components/pet/pixel-pet'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { PLAN_MESSAGE_MAX, PLAN_UNREAD_KEY, markPlanRead, usePlanBlock, usePlanBlocks, usePlanChat, usePlanChatLive, useSendPlanMessage, type PlanMessage } from '@/queries/user/friends/plan-chat'
import type { PlanDetail, PlanMember } from '@/queries/user/friends/shared-plans'
import { useQueryClient } from '@tanstack/react-query'
import { playSound } from '@/lib/sound'
import { cn } from '@/lib/utils'

const QUICK = ['Paid!', 'How much do I owe?', 'On my way!', 'Count me in', '👍']

const dayLabel = (iso: string) => {
  const d = new Date(iso)
  return isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'MMM d')
}

export function PlanChat({ detail, onBack }: { detail: PlanDetail; onBack: () => void }) {
  const planId = detail.plan.id
  const queryClient = useQueryClient()
  const member = (id: string) => detail.members.find((m) => m.id === id)
  const usernameOf = (id: string) => member(id)?.username ?? ''
  const { data: messages, isLoading } = usePlanChat(planId)
  usePlanChatLive(planId, usernameOf)
  const send = useSendPlanMessage(planId)
  const [text, setText] = useState('')
  const [menu, setMenu] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const joined = detail.members.filter((m) => m.status === 'joined')

  const count = messages?.length ?? 0
  useEffect(() => {
    markPlanRead(planId)
      .then(() => queryClient.invalidateQueries({ queryKey: PLAN_UNREAD_KEY }))
      .catch(() => {})
  }, [planId, count, queryClient])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [count])

  const submit = (body: string) => {
    const clean = body.trim()
    if (!clean || send.isPending) return
    send.mutate(clean, {
      onSuccess: () => {
        setText('')
        playSound('select')
      },
      onError: (e) => toast.error(/slow down/.test((e as Error)?.message ?? '') ? 'Slow down a little.' : 'Could not send. Check your connection.'),
    })
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(text)
  }

  return (
    <div className="safe-top flex h-full flex-col bg-card">
      <header className="flex shrink-0 items-center gap-2 border-b-2 border-(--ink) bg-card px-2 py-2">
        <button type="button" onClick={onBack} aria-label="Back to the plan" className="grid h-11 w-11 place-items-center text-foreground">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        {detail.plan.emoji && <PixelEmoji emoji={detail.plan.emoji} className="size-8 shrink-0" />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-heading text-lg font-bold leading-tight text-foreground">{detail.plan.name}</h1>
          <p className="truncate text-xs text-muted-foreground">{joined.map((m) => (m.id === detail.me ? 'you' : `@${m.username}`)).join(', ')}</p>
        </div>
        <button type="button" onClick={() => setMenu(true)} aria-label="Chat options" className="grid h-11 w-11 place-items-center text-foreground">
          <MoreVertical className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-3 py-3" aria-live="polite">
        <div className="mx-auto max-w-2xl">
          {isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading&hellip;</p>
          ) : !messages?.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Say hi to everyone in {detail.plan.name}. Only people in this plan can read this chat.</p>
          ) : (
            <Messages messages={messages} me={detail.me} member={member} />
          )}
        </div>
      </div>

      <form onSubmit={onSubmit} className="shrink-0 border-t-2 border-(--ink) bg-card px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2">
        <div className="mx-auto max-w-2xl">
          <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Quick messages">
            {QUICK.map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => submit(line)}
                disabled={send.isPending}
                className="h-8 shrink-0 border border-border bg-secondary px-3 text-[13px] text-foreground active:scale-[0.96] disabled:opacity-50"
              >
                {line}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="plan-chat-text" className="sr-only">
              Message
            </label>
            <input
              id="plan-chat-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={PLAN_MESSAGE_MAX}
              autoComplete="off"
              enterKeyHint="send"
              placeholder={`Message ${detail.plan.name}`}
              className="h-11 min-w-0 flex-1 border-2 border-(--ink) bg-background px-3 text-base text-foreground outline-none focus-visible:border-primary"
            />
            <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-50">
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>

      <PeopleMenu open={menu} detail={detail} onClose={() => setMenu(false)} />
    </div>
  )
}

function Messages({ messages, me, member }: { messages: PlanMessage[]; me: string; member: (id: string) => PlanMember | undefined }) {
  return (
    <ol className="space-y-1.5">
      {messages.map((m, i) => {
        const prev = messages[i - 1]
        const newDay = !prev || dayLabel(prev.at) !== dayLabel(m.at)
        const mine = m.senderId === me
        const sameSender = !newDay && prev?.senderId === m.senderId
        const who = member(m.senderId)
        return (
          <li key={m.id}>
            {newDay && <p className="py-2 text-center text-xs font-semibold text-muted-foreground">{dayLabel(m.at)}</p>}
            <div className={cn('flex items-end gap-1.5', mine ? 'justify-end' : 'justify-start')}>
              {!mine &&
                (sameSender ? (
                  <span className="w-8 shrink-0" />
                ) : (
                  <PixelPet piece={who?.look ?? 'egg'} wear={who?.wearing ?? []} spin={false} label="" className="h-9 w-8 shrink-0" />
                ))}
              <div className={cn('max-w-[78%] border-2 border-(--ink) px-3 py-1.5', mine ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground')}>
                {!mine && !sameSender && <p className="text-[12px] font-bold text-primary">@{m.username || who?.username || 'someone who left'}</p>}
                <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.body}</p>
                <p className={cn('mt-0.5 text-right text-[11px] tabular-nums', mine ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{format(new Date(m.at), 'h:mm a')}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Everyone in the plan, with mute and block for each. */
function PeopleMenu({ open, detail, onClose }: { open: boolean; detail: PlanDetail; onClose: () => void }) {
  const { data: blocks } = usePlanBlocks(open ? detail.plan.id : null)
  const act = usePlanBlock(detail.plan.id)
  const [blocking, setBlocking] = useState<PlanMember | null>(null)
  const others = detail.members.filter((m) => m.id !== detail.me && m.status === 'joined')
  return (
    <>
      <Sheet open={open && !blocking} onOpenChange={(o) => !o && onClose()}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>People in this chat</SheetTitle>
            <SheetDescription>Mute stops pop-ups for someone&rsquo;s messages. Block hides their messages from you and yours from them. Nobody leaves the plan.</SheetDescription>
          </SheetHeader>
          <ul className="divide-y divide-border px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            {others.map((m) => {
              const blocked = blocks?.blocked.has(m.id)
              const muted = blocks?.muted.has(m.id)
              return (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <PixelPet piece={m.look} wear={m.wearing} spin={false} label="" className="h-10 w-9 shrink-0" />
                  <span className="min-w-0 flex-1 truncate font-heading text-base font-bold text-foreground">@{m.username}</span>
                  {blocked ? (
                    <span className="text-sm text-muted-foreground">Blocked</span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={act.isPending}
                        onClick={() =>
                          act.mutate(
                            { memberId: m.id, action: muted ? 'unmute' : 'mute' },
                            { onSuccess: () => toast.success(muted ? `@${m.username} unmuted` : `@${m.username} muted`), onError: () => toast.error('Could not change that. Check your connection.') }
                          )
                        }
                        className="h-9 border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground disabled:opacity-60"
                      >
                        {muted ? 'Unmute' : 'Mute'}
                      </button>
                      <button type="button" onClick={() => setBlocking(m)} className="h-9 px-2 text-sm font-semibold text-destructive">
                        Block
                      </button>
                    </>
                  )}
                </li>
              )
            })}
            {!others.length && <li className="py-3 text-sm text-muted-foreground">No one else has joined yet.</li>}
          </ul>
          <p className="px-4 pb-4 text-xs text-muted-foreground">Unblock people on the Friends page.</p>
        </SheetContent>
      </Sheet>
      <ConfirmSheet
        open={!!blocking}
        onOpenChange={(o) => !o && setBlocking(null)}
        variant="destructive"
        title={`Block @${blocking?.username ?? ''}?`}
        description="You won't see each other's messages here or anywhere in Fico, and if you're friends that ends too. You both stay in the plan, so the shared money still adds up. They aren't told."
        confirmLabel="Block"
        isConfirming={act.isPending}
        confirmingLabel="Blocking..."
        onConfirm={() =>
          blocking &&
          act.mutate(
            { memberId: blocking.id, action: 'block' },
            {
              onSuccess: () => {
                toast.success(`@${blocking.username} is blocked`)
                setBlocking(null)
              },
              onError: () => toast.error('Could not block. Check your connection.'),
            }
          )
        }
      />
    </>
  )
}
