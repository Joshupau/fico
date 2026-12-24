'use client'

// Friends and referrals: your friend code and invite link, adding a friend by code, requests, and your
// friends' pets ranked by level. Friends only ever see a pet card (pet name, shape, outfit, level and
// streak), never money. Data: queries/user/friends/friends.ts (migration 0080).

import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { BellRing, Copy, MessageCircle, Share2, Swords, UserPlus, Zap } from '@/components/ui/icons'
import { currentPushSubscription, enablePush, pushSupport } from '@/utils/push'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { EmptyState } from '@/components/peacock-mascot'
import { SubTabs, TabPanel, useSubTab } from '@/components/pet/game-ui'
import { PixelPet } from '@/components/pet/pixel-pet'
import { PixelIcon } from '@/components/pet/pixel-icons'
import { FlameSprite } from '@/components/pet/pixel-sprites'
import { BattleView } from '@/components/pet/battle-view'
import { KindTag } from '@/components/pet/battle-card'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { usePetGame } from '@/hooks/use-pet-game'
import { cardFor, useSocialSync } from '@/hooks/use-social-sync'
import { FRIENDS_KEY, recordDuel, useAddFriend, useFriends, useRemoveFriend, useRespond, useSocialMe, type AddResult, type Friend } from '@/queries/user/friends/friends'
import { PET_KEY, savePet } from '@/queries/user/pet/pet'
import { challenge } from '@/queries/user/friends/live'
import { useBlocked, useChatSummary, useUnblock } from '@/queries/user/friends/chat'
import { BlockConfirm } from '@/ionic-pages/FriendChatPage'
import { useBattleHand } from '@/store/battle-store'
import { cardById, validHand } from '@/utils/battle'
import { rivalFoe, rivalHand } from '@/utils/pvp'
import { CLOTHES, LOOK_NAME, XP_PER_WIN_DAY, type PetRow, type PetState } from '@/utils/pet'
import { cleanCode, inviteLink, isCode, showCode } from '@/utils/referral'
import { cn } from '@/lib/utils'
import { playSound, requestTune } from '@/lib/sound'

const card = 'rounded-3xl border border-border bg-card shadow-ios'
const button =
  'inline-flex h-11 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-transform duration-(--dur-press) active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50'
const REWARD = CLOTHES.find((c) => c.id === 'friendscarf')!

const ADD_MESSAGE: Record<AddResult, string> = {
  sent: 'Friend request sent. You\u2019ll see their pet once they accept.',
  accepted: 'They had already asked you, so you\u2019re friends now.',
  already_friends: 'You\u2019re already friends.',
  already_sent: 'You already sent them a request. It\u2019s waiting for them.',
  not_found: 'No one has that code. Check it and try again.',
  self: 'That\u2019s your own code.',
}

function Shell({ children, title = 'Friends' }: { children: ReactNode; title?: string }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your pet</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">{title}</h1>
          <div className="mt-5 space-y-6">{children}</div>
        </main>
      </IonContent>
    </IonPage>
  )
}

function SectionTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
      {aside && <span className="text-sm text-muted-foreground">{aside}</span>}
    </div>
  )
}

function Streak({ days }: { days: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-foreground" aria-label={`${days}-day streak`}>
      <FlameSprite lit={days > 0} className="h-5 w-4" />
      {days}
    </span>
  )
}

/** Your code, the invite link, and what an invite gives. */
/** Phone notifications for friends' messages and challenges. Shown until this device has them on. */
function NotifyCard() {
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (pushSupport() !== 'ready') return
    currentPushSubscription().then((sub) => setShow(!sub), () => {})
  }, [])
  if (!show) return null
  return (
    <div className={cn(card, 'flex items-center gap-3 p-4')}>
      <BellRing className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm text-foreground">Get a notification when a friend messages you or challenges you to a live battle.</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          enablePush()
            .then(() => {
              setShow(false)
              toast.success('Notifications are on')
            })
            .catch((e) => toast.error(e?.message ?? 'Could not turn on notifications.'))
            .finally(() => setBusy(false))
        }}
        className={cn(button, 'h-9 shrink-0 bg-primary text-primary-foreground')}
      >
        Turn on
      </button>
    </div>
  )
}

function InviteCard() {
  const { data: me, isLoading } = useSocialMe()
  if (isLoading) return <Skeleton className="h-48 rounded-3xl" />
  if (!me) {
    return (
      <section className={cn(card, 'p-6')}>
        <EmptyState pose="advisor" title="Friends aren't set up yet" description="Check your connection and open this page again." />
      </section>
    )
  }
  const link = inviteLink(me.code)
  const message = `Join me on Fico and we both get a ${REWARD.name} for our pets. My friend code is ${showCode(me.code)}.`
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(done)
    } catch {
      toast.error('Couldn\u2019t copy. Hold the code to copy it yourself.')
    }
  }
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join me on Fico', text: message, ...(link ? { url: link } : {}) })
        return
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return
      }
    }
    copy(link ? `${message} ${link}` : message, 'Invite copied')
  }
  return (
    <section className={cn(card, 'p-4 sm:p-5')}>
      <p className="text-sm text-muted-foreground">Your friend code</p>
      <p className="mt-1 select-all font-heading text-4xl font-bold tracking-[0.12em] text-foreground tabular-nums">{showCode(me.code)}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={share} className={cn(button, 'bg-primary text-primary-foreground')}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Invite a friend
        </button>
        <button type="button" onClick={() => copy(me.code, 'Code copied')} className={cn(button, 'border border-border bg-secondary text-foreground')}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy code
        </button>
      </div>
      <p className="mt-4 text-sm text-foreground">
        <PixelEmoji emoji={REWARD.em} className="mr-1" />
        When a friend joins Fico with your link, you both get the <strong>{REWARD.name}</strong> and +100 XP.
      </p>
      {(me.invited > 0 || me.wasInvited) && (
        <p className="mt-1 text-sm text-muted-foreground">
          {me.invited > 0 ? `${me.invited} ${me.invited === 1 ? 'friend' : 'friends'} joined with your link.` : 'You joined with a friend\u2019s link.'} The scarf is in your
          wardrobe.
        </p>
      )}
    </section>
  )
}

function AddFriend() {
  const [code, setCode] = useState('')
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null)
  const { mutate, isPending } = useAddFriend()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!isCode(code)) {
      setNote({ text: 'A friend code has 8 letters and numbers, like K7QX 4M2P.', ok: false })
      return
    }
    mutate(code, {
      onSuccess: (result) => {
        if (result === 'accepted') playSound('friend')
        else if (result === 'sent') playSound('challenge')
        setNote({ text: ADD_MESSAGE[result], ok: result === 'sent' || result === 'accepted' })
        if (result === 'sent' || result === 'accepted') setCode('')
      },
      onError: () => setNote({ text: 'Couldn\u2019t send that. Check your connection and try again.', ok: false }),
    })
  }
  return (
    <form onSubmit={submit} className={cn(card, 'p-4 sm:p-5')} noValidate>
      <label htmlFor="friend-code" className="text-sm font-semibold text-foreground">
        Add a friend by their code
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="friend-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            setNote(null)
          }}
          placeholder="K7QX 4M2P"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={14}
          aria-invalid={note && !note.ok ? true : undefined}
          aria-describedby="friend-code-note"
          className="h-11 min-w-0 flex-1 rounded-2xl border border-input bg-background px-4 font-heading text-lg uppercase tracking-[0.12em] text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <button type="submit" disabled={isPending || !cleanCode(code)} className={cn(button, 'shrink-0 bg-primary text-primary-foreground')}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {isPending ? 'Adding…' : 'Add'}
        </button>
      </div>
      <p id="friend-code-note" role="status" className={cn('mt-2 min-h-5 text-sm', note ? (note.ok ? 'text-success' : 'text-destructive') : 'text-muted-foreground')}>
        {note?.text ?? 'They\u2019ll get a request to accept.'}
      </p>
    </form>
  )
}

function Requests({ friends }: { friends: Friend[] }) {
  const { mutate, isPending, variables } = useRespond()
  const [blocking, setBlocking] = useState<Friend | null>(null)
  const incoming = friends.filter((f) => f.kind === 'incoming')
  if (!incoming.length) return null
  return (
    <div>
      <SectionTitle title="Friend requests" aside={incoming.length} />
      <ul className={cn(card, 'mt-3 divide-y divide-border')}>
        {incoming.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 p-4">
            <p className="min-w-0 flex-1 text-sm text-foreground">
              <strong>@{f.username}</strong>
              {f.petName ? ` and ${f.petName}` : ''} want to be friends
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setBlocking(f)} className={cn(button, 'h-9 px-2 text-muted-foreground hover:text-destructive')}>
                Block
              </button>
              <button
                type="button"
                disabled={isPending && variables?.id === f.id}
                onClick={() => mutate({ id: f.id, accept: false })}
                className={cn(button, 'h-9 border border-border bg-secondary text-foreground')}
              >
                Decline
              </button>
              <button
                type="button"
                disabled={isPending && variables?.id === f.id}
                onClick={() =>
                  mutate(
                    { id: f.id, accept: true },
                    {
                      onSuccess: () => {
                        playSound('friend')
                        toast.success(`You and @${f.username} are friends`)
                      },
                    },
                  )
                }
                className={cn(button, 'h-9 bg-primary text-primary-foreground')}
              >
                Accept
              </button>
            </div>
          </li>
        ))}
      </ul>
      <BlockConfirm friend={blocking} onClose={() => setBlocking(null)} />
    </div>
  )
}

/** People I blocked, to unblock them. Only shown when there are some. */
function BlockedList() {
  const { data: blocked } = useBlocked()
  const unblock = useUnblock()
  if (!blocked?.length) return null
  return (
    <div>
      <SectionTitle title="Blocked" aside={blocked.length} />
      <ul className={cn(card, 'mt-3 divide-y divide-border')}>
        {blocked.map((b) => (
          <li key={b.otherId} className="flex items-center gap-3 p-4">
            <p className="min-w-0 flex-1 truncate text-sm text-foreground">@{b.username}</p>
            <button
              type="button"
              disabled={unblock.isPending}
              onClick={() => unblock.mutate(b.otherId, { onSuccess: () => toast.success(`@${b.username} is unblocked. You can add each other again with your codes.`) })}
              className={cn(button, 'h-9 border border-border bg-secondary text-foreground')}
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FriendRow({ f, rank, unread, onOpen }: { f: Friend; rank: number; unread: number; onOpen: () => void }) {
  const name = f.petName || 'Fico'
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${name}, @${f.username}, level ${f.level}, ${f.streak}-day streak. Open to battle or chat.`}
        className="flex w-full items-center gap-3 p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:p-4"
      >
        <span className="w-5 shrink-0 text-center font-heading text-sm font-bold text-muted-foreground tabular-nums">{rank}</span>
        <span className="relative shrink-0">
          <PixelPet piece={f.look} wear={f.wearing} spin={false} className="h-16 w-14" />
          {unread > 0 && (
            <span className="absolute -right-1 top-0 grid h-5 min-w-5 place-items-center border-2 border-(--ink) bg-destructive px-1 text-[11px] font-bold leading-none text-white" aria-label={`${unread} new messages`}>
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-heading text-base font-bold text-foreground">{name}</span>
            <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {f.level}</span>
          </span>
          <span className="block truncate text-sm text-muted-foreground">@{f.username}</span>
        </span>
        <Streak days={f.streak} />
        <span className="ml-0.5 inline-flex h-9 shrink-0 items-center gap-1 border-2 border-(--ink) bg-gold/20 px-2 text-xs font-bold text-foreground">
          <Swords className="h-3.5 w-3.5" aria-hidden="true" />
          Battle
        </span>
      </button>
    </li>
  )
}

function FriendList({ friends, me, onOpen }: { friends: Friend[]; me: { level: number; streak: number; row: (rank: number) => ReactNode } | null; onOpen: (f: Friend) => void }) {
  const { data: summary } = useChatSummary()
  const unread = Object.fromEntries((summary ?? []).map((c) => [c.friendshipId, c.unread]))
  const { mutate } = useRemoveFriend()
  const accepted = friends.filter((f) => f.kind === 'friend').sort((a, b) => b.level - a.level || b.streak - a.streak)
  const outgoing = friends.filter((f) => f.kind === 'outgoing')
  return (
    <div>
      <SectionTitle title="Your friends" aside={accepted.length ? `${accepted.length} · by level` : undefined} />
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">Battle a friend&rsquo;s pet any time. It fights with their level and cards, even when they&rsquo;re away.</p>
      <ul className={cn(card, 'mt-3 divide-y divide-border')}>
        {/* You stand in the ranking too, so you can see where you are. */}
        {[...accepted.map((f) => ({ f, level: f.level, streak: f.streak })), ...(me ? [{ f: null, level: me.level, streak: me.streak }] : [])]
          .sort((a, b) => b.level - a.level || b.streak - a.streak || (a.f ? 1 : -1))
          .map((x, i) => (x.f ? <FriendRow key={x.f.id} f={x.f} rank={i + 1} unread={unread[x.f.id] ?? 0} onOpen={() => onOpen(x.f!)} /> : <Fragment key="me">{me!.row(i + 1)}</Fragment>))}
        {!accepted.length && <li className="p-4 text-sm text-muted-foreground">No friends yet. Share your code, and their pets will line up here next to yours.</li>}
        {outgoing.map((f) => (
          <li key={f.id} className="flex items-center gap-3 p-4 text-sm">
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              <strong className="text-foreground">@{f.username}</strong> · waiting for them to accept
            </span>
            <button type="button" onClick={() => mutate(f.id)} className="hit shrink-0 text-xs font-semibold text-muted-foreground hover:text-destructive">
              Cancel
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A friend up close: their pet, the score between you, their cards, and Battle. Remove is here too. */
function FriendSheet({ f, onClose, onBattle, onLive, onChat }: { f: Friend | null; onClose: () => void; onBattle: (f: Friend) => void; onLive: (f: Friend) => void; onChat: (f: Friend) => void }) {
  const [removing, setRemoving] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const { mutate, isPending } = useRemoveFriend()
  const shown = useRef<Friend | null>(null)
  if (f) shown.current = f
  const x = f ?? shown.current
  const foe = x ? rivalFoe({ id: x.id, petName: x.petName, level: x.level, hand: x.hand }) : null
  return (
    <>
      <Sheet open={!!f && !removing && !blocking} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="sm:max-w-md">
          {x && foe && (
            <>
              <SheetHeader>
                <SheetTitle>{foe.name}</SheetTitle>
                <SheetDescription>
                  @{x.username} · level {x.level} · {x.streak}-day streak
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pb-6">
                <PixelPet piece={x.look} wear={x.wearing} turnable label={`${foe.name}, a ${LOOK_NAME[x.look].toLowerCase()}`} className="h-44 w-full" />
                <p className="text-center font-heading text-lg text-foreground" aria-label={`Score: you ${x.myWins}, ${foe.name} ${x.theirWins}`}>
                  You {x.myWins} <span className="text-muted-foreground">–</span> {x.theirWins} {foe.name}
                </p>
                <div>
                  <p className="text-sm font-semibold text-foreground">{foe.name}&rsquo;s cards</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5 text-sm text-foreground">
                    {rivalHand(x.hand).map((id) => (
                      <li key={id} className="border border-border bg-secondary px-2 py-0.5">
                        {cardById(id)!.name}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground">
                    Weak spot <KindTag kind={foe.weak} /> <span className="ml-1">Resists</span> <KindTag kind={foe.tough} />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {foe.hp} HP, hits {foe.hit[0]} to {foe.hit[1]}.
                  </p>
                </div>
                <button type="button" onClick={() => onBattle(x)} className="h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
                  <Swords className="mr-2 inline h-4 w-4" aria-hidden="true" />
                  Battle {foe.name}
                </button>
                <button type="button" onClick={() => onLive(x)} className="-mt-1 h-12 w-full border-2 border-(--ink) bg-card text-base font-semibold text-foreground">
                  <Zap className="mr-2 inline h-4 w-4" aria-hidden="true" />
                  Live battle with @{x.username}
                </button>
                <p className="-mt-2 text-center text-xs text-muted-foreground">Battle: you play against their pet. Live: they play too, once they accept.</p>
                <button type="button" onClick={() => onChat(x)} className="h-12 w-full border-2 border-(--ink) bg-card text-base font-semibold text-foreground">
                  <MessageCircle className="mr-2 inline h-4 w-4" aria-hidden="true" />
                  Chat with @{x.username}
                </button>
                <div className="flex justify-center gap-2">
                  <button type="button" onClick={() => setRemoving(true)} className="h-10 px-3 text-sm font-semibold text-muted-foreground hover:text-destructive">
                    Remove @{x.username}
                  </button>
                  <button type="button" onClick={() => setBlocking(true)} className="h-10 px-3 text-sm font-semibold text-muted-foreground hover:text-destructive">
                    Block
                  </button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <BlockConfirm
        friend={blocking ? x : null}
        onClose={() => setBlocking(false)}
        onDone={onClose}
      />
      <ConfirmSheet
        open={removing}
        onOpenChange={(open) => !open && setRemoving(false)}
        variant="destructive"
        title={`Remove @${x?.username ?? ''}?`}
        description="You'll stop seeing each other's pets and can't battle any more. You can add each other again with your codes."
        confirmLabel="Remove"
        isConfirming={isPending}
        confirmingLabel="Removing…"
        onConfirm={() =>
          x &&
          mutate(x.id, {
            onSuccess: () => {
              setRemoving(false)
              onClose()
            },
          })
        }
      />
    </>
  )
}

const today = () => format(new Date(), 'yyyy-MM-dd')

/** A battle with a friend's pet. A win counts as the day's battle win (+XP once a day); either way the score is kept. */
function Duel({ f, state, loggedToday, onLeave }: { f: Friend; state: PetState; loggedToday: boolean; onLeave: () => void }) {
  const queryClient = useQueryClient()
  const saved = useBattleHand((s) => s.hand)
  const [hand] = useState(() => validHand(saved, state))
  const [foe] = useState(() => rivalFoe({ id: f.id, petName: f.petName, level: f.level, hand: f.hand }))
  const [prizeXp] = useState(() => (state.wonToday || !state.dayCounted ? 0 : XP_PER_WIN_DAY))
  const [fight, setFight] = useState(1)
  const name = state.name || 'Fico'
  const keep = (won: boolean) =>
    recordDuel(f.id, won)
      .then(() => queryClient.invalidateQueries({ queryKey: FRIENDS_KEY }))
      .catch((e) => console.warn('[friends] could not save the battle', e?.message ?? e))
  const onWin = () => {
    keep(true)
    const pet = queryClient.getQueryData<PetRow | null>(PET_KEY)
    const key = `win:${today()}`
    if (pet && !(key in pet.earned)) savePet(queryClient, { earned: { ...pet.earned, [key]: today() } }).catch(() => toast.error('Could not save the win. Check your connection.'))
  }
  return (
    <div>
      <BattleView
        key={fight}
        monster={foe}
        hand={hand}
        state={state}
        loggedToday={loggedToday}
        onWin={onWin}
        onLose={() => keep(false)}
        onAgain={() => setFight((n) => n + 1)}
        onLeave={onLeave}
        rival={{
          art: <PixelPet piece={f.look} wear={f.wearing} spin={false} facing={0.95} label={foe.name} className="h-full w-24" />,
          prizeXp,
          intro: `@${f.username}\u2019s ${foe.name} wants to battle! What will ${name} do?`,
          lost: `${foe.name} wins this time. Its weak spot is ${foe.weak === 'save' ? 'Save' : foe.weak === 'plan' ? 'Plan' : 'Calm'} cards.`,
        }}
      />
    </div>
  )
}

const FRIEND_TABS = ['friends', 'add', 'settings'] as const

export default function FriendsPage() {
  const game = usePetGame({ drive: true })
  const { state } = game
  useSocialSync(state)
  const savedHand = useBattleHand((s) => s.hand)
  const { data: friends, isLoading } = useFriends()
  const [open, setOpen] = useState<Friend | null>(null)
  const [duel, setDuel] = useState<Friend | null>(null)
  const [tab, setTab] = useSubTab(FRIEND_TABS)
  const history = useHistory()
  // The page stays mounted when another opens on top, so the tune follows the address too.
  const here = useLocation().pathname === '/pet/friends'
  useEffect(() => (duel && here ? requestTune('pvp') : undefined), [duel, here])

  // Your own pet in the list, so you can see where you stand.
  const me = state
    ? {
        level: state.level,
        streak: state.streak,
        row: (rank: number) => (
          <li className="flex items-center gap-3 bg-primary/5 p-3 sm:p-4">
            <span className="w-5 shrink-0 text-center font-heading text-sm font-bold text-primary tabular-nums">{rank}</span>
            <PixelPet piece={state.look} wear={cardFor(state, savedHand).wearing} spin={false} label={`${state.name || 'Your pet'}, you`} className="h-16 w-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2">
                <span className="truncate font-heading text-base font-bold text-foreground">{state.name || 'Fico'}</span>
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {state.level}</span>
              </p>
              <p className="text-sm text-muted-foreground">You</p>
            </div>
            <Streak days={state.streak} />
            <span className="ml-0.5 w-[66px] shrink-0" />
          </li>
        ),
      }
    : null
  // The battle takes the page's place, inside the same page, so the router keeps it.
  if (duel && state) {
    return (
      <Shell title="Friend battle">
        <Duel f={duel} state={state} loggedToday={game.facts.loggedDays.includes(today())} onLeave={() => setDuel(null)} />
      </Shell>
    )
  }
  return (
    <Shell>
      <SubTabs
        label="Friends"
        tabs={[
          { value: 'friends', label: 'Friends', badge: friends?.length || undefined },
          { value: 'add', label: 'Add & invite' },
          { value: 'settings', label: 'Settings' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'friends' && (
        <TabPanel value="friends" className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : friends ? (
            <>
              <Requests friends={friends} />
              <FriendList friends={friends} me={me} onOpen={setOpen} />
              <Link to="/pet/ranks" className={cn(card, 'flex min-h-14 items-center gap-3 px-4 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:px-5')}>
                <PixelIcon name="crown" className="size-5 shrink-0 text-gold" />
                <span className="flex-1">Most active days: see who logs the most</span>
                <span aria-hidden="true" className="text-[10px]">▶</span>
              </Link>
            </>
          ) : null}
          <Link to="/together" className={cn(card, 'flex items-center gap-3 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5')}>
            <PixelEmoji emoji="🏔️" className="size-8 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-heading text-base font-bold text-foreground">Plans with friends</span>
              <span className="block text-sm text-muted-foreground">Save up together, or plan a trip and split the costs</span>
            </span>
            <span aria-hidden="true" className="text-[10px] text-muted-foreground">▶</span>
          </Link>
        </TabPanel>
      )}
      {tab === 'add' && (
        <TabPanel value="add" className="space-y-4">
          <InviteCard />
          <AddFriend />
        </TabPanel>
      )}
      {tab === 'settings' && (
        <TabPanel value="settings" className="space-y-4">
          <NotifyCard />
          <BlockedList />
          <p className="px-1 text-sm text-muted-foreground">Friends see only your pet (its name, look, level, streak and battle cards) and the messages you send them. Never your money, except what you add to a plan you share with them.</p>
        </TabPanel>
      )}
      <FriendSheet
        f={open}
        onClose={() => setOpen(null)}
        onBattle={(f) => {
          playSound('versus')
          setOpen(null)
          setDuel(f)
        }}
        onChat={(f) => {
          setOpen(null)
          history.push(`/pet/chat?f=${f.id}`)
        }}
        onLive={(f) => {
          if (!state) return
          playSound('challenge')
          setOpen(null)
          const mine = cardFor(state, savedHand)
          challenge(f.id, { username: '', name: mine.petName, look: mine.look, wearing: mine.wearing, level: mine.level, hand: mine.hand })
            .then((id) => history.push(`/pet/live?match=${id}`))
            .catch((e) => toast.error(/already waiting/.test(e?.message ?? '') ? 'A challenge is already waiting. Give them a moment.' : 'Could not send the challenge. Check your connection.'))
        }}
      />
    </Shell>
  )
}
