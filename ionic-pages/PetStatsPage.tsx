'use client'

// Pet stats, from the Map's "Your pet" list: how strong the pet is right now, where each point comes from
// (level, logging today, talents, sub pet, mount), how fast it walks, and its records. Strength only ever
// comes from the level and from using the app; money never shows here. The math is in utils/pet-stats.ts,
// which reads the same numbers the fights use.

import { format } from 'date-fns'
import { Plate, StatBox, StatLine, SubTabs, TabPanel, useSubTab, type SubTab } from '@/components/pet/game-ui'
import { LevelBar } from '@/components/pet/pet-parts'
import { PixelPet } from '@/components/pet/pixel-pet'
import { usePetGame } from '@/hooks/use-pet-game'
import { cn } from '@/lib/utils'
import { Gate, Shell } from '@/ionic-pages/PetPage'
import { useTowerState } from '@/queries/user/friends/tower'
import { MONSTERS } from '@/utils/battle'
import { BOSSES } from '@/utils/bosses'
import { LOOT } from '@/utils/loot'
import { MOUNTS, mountsFound } from '@/utils/mounts'
import { ACHIEVEMENTS, LOOK_NAME, TROPHIES, type PetState } from '@/utils/pet'
import { petStats, type StatPart } from '@/utils/pet-stats'
import { SUB_PETS, subPetsFound } from '@/utils/sub-pets'

const today = () => format(new Date(), 'yyyy-MM-dd')
const box = 'game-window p-4'

type Tab = 'power' | 'hp' | 'block' | 'records'
const TABS = ['power', 'hp', 'block', 'records'] as const

export default function PetStatsPage() {
  const game = usePetGame()
  return (
    <Shell eyebrow="Your pet" title="Pet stats">
      <Gate game={game}>{(state) => <Stats state={state} earned={game.pet?.earned ?? {}} loggedToday={game.facts.loggedDays.includes(today())} />}</Gate>
    </Shell>
  )
}

function Stats({ state, earned, loggedToday }: { state: PetState; earned: Record<string, string>; loggedToday: boolean }) {
  const s = petStats(state, loggedToday)
  const name = state.name || 'Fico'
  const tower = useTowerState(state.level)
  const subs = subPetsFound(earned)
  const rides = mountsFound(earned)
  const kinds = (found: { shiny: boolean }[]) => found.filter((f) => !f.shiny).length

  const [tab, setTab] = useSubTab<Tab>(TABS)
  const tabs: SubTab<Tab>[] = [
    { value: 'power', label: 'Power' },
    { value: 'hp', label: 'HP', badge: s.hp },
    { value: 'block', label: 'Block', badge: s.block },
    { value: 'records', label: 'Records' },
  ]

  return (
    <div className="space-y-3">
      <section className={cn(box, 'flex items-center gap-4')} aria-label={`${name}, level ${state.level}`}>
        <PixelPet piece={state.look} wear={state.drawn} ride="fit" spin={false} label={`${name}, a ${LOOK_NAME[state.look].toLowerCase()}`} className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-lg leading-tight text-foreground">{name}</p>
          <p className="text-sm text-muted-foreground">{LOOK_NAME[state.look]}</p>
          <LevelBar state={state} className="mt-2" />
        </div>
      </section>

      <SubTabs label="Stats" tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'power' && (
        <TabPanel value="power" className={box}>
          <Plate title={`Level ${state.level} power`} tight />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatBox label="HP">{s.hp}</StatBox>
            <StatBox label="Hit bonus">+{s.hit}</StatBox>
            <StatBox label="First-hit block">{s.block}</StatBox>
            <StatBox label="Map speed">{s.speedPct ? `+${s.speedPct}%` : 'Walking'}</StatBox>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {loggedToday ? 'Logged today, so every bonus is on for your own fights.' : 'Log something today to turn on the logging, talent, sub pet and mount HP.'}
          </p>
        </TabPanel>
      )}

      {tab === 'hp' && (
        <TabPanel value="hp" className={box}>
          <Plate title="Where the HP comes from" tight />
          <Parts parts={s.hpParts} total={s.hp} totalLabel="HP in your fights" />
          <p className="mt-3 text-sm text-muted-foreground">
            Friend battles count only the level and logging today: {s.friendHp} HP. Each hit adds +{s.hit} from level {state.level}.
          </p>
        </TabPanel>
      )}

      {tab === 'block' && (
        <TabPanel value="block" className={box}>
          <Plate title="First-hit block" tight />
          <Parts parts={s.blockParts} total={s.block} totalLabel="Taken off the first hit" />
        </TabPanel>
      )}

      {tab === 'records' && (
        <TabPanel value="records" className={box}>
          <Plate title="Records" tight />
        <dl className="space-y-1.5">
          <StatLine label="Days logged">{state.days}</StatLine>
          <StatLine label="Streak">
            {state.streak} {state.streak === 1 ? 'day' : 'days'} · best {state.best}
          </StatLine>
          <StatLine label="Monsters beaten">
            {state.beaten.filter((id) => MONSTERS.some((m) => m.id === id)).length} of {MONSTERS.length}
          </StatLine>
          <StatLine label="Land bosses beaten">
            {state.bosses.filter((id) => BOSSES.some((b) => b.id === id)).length} of {BOSSES.length}
          </StatLine>
          <StatLine label="Monster of the day wins">{state.dailyWins}</StatLine>
          <StatLine label="Highest tower floor">{tower.isLoading ? '…' : tower.data ? tower.data.best || '–' : 'Needs a connection'}</StatLine>
          <StatLine label="Sub pets found">
            {kinds(subs)} of {SUB_PETS.length}
            {subs.length > kinds(subs) ? ` · ${subs.length - kinds(subs)} Shiny` : ''}
          </StatLine>
          <StatLine label="Mounts found">
            {kinds(rides)} of {MOUNTS.length}
            {rides.length > kinds(rides) ? ` · ${rides.length - kinds(rides)} Shiny` : ''}
          </StatLine>
          <StatLine label="Loot found">
            {state.loot.length} of {LOOT.length}
          </StatLine>
          <StatLine label="Talent points">
            {state.talent.spent} spent · {state.talent.free} free
          </StatLine>
          <StatLine label="Trophies">
            {state.trophyCount} of {TROPHIES.length}
          </StatLine>
          <StatLine label="Badges">
            {state.achievementCount} of {ACHIEVEMENTS.length}
          </StatLine>
        </dl>
      </TabPanel>
      )}
    </div>
  )
}

function Parts({ parts, total, totalLabel }: { parts: StatPart[]; total: number; totalLabel: string }) {
  return (
    <div className="space-y-1.5">
      {parts.map((p, i) => (
        <div key={p.label} className={cn(!p.value && 'opacity-70')}>
          <dl>
            <StatLine label={p.label}>{p.value && i > 0 ? `+${p.value}` : p.value}</StatLine>
          </dl>
          {p.note && <p className="text-xs text-muted-foreground">{p.note}</p>}
        </div>
      ))}
      <dl>
        <StatLine label={<span className="font-semibold text-foreground">{totalLabel}</span>} className="border-t-2 border-(--ink)/20 pt-1.5">
          <span className="font-semibold">{total}</span>
        </StatLine>
      </dl>
    </div>
  )
}
