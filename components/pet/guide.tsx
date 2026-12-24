'use client'

// The game's guides, spoken by the three keepers: the first-time tour of the Map, the Guide tab in the
// Map's menu, and the "How it works" button on game pages. Words and targets are in utils/guides.ts.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KEEPERS, KeeperSprite } from '@/components/pet/room-scene'
import { TextBox } from '@/components/pet/text-box'
import { playSound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { GUIDES, TOUR, guideById, type Guide, type GuideId } from '@/utils/guides'

/** One guide: the keeper, the pages in a text box (tap for the next), and where to go. */
export function GuideTalk({ guide, onShow, onClose, className }: { guide: Guide; onShow?: (thing: string) => void; onClose?: () => void; className?: string }) {
  const keeper = KEEPERS[guide.who]
  return (
    <section aria-label={`${guide.title}, told by ${keeper.name}`} className={cn('game-window p-3', className)}>
      <div className="flex items-start gap-3">
        <KeeperSprite room={guide.who} className="h-16 w-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {keeper.name} · {keeper.title}
          </p>
          <h3 className="font-heading text-lg leading-tight text-foreground">{guide.title}</h3>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close the guide" className="grid size-11 shrink-0 place-items-center text-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            ✕{'\uFE0E'}
          </button>
        )}
      </div>
      <TextBox pages={guide.pages} className="mt-2 border-0 shadow-none" />
      {guide.pages.length > 1 && <p className="mt-1 text-xs text-muted-foreground">Tap the text for the next page ({guide.pages.length} in all).</p>}
      {guide.thing && onShow ? (
        <button
          type="button"
          onClick={() => onShow(guide.thing!)}
          className="mt-3 h-11 w-full bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Show me on the map
        </button>
      ) : guide.href ? (
        <Link to={guide.href} className="mt-3 flex h-11 w-full items-center justify-center bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {guide.hrefLabel}
        </Link>
      ) : null}
    </section>
  )
}

/** The Guide tab in the Map's menu: a list of topics, one open at a time, and the tour again. */
export function GuideList({ onShow, onTour }: { onShow: (thing: string) => void; onTour: () => void }) {
  const [open, setOpen] = useState<GuideId | null>(null)
  if (open) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(null)} className="mb-2 h-11 border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <span aria-hidden="true">◀{'\uFE0E'} </span>All guides
        </button>
        <GuideTalk guide={guideById(open)} onShow={onShow} className="mx-auto max-w-xl" />
      </div>
    )
  }
  return (
    <>
      <h2 className="px-1 font-heading text-lg text-foreground">Guide</h2>
      <p className="mt-1 px-1 text-xs text-muted-foreground">Pick a topic. Old Moss, Hal and Warden Pip explain it in a few lines.</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              onClick={() => {
                playSound('select')
                setOpen(g.id)
              }}
              className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <KeeperSprite room={g.who} className="h-9 w-6 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{g.title}</span>
                <span className="block text-xs text-muted-foreground">{g.line}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onTour} className="mt-3 h-11 w-full border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        Play the first-time tour again
      </button>
    </>
  )
}

/** The first visit to the Map: Old Moss walks through the basics, a page at a time. Skip ends it. */
export function MapTour({ onDone }: { onDone: () => void }) {
  const [at, setAt] = useState(0)
  const last = at === TOUR.length - 1
  return (
    <section role="dialog" aria-modal="true" aria-labelledby="map-tour-h" className="absolute inset-x-2 top-16 z-20">
      <div className="game-window mx-auto max-w-md p-4">
        <div className="flex items-center gap-3">
          <KeeperSprite room="den" className="h-16 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="map-tour-h" className="font-heading text-xl leading-tight text-foreground">
              {KEEPERS.den.name}
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {at + 1} of {TOUR.length}
            </p>
          </div>
        </div>
        <TextBox key={at} pages={[TOUR[at]]} className="mt-2 border-0 shadow-none" />
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onDone} className="h-12 flex-1 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            {last ? 'Close' : 'Skip'}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => {
              playSound('select')
              if (last) onDone()
              else setAt(at + 1)
            }}
            className="h-12 flex-[2] bg-primary text-base font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {last ? 'Let\u2019s go' : 'Next'}
          </button>
        </div>
      </div>
    </section>
  )
}

/** "How it works" on a game page: opens that page's guide under the title, and closes again. */
export function GuideButton({ id }: { id: GuideId }) {
  const [open, setOpen] = useState(false)
  const guide = guideById(id)
  return (
    <div className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          playSound(open ? 'back' : 'select')
          setOpen(!open)
        }}
        className="inline-flex h-11 items-center gap-2 border-2 border-(--ink) bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <KeeperSprite room={guide.who} className="h-7 w-5" />
        {open ? 'Close guide' : 'How it works'}
      </button>
      {open && <GuideTalk guide={{ ...guide, href: undefined, thing: undefined }} className="mt-2" />}
    </div>
  )
}
