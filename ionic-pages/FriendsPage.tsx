'use client'

// Friends and referrals: your friend code and invite link, adding a friend by code, requests, and your
// friends' pets ranked by level. Friends only ever see a pet card (pet name, shape, outfit, level and
// streak), never money. Data: queries/user/friends/friends.ts (migration 0080).

import { Fragment, useState, type FormEvent, type ReactNode } from 'react'
import { IonContent, IonPage } from '@ionic/react'
import toast from 'react-hot-toast'
import { Copy, Share2, UserPlus } from '@/components/ui/icons'
import { PixelEmoji } from '@/components/ui/pixel-emoji'
import { EmptyState } from '@/components/peacock-mascot'
import { PixelPet } from '@/components/pet/pixel-pet'
import { FlameSprite } from '@/components/pet/pixel-sprites'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { usePetGame } from '@/hooks/use-pet-game'
import { cardFor, useSocialSync } from '@/hooks/use-social-sync'
import { useAddFriend, useFriends, useRemoveFriend, useRespond, useSocialMe, type AddResult, type Friend } from '@/queries/user/friends/friends'
import { CLOTHES, LOOK_NAME } from '@/utils/pet'
import { cleanCode, inviteLink, isCode, showCode } from '@/utils/referral'
import { cn } from '@/lib/utils'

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

function Shell({ children }: { children: ReactNode }) {
  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your pet</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-foreground sm:text-3xl">Friends</h1>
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
                onClick={() => mutate({ id: f.id, accept: true }, { onSuccess: () => toast.success(`You and @${f.username} are friends`) })}
                className={cn(button, 'h-9 bg-primary text-primary-foreground')}
              >
                Accept
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FriendRow({ f, rank, onRemove }: { f: Friend; rank: number; onRemove: () => void }) {
  const name = f.petName || 'Fico'
  return (
    <li className="flex items-center gap-3 p-3 sm:p-4">
      <span className="w-5 shrink-0 text-center font-heading text-sm font-bold text-muted-foreground tabular-nums">{rank}</span>
      <PixelPet piece={f.look} wear={f.wearing} spin={false} label={`${name}, a ${LOOK_NAME[f.look].toLowerCase()}`} className="h-16 w-14 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="truncate font-heading text-base font-bold text-foreground">{name}</span>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {f.level}</span>
        </p>
        <p className="truncate text-sm text-muted-foreground">@{f.username}</p>
      </div>
      <Streak days={f.streak} />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove @${f.username}`}
        className="hit ml-1 shrink-0 rounded-xl px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-destructive"
      >
        Remove
      </button>
    </li>
  )
}

function FriendList({ friends, me }: { friends: Friend[]; me: { level: number; streak: number; row: (rank: number) => ReactNode } | null }) {
  const [removing, setRemoving] = useState<Friend | null>(null)
  const { mutate, isPending } = useRemoveFriend()
  const accepted = friends.filter((f) => f.kind === 'friend').sort((a, b) => b.level - a.level || b.streak - a.streak)
  const outgoing = friends.filter((f) => f.kind === 'outgoing')
  return (
    <div>
      <SectionTitle title="Your friends" aside={accepted.length ? `${accepted.length} · by level` : undefined} />
      <ul className={cn(card, 'mt-3 divide-y divide-border')}>
        {/* You stand in the ranking too, so you can see where you are. */}
        {[...accepted.map((f) => ({ f, level: f.level, streak: f.streak })), ...(me ? [{ f: null, level: me.level, streak: me.streak }] : [])]
          .sort((a, b) => b.level - a.level || b.streak - a.streak || (a.f ? 1 : -1))
          .map((x, i) => (x.f ? <FriendRow key={x.f.id} f={x.f} rank={i + 1} onRemove={() => setRemoving(x.f)} /> : <Fragment key="me">{me!.row(i + 1)}</Fragment>))}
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
      <ConfirmSheet
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        variant="destructive"
        title={`Remove @${removing?.username ?? ''}?`}
        description="You'll stop seeing each other's pets. You can add each other again with your codes."
        confirmLabel="Remove"
        isConfirming={isPending}
        confirmingLabel="Removing…"
        onConfirm={() => removing && mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      />
    </div>
  )
}

export default function FriendsPage() {
  const { state } = usePetGame({ drive: true })
  useSocialSync(state)
  const { data: friends, isLoading } = useFriends()
  // Your own pet in the list, so you can see where you stand.
  const me = state
    ? {
        level: state.level,
        streak: state.streak,
        row: (rank: number) => (
          <li className="flex items-center gap-3 bg-primary/5 p-3 sm:p-4">
            <span className="w-5 shrink-0 text-center font-heading text-sm font-bold text-primary tabular-nums">{rank}</span>
            <PixelPet piece={state.look} wear={cardFor(state).wearing} spin={false} label={`${state.name || 'Your pet'}, you`} className="h-16 w-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2">
                <span className="truncate font-heading text-base font-bold text-foreground">{state.name || 'Fico'}</span>
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">Lv {state.level}</span>
              </p>
              <p className="text-sm text-muted-foreground">You</p>
            </div>
            <Streak days={state.streak} />
            <span className="ml-1 w-[52px] shrink-0" />
          </li>
        ),
      }
    : null
  return (
    <Shell>
      <InviteCard />
      <AddFriend />
      {isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : friends ? (
        <>
          <Requests friends={friends} />
          <FriendList friends={friends} me={me} />
        </>
      ) : null}
      <p className="px-1 text-sm text-muted-foreground">Friends see only your pet: its name, look, level and streak. Never your money.</p>
    </Shell>
  )
}
