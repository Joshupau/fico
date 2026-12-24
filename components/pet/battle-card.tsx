'use client'

import { useRef } from 'react'
import { MonsterSprite } from '@/components/pet/monster-sprites'
import { PixelIcon, type PixelIconName } from '@/components/pet/pixel-icons'
import { KIND_NAME, cardLock, cardText, type Card, type Kind } from '@/utils/battle'
import { cn } from '@/lib/utils'

/** Card colors by kind, with the dark ink on top of all three. The kind is always written too. */
export const KIND_BG: Record<Kind, string> = { save: '#F0A630', plan: '#6FB4F5', calm: '#6CCF8E' }
export const INK = '#0B1020'

const ART: Record<string, PixelIconName> = {
  peck: 'egg', coin: 'pouch', umbrella: 'shield', merienda: 'gift', list: 'scroll', piggy: 'sack', gust: 'wand', fanflash: 'orb', fullfan: 'plant',
  wall: 'envelope', bell: 'calendar', spark: 'wand', flame: 'flame', payday: 'moneyIn', pockets: 'pouch', net: 'nest', breaker: 'card', rising: 'chart',
  brace: 'shield',
}

export function KindTag({ kind, className }: { kind: Kind; className?: string }) {
  return (
    <span className={cn('inline-block border-2 border-(--ink) px-1.5 text-[11px] font-bold leading-4', className)} style={{ backgroundColor: KIND_BG[kind], color: INK }}>
      {KIND_NAME[kind]}
    </span>
  )
}

export function CardArt({ card, className }: { card: Card; className?: string }) {
  return card.monster ? <MonsterSprite id={card.monster} still className={className} /> : <PixelIcon name={ART[card.id] ?? 'plus'} className={className} />
}

/** A card to pick from: its art, what it does, which slot it is in, or how to get it. */
export function BookCard({ card, owned, slot, match, onPick }: { card: Card; owned: boolean; /** Slot number (from 1) when it is in the deck. */ slot?: number; /** Against the monster picked now. */ match?: 'strong' | 'weak'; onPick?: (from: DOMRect) => void }) {
  const art = useRef<HTMLSpanElement>(null)
  const how = match === 'strong' ? 'Hits the weak spot. ' : match === 'weak' ? 'Resisted. ' : ''
  return (
    <button
      type="button"
      disabled={!owned}
      onClick={() => onPick?.(art.current!.getBoundingClientRect())}
      aria-label={`${card.name}, ${KIND_NAME[card.kind]}. ${cardText(card)}. ${owned ? `${how}${slot ? `In slot ${slot}, press to pick that slot` : 'Press to put it in your deck'}` : `Locked: ${cardLock(card)}`}`}
      className={cn(
        'game-outline relative flex min-w-0 flex-col bg-card p-1.5 text-left transition-transform duration-(--dur-press) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
        owned ? 'active:scale-[0.97]' : 'cursor-default'
      )}
    >
      <span ref={art} className={cn('flex h-14 items-center justify-center', slot && 'opacity-35')} style={{ backgroundColor: owned ? KIND_BG[card.kind] : 'var(--secondary)', color: owned ? INK : 'var(--muted-foreground)' }}>
        <CardArt card={card} className={cn(card.monster ? 'h-12 w-auto' : 'size-9', !owned && 'opacity-40 grayscale')} />
      </span>
      <span className="mt-1.5 font-heading text-base leading-tight text-foreground">{card.name}</span>
      <span className="mt-0.5 text-xs leading-snug text-muted-foreground">{owned ? cardText(card) : cardLock(card)}</span>
      {owned && match && <span className={cn('mt-0.5 text-xs font-semibold leading-snug', match === 'strong' ? 'text-foreground' : 'text-muted-foreground')}>{match === 'strong' ? '▲ Weak spot' : '▼ Resisted'}</span>}
      <span className="mt-auto flex items-center justify-between gap-1 pt-1.5">
        <KindTag kind={card.kind} />
        <span className="text-[11px] font-semibold text-muted-foreground">{owned ? `×${card.uses}` : 'Locked'}</span>
      </span>
      {slot && <span className="absolute right-0 top-0 bg-(--plate) px-1.5 py-0.5 text-[11px] font-bold leading-4 text-white">Slot {slot}</span>}
    </button>
  )
}

/** A card as a move in battle: big enough to tap, with plays left and whether it hits the weak spot. */
export function MoveButton({ card, left, note, disabled, onPlay, className }: { card: Card; left: number; note?: string; disabled: boolean; onPlay: () => void; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled || left <= 0}
      onClick={onPlay}
      className={cn('game-outline flex min-h-19 min-w-0 flex-col justify-between px-2.5 py-2 text-left transition-[transform,opacity] duration-(--dur-press) active:scale-[0.97] disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary', className)}
      style={{ backgroundColor: KIND_BG[card.kind], color: INK }}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-heading text-lg leading-tight">{card.name}</span>
        <CardArt card={card} className={card.monster ? 'h-6 w-auto shrink-0' : 'size-5 shrink-0'} />
      </span>
      <span className="text-xs font-medium leading-snug">{cardText(card)}</span>
      <span className="mt-1 flex items-baseline justify-between text-xs font-bold">
        <span>{note ?? KIND_NAME[card.kind]}</span>
        <span className="tabular-nums">{Number.isFinite(left) ? `${left}/${card.uses}` : ''}</span>
      </span>
    </button>
  )
}
