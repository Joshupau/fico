'use client'

// The shared parts every card shows its data with: a title plate, stat lines with dotted leaders, stat boxes,
// item slots, block bars, and small sprites that take their look from the data. Amounts are always written out;
// the art is the fast read beside them.

import { useCallback, useMemo, type ReactNode } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { PixelIcon, type PixelIconName } from '@/components/pet/pixel-icons'
import { Sprite, blank, put } from '@/components/pet/pixel-sprites'
import { fillStyle } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** Title strip across the top of a card. The card needs p-4 (sm:p-5). */
export function Plate({ title, icon, to, linkLabel, children, tight }: { title: string; icon?: PixelIconName; to?: string; linkLabel?: string; children?: ReactNode; /** The card is p-4 on every size. */ tight?: boolean }) {
  return (
    <div className={cn('game-plate -mx-4 -mt-4 mb-4 flex min-h-11 items-center gap-2 px-4', !tight && 'sm:-mx-5 sm:-mt-5 sm:px-5')}>
      {icon && <PixelIcon name={icon} className="size-5 shrink-0 text-[#FFD064]" />}
      <h2 className="min-w-0 flex-1 truncate font-heading text-lg leading-tight">{title}</h2>
      {children}
      {to && (
        <Link to={to} className="flex min-h-11 shrink-0 items-center gap-1.5 pl-3 text-sm focus-visible:outline-2 focus-visible:outline-white">
          {linkLabel ?? 'See all'}
          <span aria-hidden="true" className="text-[10px]">▶</span>
        </Link>
      )}
    </div>
  )
}

/** One line of a stat sheet: label, dotted leader, value. */
export function StatLine({ icon, label, children, className }: { icon?: PixelIconName; label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 items-end gap-2 text-sm', className)}>
      <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
        {icon && <PixelIcon name={icon} className="size-4 shrink-0" />}
        <span className="truncate">{label}</span>
      </dt>
      <span aria-hidden="true" className="mb-1 min-w-3 flex-1 border-b-2 border-dotted border-muted-foreground/40" />
      <dd className="shrink-0 tabular-nums text-foreground">{children}</dd>
    </div>
  )
}

/** A boxed stat, two or three to a row. */
export function StatBox({ label, children, tone }: { label: ReactNode; children: ReactNode; tone?: string }) {
  return (
    <div className="game-stat min-w-0">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={cn('truncate text-base tabular-nums', tone ?? 'text-foreground')}>{children}</p>
    </div>
  )
}

/** The square an item sits in, like a bag screen. */
export const Slot = ({ children, className, color }: { children: ReactNode; className?: string; color?: string }) => (
  <span aria-hidden="true" className={cn('game-slot size-11', className)} style={color ? { backgroundColor: color } : undefined}>
    {children}
  </span>
)

/** A bar of blocks. `color` is any CSS colour. */
export const BlockBar = ({ pct, color = 'var(--exp)', className }: { pct: number; color?: string; className?: string }) => (
  <span aria-hidden="true" className={cn('block h-3 overflow-hidden bg-secondary', className)}>
    <span className="fill-bar block h-full" style={fillStyle(pct, { backgroundColor: color })} />
  </span>
)

/* ---------- Sprites ---------- */

/** Mixes a #rrggbb colour toward white (by > 0) or black (by < 0). Anything else is returned as it is. */
const shade = (hex: string, by: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return hex
  const to = by > 0 ? 255 : 0
  return '#' + [0, 2, 4].map((i) => { const v = parseInt(m[1].slice(i, i + 2), 16); return Math.round(v + (to - v) * Math.abs(by)).toString(16).padStart(2, '0') }).join('')
}

const GEM = ['..lllll..', '.lxlcccd.', 'lxlcccccd', 'lllccccdd', '.lcccccd.', '..lcccd..', '...lcd...', '....d....'].map((r) => [...r])
/** A cut gem in a category's own colour. */
export function GemSprite({ color, className }: { color: string; className?: string }) {
  const pal = useMemo(() => ({ c: color, l: shade(color, 0.35), d: shade(color, -0.35), x: '#FFFFFF' }), [color])
  return <Sprite grid={GEM} pal={pal} className={className} />
}

/** A small townsperson, always the same one for the same name. */
export function PersonSprite({ name, className }: { name: string; className?: string }) {
  const { grid, pal } = useMemo(() => {
    let h = 7
    for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const pick = <T,>(list: T[], salt: number) => list[Math.floor(h / salt) % list.length]
    const [hair, hairDark] = pick([['#3A2413', '#24150A'], ['#1E2433', '#10141F'], ['#8A4B1C', '#5E3010'], ['#C98B2B', '#8F5E14'], ['#6B3FA0', '#472870']], 1)
    const shirt = pick(['#2F7FE0', '#DB3A4E', '#2FB457', '#F0A630', '#00A3A0', '#A855F7'], 7)
    const skin = pick([['#F0C49A', '#D49C6C'], ['#D9A06B', '#B47A48'], ['#B9794A', '#8F5830']], 43)
    const long = Math.floor(h / 131) % 2 === 1
    const g = blank(14, 14)
    const box = (x: number, y: number, w: number, n: number, c: string) => { for (let j = y; j < y + n; j++) for (let i = x; i < x + w; i++) put(g, i, j, c) }
    box(3, 0, 8, 2, 'h')
    box(2, 1, 10, 4, 'h')
    box(3, 4, 8, 5, 's')
    box(10, 4, 1, 5, 'S')
    box(3, 4, long ? 8 : 3, 1, 'h')
    if (long) { box(2, 4, 1, 6, 'H'); box(11, 4, 1, 6, 'H') }
    put(g, 5, 6, 'k'); put(g, 8, 6, 'k'); put(g, 6, 8, 'S'); put(g, 7, 8, 'S')
    box(3, 10, 8, 4, 'c'); box(2, 11, 10, 3, 'c'); box(11, 11, 1, 3, 'C'); box(6, 9, 2, 2, 'S')
    return { grid: g, pal: { h: hair, H: hairDark, s: skin[0], S: skin[1], c: shirt, C: shade(shirt, -0.3), k: '#10141F' } }
  }, [name])
  return <Sprite grid={grid} pal={pal} className={className} />
}

/* A day on the spending map: a patch of grass with coins on it, more coins on bigger days. */
const COINS: Record<number, [number, number][]> = { 0: [], 1: [[6, 9]], 2: [[4, 10], [8, 8]], 3: [[3, 11], [8, 11], [6, 7]], 4: [[1, 12], [6, 12], [11, 12], [3, 8], [8, 8], [6, 4]] }
export function CoinTile({ level, className }: { level: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className={cn('block', className)}>
      <rect width="16" height="16" fill="var(--tile)" />
      {[[2, 3], [11, 2], [13, 7], [1, 8]].map(([x, y], i) => <rect key={i} x={x} y={y} width="2" height="1" fill="var(--tile-blade)" />)}
      <path d="M0 15h16v1H0zM15 0h1v16h-1z" fill="var(--tile-blade)" />
      {(COINS[level] ?? []).map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y - 1})`}>
          <path d="M1 0h3v1H1zM0 1h5v3H0zM1 4h3v1H1z" fill="#04060A" transform="translate(-.5 -.5) scale(1.2)" />
          <path d="M1 0h3v1H1zM0 1h5v2H0z" fill="#F0A630" />
          <path d="M1 3h3v1H1z" fill="#B5730E" />
          <path d="M1 1h2v1H1z" fill="#FFE9A8" />
        </g>
      ))}
    </svg>
  )
}

/* ---------- Sub tabs ---------- */

export interface SubTab<T extends string> {
  value: T
  label: string
  /** A small count or note after the label. */
  badge?: ReactNode
}

/**
 * The tab picked on a game page, kept in the address as `?tab=` so going back, or reloading, opens the same
 * one. Pages on the Map show one part at a time: a row of these buttons on top, and only the open part
 * below it, instead of every card stacked at once.
 */
export function useSubTab<T extends string>(tabs: readonly T[], fallback: T = tabs[0]): [T, (t: T) => void] {
  const location = useLocation()
  const history = useHistory()
  const asked = new URLSearchParams(location.search).get('tab') as T | null
  const tab = asked && tabs.includes(asked) ? asked : fallback
  const setTab = useCallback(
    (t: T) => {
      const q = new URLSearchParams(location.search)
      if (t === fallback) q.delete('tab')
      else q.set('tab', t)
      const search = q.toString()
      history.replace({ pathname: location.pathname, search: search ? `?${search}` : '' })
    },
    [history, location.pathname, location.search, fallback],
  )
  return [tab, setTab]
}

/** A row of pixel buttons that open one part of a page at a time. Scrolls sideways on a narrow phone. */
export function SubTabs<T extends string>({ label, tabs, value, onChange, className }: { label: string; tabs: SubTab<T>[]; value: T; onChange: (t: T) => void; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn('-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 pt-0.5 [scrollbar-width:none]', className)}>
      {tabs.map((t) => {
        const on = t.value === value
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`tab-${t.value}`}
            aria-selected={on}
            aria-controls={`panel-${t.value}`}
            onClick={() => onChange(t.value)}
            className={cn(
              'flex h-11 shrink-0 items-center gap-1.5 border-2 border-(--ink) px-3.5 font-heading text-sm transition-transform duration-(--dur-press) active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              on ? 'game-plate translate-y-0.5' : 'bg-card text-foreground shadow-[0_3px_0_var(--ink)]',
            )}
          >
            {t.label}
            {t.badge != null && <span className={cn('text-xs tabular-nums', on ? 'text-white/80' : 'text-muted-foreground')}>{t.badge}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** The open part under a SubTabs row. */
export const TabPanel = ({ value, children, className }: { value: string; children: ReactNode; className?: string }) => (
  <div role="tabpanel" id={`panel-${value}`} aria-labelledby={`tab-${value}`} className={className}>
    {children}
  </div>
)
