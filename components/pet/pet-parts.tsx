'use client'

import { FlameSprite } from '@/components/pet/pixel-sprites'
import { useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Pencil } from '@/components/ui/icons'
import toast from 'react-hot-toast'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { fieldClass } from '@/components/ui/form-sheet'
import { fillStyle } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { claimPetName, useSavePet } from '@/queries/user/pet/pet'
import { MAX_LEVEL, NAME_IDEAS, NAME_MAX, cleanName, type PetState } from '@/utils/pet'

/**
 * The name sits above the pet: a speech bubble while it has no name, then a name tag. Both open the
 * name dialog, so naming happens where the user is already looking (Jakob: tap the thing to edit it).
 */
export function NameTag({ state, onOpen }: { state: PetState; onOpen: () => void }) {
  const named = !!state.name
  if (!named) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Name your pet"
        className="relative inline-flex min-h-11 items-center gap-2 rounded-2xl bg-foreground px-4 py-2 text-[15px] font-semibold text-background shadow-ios transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        Hi! What&apos;s my name?
        <span className="pet-bubble-cta text-sm font-semibold" aria-hidden="true">
          Name me
        </span>
        {/* the bubble's tail, pointing at the pet */}
        <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 size-3.5 -translate-x-1/2 rotate-45 rounded-br-[3px] bg-foreground" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${state.name}. Rename your pet`}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border bg-secondary/80 px-4 transition-[transform,border-color] duration-(--dur-press) hover:border-primary/50 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className={cn('truncate font-heading text-lg font-semibold', state.level >= MAX_LEVEL ? 'text-gold' : 'text-foreground')}>{state.name}</span>
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-primary" aria-hidden="true">
        <Pencil className="h-3.5 w-3.5" />
        Rename
      </span>
    </button>
  )
}

/** "Level 4 · 30 / 110 XP to level 5" and the bar. */
export function LevelBar({ state, className }: { state: PetState; className?: string }) {
  const text = state.isMax ? `${state.xp} XP · max level` : `${state.intoLevel} / ${state.levelSpan} XP to level ${state.level + 1}`
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <span className="text-sm font-semibold text-foreground">Level {state.level}</span>
        <span className="tabular-nums">{text}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={state.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Level ${state.level}, ${text}`}>
        <div className="fill-bar h-full rounded-full bg-gold" style={fillStyle(state.pct)} />
      </div>
    </div>
  )
}

export function StreakChip({ streak }: { streak: number }) {
  return (
    <span
      title={`${streak}-day streak`}
      aria-label={`${streak}-day streak`}
      className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', streak ? 'bg-warning/15 text-warning' : 'bg-secondary text-muted-foreground')}
    >
      <FlameSprite lit={streak > 0} className="h-4 w-3.5" />
      {streak}
    </span>
  )
}

/** Name or rename the pet: four ideas, an inline error for an empty name, Enter saves, Esc closes. */
export function NameDialog({ open, onOpenChange, current }: { open: boolean; onOpenChange: (open: boolean) => void; current: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  // Focus goes back to whatever opened the dialog (the bubble or name tag). A layout effect runs
  // before the dialog's own effect moves focus into the field.
  const opener = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (open) opener.current = document.activeElement as HTMLElement | null
  }, [open])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/60 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            opener.current?.focus({ preventScroll: true })
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            inputRef.current?.focus()
            inputRef.current?.select()
          }}
          className="fixed left-1/2 top-1/2 z-[71] w-[min(92vw,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border bg-card px-5 pb-4 pt-6 shadow-ios-lg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          {/* Mounted only while open, so each opening starts from the saved name. */}
          <NameForm current={current} inputRef={inputRef} onDone={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function NameForm({ current, inputRef, onDone }: { current: string; inputRef: RefObject<HTMLInputElement | null>; onDone: () => void }) {
  const first = !current
  const [value, setValue] = useState(current)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const { mutate: save, isPending } = useSavePet()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const name = cleanName(value)
    if (!name) {
      setError('Type a name, or pick one below.')
      inputRef.current?.focus()
      return
    }
    if (name === current) return onDone()
    // Names are unique across Fico, so check with the server before saving.
    setChecking(true)
    const claim = await claimPetName(name)
    setChecking(false)
    if (claim !== 'ok') {
      setError(
        claim === 'taken'
          ? `${name} is already taken. Try another name.`
          : claim === 'bad'
            ? `Up to ${NAME_MAX} letters.`
            : 'Can\u2019t check the name right now. Connect to the internet and try again.'
      )
      inputRef.current?.focus()
      return
    }
    save(
      { name },
      {
        onSuccess: () => {
          if (!first) toast.success(`Renamed to ${name}`)
        },
        onError: () => toast.error('Could not save the name. Try again.'),
      }
    )
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{first ? 'Name your pet' : 'Rename'}</p>
      <DialogPrimitive.Title className="mt-1 text-center font-heading text-xl font-semibold text-foreground">{first ? 'What should I be called?' : `Not ${current} any more?`}</DialogPrimitive.Title>
      <DialogPrimitive.Description className="sr-only">Up to {NAME_MAX} letters. Every pet in Fico has its own name.</DialogPrimitive.Description>
      <label htmlFor="pet-name" className="sr-only">
        Pet name
      </label>
      <input
        id="pet-name"
        ref={inputRef}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          if (error) setError('')
        }}
        maxLength={NAME_MAX}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="Type a name"
        aria-invalid={error ? true : undefined}
        aria-describedby="pet-name-error"
        className={cn(fieldClass, 'mt-4 h-12 text-base', error && 'border-destructive')}
      />
      <p id="pet-name-error" aria-live="polite" className="mt-1.5 min-h-[18px] px-1 text-[13px] text-destructive">
        {error}
      </p>
      <div role="group" aria-label="Ideas" className="flex flex-wrap gap-1.5">
        {NAME_IDEAS.filter((n) => n !== current).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setValue(n)
              setError('')
              inputRef.current?.focus()
            }}
            className="min-h-9 rounded-full border border-border bg-secondary px-3 text-[13.5px] text-foreground transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {n}
          </button>
        ))}
      </div>
      {first && <p className="mt-3 text-center text-sm text-muted-foreground">+30 XP for naming me</p>}
      <button
        type="submit"
        disabled={isPending || checking}
        className="mt-4 h-12 w-full rounded-2xl bg-primary text-base font-semibold text-primary-foreground shadow-ios transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {checking ? 'Checking\u2026' : 'Save name'}
      </button>
      <DialogPrimitive.Close className="mt-1 h-11 w-full rounded-xl text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        Cancel
      </DialogPrimitive.Close>
    </form>
  )
}
