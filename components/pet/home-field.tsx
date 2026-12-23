'use client'

// Home's field, laid out like a handheld game's battle screen: the pet in front with its status box
// (HP is today's safe to spend, EXP its level), and the next bill across from it. Every value is
// written beside its bar; the art is original and drawn here.

import { HomePet } from '@/components/pet/home-pet'
import { HpBar } from '@/components/pet/hp-bar'
import { EnvelopeSprite } from '@/components/pet/pixel-sprites'
import { usePetGame } from '@/hooks/use-pet-game'
import type { HomeScene, Sky } from '@/utils/pet-scene'

const SKY: Record<Sky, { bands: [string, string, string]; hill: string; grass: string; blade: string; pad: string; rim: string }> = {
  day: { bands: ['#9ADFF2', '#BDEBF4', '#DDF6F3'], hill: '#8FD6A8', grass: '#79CB8C', blade: '#5DB574', pad: '#A6E08F', rim: '#4E9E63' },
  dusk: { bands: ['#F2A27A', '#F7C08D', '#FBDDAA'], hill: '#B48A74', grass: '#7FA667', blade: '#668C52', pad: '#A5C77F', rim: '#56753F' },
  night: { bands: ['#14224A', '#1C3160', '#274274'], hill: '#1F4A58', grass: '#1F5B4E', blade: '#17483E', pad: '#2F7A63', rim: '#123A32' },
}

/** An oval drawn in pixel rows, for the ground each side stands on. */
function Pad({ x, y, w, fill, rim }: { x: number; y: number; w: number; fill: string; rim: string }) {
  const rows = [0.62, 0.84, 0.96, 1, 1, 0.96, 0.84, 0.62]
  return (
    <g>
      {rows.map((r, i) => (
        <rect key={i} x={Math.round(x - (w * r) / 2)} y={y + i} width={Math.round(w * r)} height={1} fill={i > 5 ? rim : fill} />
      ))}
    </g>
  )
}

const when = (days: number) => (days < 0 ? `${-days} ${days === -1 ? 'day' : 'days'} late` : days === 0 ? 'due today' : days === 1 ? 'due tomorrow' : `in ${days} days`)

/** Sky, hills, grass and the two grounds. Shared with the card battles. */
export function FieldArt({ sky }: { sky: Sky }) {
  const c = SKY[sky]
  return (
    <svg viewBox="0 0 180 120" preserveAspectRatio="xMidYMid meet" shapeRendering="crispEdges" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
      {c.bands.map((fill, i) => (
        <rect key={i} x={-700} y={i ? i * 16 : -80} width={1600} height={i ? 17 : 97} fill={fill} />
      ))}
      {Array.from({ length: 110 }, (_, i) => {
        const h = [4, 6, 8, 9, 8, 5, 3, 5][i % 8]
        return <rect key={i} x={-570 + i * 12} y={48 - h} width={12} height={h + 1} fill={c.hill} />
      })}
      <rect x={-700} y={48} width={1600} height={160} fill={c.grass} />
      {Array.from({ length: 220 }, (_, i) => (
        <rect key={i} x={((i * 53) % 1300) - 560} y={52 + ((i * 29) % 66)} width={i % 3 ? 3 : 5} height={1} fill={c.blade} />
      ))}
      <Pad x={138} y={54} w={62} fill={c.pad} rim={c.rim} />
      <Pad x={44} y={101} w={78} fill={c.pad} rim={c.rim} />
    </svg>
  )
}

export function HomeField({ scene }: { scene: HomeScene }) {
  const { state } = usePetGame()
  const c = SKY[scene.sky]
  const { hp, foe } = scene
  return (
    <div className="relative h-60 overflow-hidden border-2 border-(--ink)" style={{ backgroundColor: c.grass }}>
      <FieldArt sky={scene.sky} />
      {/* The actors keep phone proportions, centred, however wide the field gets. */}
      <div className="absolute inset-y-0 left-1/2 w-full max-w-[26rem] -translate-x-1/2">
      {/* Across the field: the next bill. Calm on purpose, it only says what and when. */}
      {foe && (
        <>
          <EnvelopeSprite state={foe.days < 0 ? 'late' : foe.days <= 3 ? 'soon' : 'later'} className="absolute right-[13%] top-[27%] h-12 w-auto" />
          <div className="game-window absolute left-3 top-3 max-w-[48%] px-2.5 py-1.5">
            <p className="truncate font-heading text-base leading-tight text-foreground">{foe.name}</p>
            <p className="text-xs tabular-nums text-muted-foreground">
              {foe.amount} · {when(foe.days)}
            </p>
          </div>
        </>
      )}

      <HomePet scene={scene} className="absolute bottom-3 left-[calc(24%-3.75rem)] h-30 w-30" />

      {state && (
        <div className="game-window absolute bottom-3.5 right-3 w-[50%] max-w-60 px-2.5 py-1.5">
          <p className="flex items-baseline justify-between gap-2 font-heading text-base leading-tight text-foreground">
            <span className="truncate">{state.name || 'Fico'}</span>
            <span className="shrink-0">Lv{state.level}</span>
          </p>
          {hp && (
            <>
              <HpBar pct={hp.pct} className="mt-1" />
              <p className="mt-0.5 text-right text-xs font-semibold tabular-nums text-foreground">
                {hp.left}/{hp.max}
              </p>
              <p className="sr-only">safe to spend today</p>
            </>
          )}
          <HpBar kind="exp" pct={state.pct} className="mt-1" />
        </div>
      )}
      </div>
    </div>
  )
}
