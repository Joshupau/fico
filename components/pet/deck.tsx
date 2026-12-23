'use client'

// The deck: four slots like a cartridge console. Tap a slot, tap a card, and the card flies over and
// clicks in while the old one pops out. The hand is saved at once; the flight is only for show.

import { useLayoutEffect, useRef, useState } from 'react'
import { BookCard, CardArt, INK, KIND_BG } from '@/components/pet/battle-card'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { playSound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { CARDS, HAND_SIZE, KIND_NAME, bestHand, cardById, ownsCard, putInSlot, type Card, type Kind, type Monster, type Player } from '@/utils/battle'

/* Storyboard, ms after the tap:
     0    the old card pops up out of the slot and fades
     0    the new card lifts off the tray and arcs to just above the slot
   300    it is pushed down into the slot; the slot gives a little (thump) */
const TIMING = { fly: 300, push: 140, eject: 180, stagger: 60 }
const LIFT = 26 // px above its resting place where the push starts
const ARC = 0.15 // how far the path bulges, as a part of its length

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'ease'

/** A copy of a card that floats over everything, sheet included. */
function ghostOf(el: HTMLElement, box: DOMRect) {
  const ghost = el.cloneNode(true) as HTMLElement
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, { position: 'fixed', inset: 'auto', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: '0', zIndex: '60', pointerEvents: 'none' })
  document.body.appendChild(ghost)
  return ghost
}

function eject(el: HTMLElement) {
  const ghost = ghostOf(el, el.getBoundingClientRect())
  ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(-${LIFT}px)`, opacity: 0 }], { duration: TIMING.eject, easing: token('--ease-leave'), fill: 'forwards' }).finished.finally(() => ghost.remove())
}

/** Flies a card from the tray to its slot and pushes it in. Returns a way to stop early. */
function insert(el: HTMLElement, from: DOMRect, delay: number) {
  const rest = el.getBoundingClientRect()
  const ghost = ghostOf(el, rest)
  const dx = from.left + from.width / 2 - (rest.left + rest.width / 2)
  const dy = from.top + from.height / 2 - (rest.top + rest.height / 2)
  const bulge = Math.hypot(dx, dy) * ARC * (dx < 0 ? -1 : 1)
  const path = Array.from({ length: 13 }, (_, i) => {
    const p = i / 12
    const left = 1 - p
    const up = Math.sin(Math.PI * p)
    return { transform: `translate(${dx * left + bulge * up}px, ${dy * left - LIFT * p}px) scale(${1 + 0.2 * up})` }
  })
  const flight = ghost.animate(path, { duration: TIMING.fly, delay, easing: token('--ease-move'), fill: 'both' })
  const push = el.animate([{ transform: `translateY(-${LIFT}px)` }, { transform: 'none' }], { duration: TIMING.push, delay: delay + TIMING.fly, easing: token('--ease-appear'), fill: 'backwards' })
  // The real card waits out of sight until its copy gets there.
  el.style.visibility = 'hidden'
  let stopped = false
  const land = () => {
    ghost.remove()
    el.style.visibility = ''
  }
  flight.finished.then(land, land)
  push.finished.then(
    () => {
      if (stopped) return
      playSound('block')
      el.parentElement?.animate([{ transform: 'none' }, { transform: 'translateY(3px)' }, { transform: 'none' }], { duration: TIMING.push, easing: 'steps(3, end)' })
    },
    () => undefined
  )
  return () => {
    stopped = true
    flight.cancel()
    push.cancel()
  }
}

type Cards = React.RefObject<(HTMLSpanElement | null)[]>

function Rack({ hand, active, cards, onSlot }: { hand: string[]; active?: number; cards?: Cards; onSlot: (i: number) => void }) {
  return (
    <ul className="deck-rack grid grid-cols-4 gap-2 p-2">
      {Array.from({ length: HAND_SIZE }, (_, i) => {
        const card = cardById(hand[i] ?? '')
        const on = active === i
        return (
          <li key={i} className="min-w-0">
            <button
              type="button"
              onClick={() => onSlot(i)}
              aria-pressed={active === undefined ? undefined : on}
              aria-label={`Slot ${i + 1}: ${card ? card.name : 'empty'}${active === undefined ? '. Change' : ''}`}
              className={cn('relative block h-24 w-full outline-2 focus-visible:outline-offset-4 focus-visible:outline-white', on ? 'outline-solid outline-[#F0A630]' : 'outline-transparent')}
            >
              <span className="deck-well absolute inset-0" />
              {card ? (
                <span
                  key={card.id}
                  ref={(el) => {
                    if (cards) cards.current[i] = el
                  }}
                  className="absolute inset-x-1.5 top-1.5 flex h-16 items-center justify-center border-2 border-[#0B1020] pb-2"
                  style={{ backgroundColor: KIND_BG[card.kind], color: INK }}
                >
                  <CardArt card={card} className={card.monster ? 'h-10 w-auto' : 'size-8'} />
                </span>
              ) : (
                <span aria-hidden="true" className="absolute inset-x-1.5 top-1.5 grid h-12 place-items-center border-2 border-dashed border-white/40 text-xl font-bold text-white/70">
                  +
                </span>
              )}
              <span className="deck-lip absolute inset-x-0 bottom-0 flex h-9 items-center justify-center px-1 text-center text-[11px] font-semibold leading-[1.15] text-white">{card ? card.name : 'Empty'}</span>
              {/* The light: on in the card's colour. */}
              <span aria-hidden="true" className="absolute bottom-8 right-1 size-1.5 border border-[#0B1020]" style={{ backgroundColor: card ? KIND_BG[card.kind] : '#0B1020' }} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

type Foe = Pick<Monster, 'name' | 'weak' | 'tough'>
interface DeckProps {
  hand: string[]
  setHand: (hand: string[]) => void
  player: Player
  foe: Foe
}

/** The four slots, and the sheet that opens on the slot that was tapped. */
export function Deck({ className, ...deck }: DeckProps & { className?: string }) {
  const [open, setOpen] = useState(false)
  const [first, setFirst] = useState(0)
  const show = (i: number) => {
    setFirst(Math.min(i, deck.hand.length))
    setOpen(true)
  }
  return (
    <section aria-label="Your deck" className={className}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">Your deck</h3>
        <button type="button" onClick={() => show(deck.hand.length < HAND_SIZE ? deck.hand.length : 0)} className="-mr-2 h-11 px-2 text-sm font-semibold text-primary dark:text-(--primary-text)">
          Change cards
        </button>
      </div>
      <Rack hand={deck.hand} onSlot={show} />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 sm:max-w-md">
          <Builder {...deck} first={first} onDone={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </section>
  )
}

const KINDS: (Kind | 'all')[] = ['all', 'save', 'plan', 'calm']

function Builder({ hand, setHand, player, foe, first, onDone }: DeckProps & { first: number; onDone: () => void }) {
  const [slot, setSlot] = useState(first)
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const [news, setNews] = useState('')
  /** The hand before "Pick for me", until the next change. */
  const [before, setBefore] = useState<string[] | null>(null)
  const cards = useRef<(HTMLSpanElement | null)[]>([])
  const flights = useRef(new Map<number, { from: DOMRect; delay: number }>())
  const stops = useRef(new Map<number, () => void>())

  useLayoutEffect(() => {
    flights.current.forEach(({ from, delay }, i) => {
      const el = cards.current[i]
      if (el) stops.current.set(i, insert(el, from, delay))
    })
    flights.current.clear()
  }, [hand])
  useLayoutEffect(() => {
    const all = stops.current
    return () => all.forEach((stop) => stop())
  }, [])

  const change = (next: string[], from: DOMRect) => {
    const moved = next.flatMap((id, i) => (id === hand[i] ? [] : [i]))
    if (!moved.length) return
    playSound('card')
    if (calm()) return setHand(next)
    moved.forEach((i, n) => {
      stops.current.get(i)?.()
      const old = cards.current[i]
      if (old && hand[i]) eject(old)
      flights.current.set(i, { from, delay: n * TIMING.stagger })
    })
    setHand(next)
  }

  const pick = (card: Card, from: DOMRect) => {
    const at = hand.indexOf(card.id)
    if (at >= 0) return choose(at)
    const to = Math.min(slot, hand.length)
    const out = cardById(hand[to] ?? '')
    const next = putInSlot(hand, to, card.id)
    change(next, from)
    setBefore(null)
    setNews(`${card.name} is in slot ${to + 1}.${out ? ` ${out.name} is out.` : ''}`)
    // Filling up: go on to the next empty slot. Swapping: stay, to try another card in the same place.
    setSlot(!out && next.length < HAND_SIZE ? next.length : to)
  }
  const choose = (i: number) => {
    playSound('select')
    setSlot(Math.min(i, hand.length))
    setNews('')
  }
  const auto = (from: DOMRect) => {
    if (before) {
      change(before, from)
      setBefore(null)
      return setNews('Your cards are back.')
    }
    const next = bestHand(player, foe, hand)
    if (next.every((id, i) => id === hand[i])) return setNews(`This is already a strong deck for ${foe.name}.`)
    change(next, from)
    setBefore(hand)
    setNews(`A strong deck for ${foe.name}.`)
  }

  const inKind = CARDS.filter((c) => kind === 'all' || c.kind === kind)
  const owned = inKind.filter((c) => ownsCard(c, player))
  const locked = inKind.filter((c) => !ownsCard(c, player))
  const current = cardById(hand[slot] ?? '')
  const grid = 'grid grid-cols-2 gap-3 min-[360px]:grid-cols-3'
  return (
    <>
      <div className="px-4 pt-3 md:pt-5">
        <div className="flex items-center justify-between gap-3 md:pr-10">
          <SheetTitle className="font-heading text-xl">Your deck</SheetTitle>
          <button type="button" onClick={(e) => auto(e.currentTarget.getBoundingClientRect())} className="game-btn h-11 bg-card px-3 text-sm font-semibold text-foreground">
            {before ? 'Undo' : 'Pick for me'}
          </button>
        </div>
        <SheetDescription className="sr-only">Pick a slot, then a card to put in it.</SheetDescription>
        <div className="mt-3">
          <Rack hand={hand} active={slot} cards={cards} onSlot={choose} />
        </div>
        <p role="status" className="mt-2 min-h-10 text-sm leading-5 text-foreground">
          {news || (current ? `Tap a card to swap out ${current.name}.` : `Tap a card to fill slot ${slot + 1}.`)}
        </p>
        <div role="group" aria-label="Kind of card" className="mt-1 grid grid-cols-4 gap-2 pb-3">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={cn('h-11 border-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', kind === k ? 'border-foreground' : 'border-(--ink)', k === 'all' && (kind === k ? 'bg-foreground text-background' : 'bg-card text-foreground'), k !== 'all' && kind !== k && 'bg-card text-foreground')}
              style={k !== 'all' && kind === k ? { backgroundColor: KIND_BG[k], color: INK } : undefined}
            >
              {k === 'all' ? 'All' : KIND_NAME[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t-2 border-(--ink) px-4 pb-6 pt-4">
        <div className={grid}>
          {owned.map((c) => (
            <BookCard key={c.id} card={c} owned slot={hand.indexOf(c.id) + 1 || undefined} match={!c.power ? undefined : c.kind === foe.weak ? 'strong' : c.kind === foe.tough ? 'weak' : undefined} onPick={(from) => pick(c, from)} />
          ))}
        </div>
        {locked.length > 0 && (
          <>
            <h3 className="mt-6 text-base font-semibold text-foreground">Not found yet</h3>
            <p className="mb-3 mt-0.5 text-sm text-muted-foreground">Cards come from levels, achievements and beaten monsters, never from how much money you have.</p>
            <div className={grid}>
              {locked.map((c) => (
                <BookCard key={c.id} card={c} owned={false} />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="border-t-2 border-(--ink) p-4">
        <button type="button" onClick={onDone} className="h-12 w-full bg-primary text-base font-semibold text-primary-foreground">
          Done
        </button>
      </div>
    </>
  )
}
