'use client'

// Chat with one friend (/pet/chat?f=<friendship id>). Only the two of you can read it, and messages
// arrive live. Mute (keep the friend, no pop-ups) and Block (remove them and keep them away) are in
// the menu. Data: queries/user/friends/chat.ts (migration 0084).

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { format, isToday, isYesterday } from 'date-fns'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { ArrowLeft, MoreVertical, Send } from '@/components/ui/icons'
import { PixelPet } from '@/components/pet/pixel-pet'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useFriends, type Friend } from '@/queries/user/friends/friends'
import { MESSAGE_MAX, QUICK_LINES, markRead, useBlock, useChat, useChatSummary, useMute, useSendMessage, type ChatMessage } from '@/queries/user/friends/chat'
import { playSound } from '@/lib/sound'
import { cn } from '@/lib/utils'

const dayLabel = (iso: string) => {
  const d = new Date(iso)
  return isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'MMM d')
}

export default function FriendChatPage() {
  const { pathname, search } = useLocation()
  const id = pathname === '/pet/chat' ? new URLSearchParams(search).get('f') : null
  const [shown, setShown] = useState(id)
  useEffect(() => {
    if (id) setShown(id)
  }, [id])
  return (
    <IonPage>
      <IonContent scrollY={false} className="bg-background text-foreground">
        {shown && <Chat key={shown} friendshipId={shown} here={!!id} />}
      </IonContent>
    </IonPage>
  )
}

function Chat({ friendshipId, here }: { friendshipId: string; here: boolean }) {
  const history = useHistory()
  const { data: friends } = useFriends()
  const friend = friends?.find((f) => f.id === friendshipId && f.kind === 'friend') ?? null
  const { data: messages, isLoading } = useChat(friendshipId)
  const { data: summary } = useChatSummary()
  const muted = !!summary?.find((s) => s.friendshipId === friendshipId)?.muted
  const send = useSendMessage(friendshipId)
  const [text, setText] = useState('')
  const [menu, setMenu] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const back = () => (history.length > 1 ? history.goBack() : history.replace('/pet/friends'))

  // Reading the chat clears its unread count, and so does each new message while it's open.
  const count = messages?.length ?? 0
  useEffect(() => {
    if (here) markRead(friendshipId).catch(() => {})
  }, [friendshipId, here, count])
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

  const name = friend?.petName || 'Fico'
  return (
    // The status bar's room goes on the outer box: on the header itself py-2 would override it, and the
    // header would sit under the clock (same layout as the Fico chat page).
    <div className="safe-top flex h-full flex-col bg-card">
      <header className="flex shrink-0 items-center gap-2 border-b-2 border-(--ink) bg-card px-2 py-2">
        <button type="button" onClick={back} aria-label="Back" className="grid h-11 w-11 place-items-center text-foreground">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        {friend && <PixelPet piece={friend.look} wear={friend.wearing} spin={false} label="" className="h-11 w-10 shrink-0" />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-heading text-lg font-bold leading-tight text-foreground">{friend ? `@${friend.username}` : 'Chat'}</h1>
          {friend && (
            <p className="truncate text-xs text-muted-foreground">
              {name}, Lv {friend.level}
              {muted ? ' · muted' : ''}
            </p>
          )}
        </div>
        {friend && (
          <button type="button" onClick={() => setMenu(true)} aria-label="Chat options" className="grid h-11 w-11 place-items-center text-foreground">
            <MoreVertical className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </header>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-3 py-3" aria-live="polite">
        <div className="mx-auto max-w-2xl">
          {isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading&hellip;</p>
          ) : !friends ? null : !friend ? (
            <p className="py-10 text-center text-sm text-muted-foreground">You&rsquo;re not friends with this person any more.</p>
          ) : !messages?.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Say hi to @{friend.username}. Only the two of you can read this chat.</p>
          ) : (
            <Messages messages={messages} />
          )}
        </div>
      </div>

      {friend && (
        <form onSubmit={onSubmit} className="shrink-0 border-t-2 border-(--ink) bg-card px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2">
          <div className="mx-auto max-w-2xl">
            <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Quick messages">
              {QUICK_LINES.map((line) => (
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
              <label htmlFor="chat-text" className="sr-only">
                Message
              </label>
              <input
                id="chat-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MESSAGE_MAX}
                autoComplete="off"
                enterKeyHint="send"
                placeholder={`Message @${friend.username}`}
                className="h-11 min-w-0 flex-1 border-2 border-(--ink) bg-background px-3 text-base text-foreground outline-none focus-visible:border-primary"
              />
              <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center bg-primary text-primary-foreground disabled:opacity-50">
                <Send className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      )}

      {friend && (
        <ChatMenu
          open={menu}
          friend={friend}
          muted={muted}
          onClose={() => setMenu(false)}
          onBlock={() => {
            setMenu(false)
            setBlocking(true)
          }}
        />
      )}
      <BlockConfirm
        friend={blocking ? friend : null}
        onClose={() => setBlocking(false)}
        onDone={() => history.replace('/pet/friends')}
      />
    </div>
  )
}

function Messages({ messages }: { messages: ChatMessage[] }) {
  return (
    <ol className="space-y-1.5">
      {messages.map((m, i) => {
        const prev = messages[i - 1]
        const newDay = !prev || dayLabel(prev.at) !== dayLabel(m.at)
        return (
          <li key={m.id}>
            {newDay && <p className="py-2 text-center text-xs font-semibold text-muted-foreground">{dayLabel(m.at)}</p>}
            <div className={cn('flex', m.fromMe ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[80%] border-2 border-(--ink) px-3 py-1.5', m.fromMe ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground')}>
                {m.matchId && <p className={cn('text-[11px] font-semibold', m.fromMe ? 'text-primary-foreground/80' : 'text-muted-foreground')}>In a live battle</p>}
                <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.body}</p>
                <p className={cn('mt-0.5 text-right text-[11px] tabular-nums', m.fromMe ? 'text-primary-foreground/75' : 'text-muted-foreground')}>{format(new Date(m.at), 'h:mm a')}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Mute or block, from the chat or the friend's sheet. */
export function ChatMenu({ open, friend, muted, onClose, onBlock }: { open: boolean; friend: Friend; muted: boolean; onClose: () => void; onBlock: () => void }) {
  const mute = useMute()
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>@{friend.username}</SheetTitle>
          <SheetDescription>Muting keeps your friend but stops pop-ups for their messages and live battle challenges.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-2">
          <button
            type="button"
            disabled={mute.isPending}
            onClick={() =>
              mute.mutate(
                { friendshipId: friend.id, mute: !muted },
                { onSuccess: () => (toast.success(muted ? `@${friend.username} unmuted` : `@${friend.username} muted`), onClose()), onError: () => toast.error('Could not change that. Check your connection.') }
              )
            }
            className="h-12 w-full border-2 border-(--ink) bg-card text-base font-semibold text-foreground disabled:opacity-60"
          >
            {muted ? 'Unmute' : 'Mute'} @{friend.username}
          </button>
          <button type="button" onClick={onBlock} className="h-12 w-full text-base font-semibold text-destructive">
            Block @{friend.username}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function BlockConfirm({ friend, onClose, onDone }: { friend: Pick<Friend, 'id' | 'username'> | null; onClose: () => void; onDone?: () => void }) {
  const block = useBlock()
  return (
    <ConfirmSheet
      open={!!friend}
      onOpenChange={(o) => !o && onClose()}
      variant="destructive"
      title={`Block @${friend?.username ?? ''}?`}
      description="They'll be removed from your friends, your chat is deleted, and they can't add you again. They aren't told. You can unblock them on the Friends page."
      confirmLabel="Block"
      isConfirming={block.isPending}
      confirmingLabel="Blocking..."
      onConfirm={() =>
        friend &&
        block.mutate(friend.id, {
          onSuccess: () => {
            toast.success(`@${friend.username} is blocked`)
            onClose()
            onDone?.()
          },
          onError: () => toast.error('Could not block. Check your connection.'),
        })
      }
    />
  )
}
