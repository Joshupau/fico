'use client'

// Full-page Fico chat, laid out like other AI chat apps: past chats in a slide-out drawer, the
// conversation in the middle, a composer pinned to the bottom. Fico can look up the user's data
// and suggest a change, but nothing is saved until the user reviews it in the quick-add sheet.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import { useHistory, useLocation } from 'react-router-dom'
import { ArrowDownLeft, ArrowUp, ArrowUpRight, Check, Menu, Plus, ScanLine, RotateCw, Shuffle, SquarePen, Trash2, WifiOff, X } from '@/components/ui/icons'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { MyPet, MyPetAvatar } from '@/components/pet/my-pet'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { CreateTransactionModal } from '@/components/page/transaction/create-transaction-modal'
import {
  chatKeys,
  ChatLimitError,
  OPEN_PANEL_KEY,
  readActed,
  useChatMessages,
  useChatThreads,
  useChatUsage,
  useDeleteChat,
  useSendChat,
  writeActed,
  type ActedState,
  type ChatAction,
  type ChatMessage,
  type ChatThread,
} from '@/queries/user/chat/chat'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'

const SUGGESTIONS = [
  'How much did I spend this month?',
  'What bills are due this week?',
  'How are my budgets doing?',
  'Log 150 lunch from cash',
]

const MAX_LEN = 2000
const DEMO = ((process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on')

function useOnline() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    setOnline(navigator.onLine)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

/** **bold** inside a line, as React nodes (never raw HTML). */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>,
  )
}

/** Paragraphs and simple lists from the model's plain text. */
function FormattedText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(
      <Tag key={blocks.length} className={`my-1 space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'}`}>
        {list.items.map((item, i) => <li key={i}>{inline(item)}</li>)}
      </Tag>,
    )
    list = null
  }
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (bullet || numbered) {
      const ordered = !!numbered
      if (list && list.ordered !== ordered) flush()
      list ??= { ordered, items: [] }
      list.items.push((bullet ?? numbered)![1])
      continue
    }
    flush()
    if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</p>)
  }
  flush()
  return <div className="space-y-2 leading-relaxed">{blocks}</div>
}

const TYPE_META = {
  expense: { label: 'Expense', Icon: ArrowUpRight, tone: 'bg-red-500/10 text-red-600 dark:text-red-400' },
  income: { label: 'Income', Icon: ArrowDownLeft, tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  transfer: { label: 'Transfer', Icon: Shuffle, tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
} as const

function shortDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function ActionCard({
  action,
  state,
  currency,
  onReview,
  onDismiss,
}: {
  action: ChatAction
  state?: ActedState
  currency: string
  onReview: () => void
  onDismiss: () => void
}) {
  const meta = TYPE_META[action.type]
  const where = action.type === 'transfer'
    ? `${action.wallet_name} → ${action.to_wallet_name ?? ''}`
    : [action.category_name ?? 'No category', action.wallet_name].join(' · ')
  return (
    <div className="mt-2 rounded-2xl border border-border bg-card p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.tone}`}>
          <meta.Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">{meta.label} · {shortDate(action.date)}</span>
            <span className="font-heading text-base font-semibold tabular-nums">{formatMoney(action.amount, currency)}</span>
          </div>
          <p className="truncate text-sm">{action.description || where}</p>
          {action.description && <p className="truncate text-xs text-muted-foreground">{where}</p>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {state === 'saved' ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-4 w-4" aria-hidden="true" /> Saved
          </span>
        ) : state === 'dismissed' ? (
          <span className="text-sm text-muted-foreground">Dismissed</span>
        ) : (
          <>
            <button
              type="button"
              onClick={onReview}
              className="min-h-10 flex-1 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition-ui active:scale-[0.97]"
            >
              Review & save
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-10 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-ui hover:bg-muted active:scale-[0.97]"
            >
              Dismiss
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function groupThreads(threads: ChatThread[]) {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const today = startOfToday.getTime()
  const groups: { label: string; items: ChatThread[] }[] = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Last 7 days', items: [] },
    { label: 'Older', items: [] },
  ]
  for (const t of threads) {
    const at = new Date(t.updated_at).getTime()
    const g = at >= today ? 0 : at >= today - 86400_000 ? 1 : at >= today - 7 * 86400_000 ? 2 : 3
    groups[g].items.push(t)
  }
  return groups.filter((g) => g.items.length)
}

export default function ChatPage() {
  const history = useHistory()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { currency } = useSettingsStore()
  const online = useOnline()

  const threadFromUrl = new URLSearchParams(location.search).get('t')
  const [threadId, setThreadId] = useState<string | null>(threadFromUrl)
  useEffect(() => setThreadId(threadFromUrl), [threadFromUrl])

  const { data: threads = [] } = useChatThreads()
  const { data: saved = [], isLoading: loadingMessages } = useChatMessages(threadId)
  const { data: usage } = useChatUsage()
  const send = useSendChat()
  const deleteChat = useDeleteChat()

  const [input, setInput] = useState('')
  const [pending, setPending] = useState<ChatMessage | null>(null)
  const [failed, setFailed] = useState<{ text: string; error: string } | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [toDelete, setToDelete] = useState<ChatThread | null>(null)
  const [acted, setActed] = useState<Record<string, ActedState>>({})
  const [review, setReview] = useState<{ key: string; action: ChatAction } | null>(null)
  const [quickAdd, setQuickAdd] = useState(false)
  useEffect(() => setActed(readActed()), [])

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const messages = useMemo(() => (pending ? [...saved, pending] : saved), [saved, pending])
  const title = threads.find((t) => t.id === threadId)?.title ?? 'Fico'
  const left = usage ? Math.max(usage.limit - usage.used, 0) : null
  const outOfChats = left === 0
  const blocked = DEMO ? 'Fico chat needs a real account; it is off in demo mode.' : !online ? "You're offline. Fico chat needs a connection." : null
  const canSend = !blocked && !outOfChats && !send.isPending && input.trim().length > 0

  // Keep the newest message in view.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [messages.length, send.isPending, failed])

  // Grow the composer with its text, up to about six lines.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const openThread = useCallback((id: string | null) => {
    setDrawerOpen(false)
    setFailed(null)
    setPending(null)
    history.replace(id ? `/chat?t=${id}` : '/chat')
  }, [history])

  const submit = useCallback(async (raw: string) => {
    const text = raw.trim().slice(0, MAX_LEN)
    if (!text || blocked || send.isPending) return
    setFailed(null)
    setInput('')
    setPending({ id: 'pending', role: 'user', content: text, actions: null, created_at: new Date().toISOString(), pending: true })
    try {
      const result = await send.mutateAsync({ threadId, message: text })
      const userMsg: ChatMessage = {
        id: result.user_message_id ?? `u-${Date.now()}`, role: 'user', content: text, actions: null, created_at: new Date().toISOString(),
      }
      // A refetch (say, from switching apps mid-reply) may already hold these rows: stop it, add
      // only what's missing, then reload the saved turn from the server.
      const key = chatKeys.messages(result.thread_id)
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<ChatMessage[]>(key, (old = []) => {
        const have = new Set(old.map((m) => m.id))
        return [...old, ...[userMsg, result.message].filter((m) => !have.has(m.id))]
      })
      void queryClient.invalidateQueries({ queryKey: key })
      setPending(null)
      if (result.thread_id !== threadId) {
        setThreadId(result.thread_id)
        history.replace(`/chat?t=${result.thread_id}`)
      }
    } catch (e) {
      setPending(null)
      const message = e instanceof Error ? e.message : 'Something went wrong.'
      if (e instanceof ChatLimitError) setInput(text)
      else setFailed({ text, error: message })
    }
  }, [blocked, send, threadId, queryClient, history])

  const markActed = (key: string, state: ActedState) => {
    writeActed(key, state)
    setActed((prev) => ({ ...prev, [key]: state }))
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await deleteChat.mutateAsync(toDelete.id)
      if (toDelete.id === threadId) openThread(null)
      toast.success('Chat deleted')
    } catch {
      toast.error("Couldn't delete that chat.")
    } finally {
      setToDelete(null)
    }
  }

  // The on-device panel logs entries and scans receipts without the AI model or the daily limit.
  const openPanel = () => {
    try { sessionStorage.setItem(OPEN_PANEL_KEY, '1') } catch { /* storage blocked */ }
    history.push('/dashboard')
  }

  const close = () => (history.length > 1 ? history.goBack() : history.replace('/dashboard'))
  const empty = !threadId && messages.length === 0

  return (
    <IonPage>
      <IonContent scrollY={false} className="bg-background text-foreground">
        <div className="safe-top flex h-full flex-col bg-background">
          {/* Header */}
          <header className="flex h-14 shrink-0 items-center gap-1 border-b border-border/60 px-2">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Past chats" className="flex h-11 w-11 items-center justify-center rounded-full transition-ui hover:bg-muted active:scale-[0.94]">
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 truncate text-center font-heading text-base font-semibold">{title}</h1>
            <button type="button" onClick={() => openThread(null)} aria-label="New chat" className="flex h-11 w-11 items-center justify-center rounded-full transition-ui hover:bg-muted active:scale-[0.94]">
              <SquarePen className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={close} aria-label="Close chat" className="flex h-11 w-11 items-center justify-center rounded-full transition-ui hover:bg-muted active:scale-[0.94]">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          {/* Conversation */}
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 py-5">
              {empty ? (
                <div className="flex flex-1 flex-col items-center justify-center pb-8 text-center">
                  <MyPet className="h-24 w-24" />
                  <h2 className="mt-3 font-heading text-xl font-semibold">Hi! What do you want to know?</h2>
                  <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                    Ask about your spending, bills or budgets, or tell me something to log. I&apos;ll show it to you before anything is saved.
                  </p>
                  <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-2 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={!!blocked || outOfChats}
                        onClick={() => void submit(s)}
                        className="min-h-11 rounded-2xl border border-border bg-card px-4 py-2.5 text-left text-sm transition-ui hover:border-primary/40 active:scale-[0.98] disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : threadId && loadingMessages && !pending ? (
                <div className="space-y-4" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className={`h-12 animate-pulse rounded-2xl bg-muted ${i % 2 ? 'mr-12' : 'ml-16'}`} />
                  ))}
                </div>
              ) : (
                <ol className="space-y-5" aria-live="polite">
                  {messages.map((m) => (
                    <li key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex gap-2.5'}>
                      {m.role === 'user' ? (
                        <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-primary px-4 py-2.5 text-[15px] text-primary-foreground ${m.pending ? 'opacity-80' : ''}`}>
                          {m.content}
                        </div>
                      ) : (
                        <>
                          <MyPetAvatar className="mt-0.5 h-7 w-7" />
                          <div className="min-w-0 flex-1 text-[15px]">
                            <FormattedText text={m.content} />
                            {m.actions?.map((a, i) => {
                              const key = `${m.id}:${i}`
                              return (
                                <ActionCard
                                  key={key}
                                  action={a}
                                  state={acted[key]}
                                  currency={currency}
                                  onReview={() => setReview({ key, action: a })}
                                  onDismiss={() => markActed(key, 'dismissed')}
                                />
                              )
                            })}
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                  {send.isPending && (
                    <li className="flex items-center gap-2.5" aria-label="Fico is thinking">
                      <MyPetAvatar className="h-7 w-7" />
                      <span className="flex gap-1">
                        {[0, 150, 300].map((d) => (
                          <span key={d} className="h-2 w-2 animate-pulse rounded-full bg-muted-foreground/60" style={{ animationDelay: `${d}ms` }} />
                        ))}
                      </span>
                    </li>
                  )}
                  {failed && (
                    <li className="flex flex-col items-end gap-1.5">
                      <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-primary/60 px-4 py-2.5 text-[15px] text-primary-foreground">{failed.text}</div>
                      <p className="text-xs text-red-600 dark:text-red-400">{failed.error}</p>
                      <button type="button" onClick={() => void submit(failed.text)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium transition-ui hover:bg-muted">
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again
                      </button>
                    </li>
                  )}
                </ol>
              )}
            </div>
          </div>

          {/* Composer */}
          <div className="safe-bottom shrink-0 border-t border-border/60 bg-background/95 px-3 pt-2 backdrop-blur">
            <div className="mx-auto max-w-2xl pb-2">
              {(blocked || outOfChats) && (
                <div className="mb-2 flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-sm">
                  {!online && <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span className="flex-1">{blocked ?? `You've used today's ${usage?.limit} chats. They reset at midnight.`}</span>
                  {outOfChats && !blocked && (
                    <button type="button" onClick={() => setQuickAdd(true)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground">
                      <Plus className="h-4 w-4" aria-hidden="true" /> Quick add
                    </button>
                  )}
                </div>
              )}
              <form
                onSubmit={(e) => { e.preventDefault(); void submit(input) }}
                className="flex items-end gap-1 rounded-[1.6rem] border border-border bg-card py-1.5 pl-1.5 pr-1.5 shadow-sm focus-within:border-primary/50"
              >
                <button
                  type="button"
                  onClick={openPanel}
                  aria-label="Log or scan a receipt"
                  title="Log or scan a receipt (doesn't use a chat)"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-ui hover:bg-muted active:scale-[0.92]"
                >
                  <ScanLine className="h-5 w-5" aria-hidden="true" />
                </button>
                <label htmlFor="fico-chat-input" className="sr-only">Message Fico</label>
                <textarea
                  id="fico-chat-input"
                  ref={inputRef}
                  rows={1}
                  value={input}
                  maxLength={MAX_LEN}
                  disabled={!!blocked || outOfChats}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
                      e.preventDefault()
                      void submit(input)
                    }
                  }}
                  placeholder="Ask Fico anything"
                  className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-ui active:scale-[0.92] disabled:bg-muted disabled:text-muted-foreground"
                >
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
              </form>
              <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
                {left !== null && !outOfChats ? `${left} of ${usage?.limit} chats left today · ` : ''}Fico can get things wrong. Check before you save.
              </p>
            </div>
          </div>
        </div>

        {/* Past chats drawer */}
        <div
          className={`fixed inset-0 z-50 bg-black/40 transition-opacity duration-(--dur-sheet) ${drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
        <nav
          aria-label="Past chats"
          inert={!drawerOpen}
          className={`safe-top fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-xs flex-col bg-background shadow-ios-lg transition-transform duration-(--dur-sheet) ease-(--ease-appear) ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="flex h-14 shrink-0 items-center justify-between px-4">
            <span className="font-heading text-base font-semibold">Chats</span>
            <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close past chats" className="flex h-11 w-11 items-center justify-center rounded-full transition-ui hover:bg-muted">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="px-3">
            <button type="button" onClick={() => openThread(null)} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium transition-ui hover:bg-muted">
              <SquarePen className="h-4 w-4" aria-hidden="true" /> New chat
            </button>
          </div>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-6">
            {threads.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">Your chats will show up here.</p>
            ) : (
              groupThreads(threads).map((g) => (
                <section key={g.label} className="mb-4">
                  <h3 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{g.label}</h3>
                  <ul>
                    {g.items.map((t) => (
                      <li key={t.id} className={`group flex items-center rounded-xl ${t.id === threadId ? 'bg-muted' : 'hover:bg-muted/60'}`}>
                        <button type="button" onClick={() => openThread(t.id)} className="min-h-11 min-w-0 flex-1 truncate px-3 text-left text-sm">
                          {t.title}
                        </button>
                        <button type="button" onClick={() => setToDelete(t)} aria-label={`Delete chat ${t.title}`} className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-ui hover:text-red-600">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        </nav>

        <ConfirmSheet
          open={!!toDelete}
          onOpenChange={(o) => { if (!o) setToDelete(null) }}
          onConfirm={() => void confirmDelete()}
          title="Delete this chat?"
          description={`"${toDelete?.title ?? ''}" and its messages will be removed. Anything you already saved stays.`}
          variant="destructive"
          confirmLabel="Delete"
          isConfirming={deleteChat.isPending}
          confirmingLabel="Deleting..."
        />

        {review && (
          <CreateTransactionModal
            open
            onClose={() => setReview(null)}
            onSuccess={() => {
              markActed(review.key, 'saved')
              setReview(null)
            }}
            title="Review before saving"
            initialData={{
              type: review.action.type,
              amount: review.action.amount,
              walletId: review.action.wallet_id,
              ...(review.action.to_wallet_id ? { toWalletId: review.action.to_wallet_id } : {}),
              ...(review.action.category_id ? { categoryId: review.action.category_id } : {}),
              description: review.action.description,
              date: review.action.date,
            }}
          />
        )}
        {quickAdd && <CreateTransactionModal open onClose={() => setQuickAdd(false)} onSuccess={() => setQuickAdd(false)} />}
      </IonContent>
    </IonPage>
  )
}
