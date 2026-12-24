// The pet's stat sheet: how strong it is right now and where each point comes from. It reads the same
// numbers the fights use (utils/battle.ts startBattle, components/pet/battle-view.tsx), so what the Stats
// page shows is what the next solo fight gets. Money never shows up here: strength comes from the level,
// logging today, talents, the sub pet and the mount.

import { FED_BONUS, HIT_PER_LEVEL, petMaxHp } from './battle'
import { rideHelp, rideOf, rideSpeedPct } from './mounts'
import type { PetState } from './pet'
import { SUB_RARITY, buddyHp, buddyOf } from './sub-pets'

export interface StatPart {
  label: string
  /** What it adds now. */
  value: number
  /** Why it adds nothing now, or a short note. */
  note?: string
}

export interface PetStats {
  hp: number
  hpParts: StatPart[]
  /** Added to every hit. */
  hit: number
  /** Taken off the foe's first hit. */
  block: number
  blockParts: StatPart[]
  /** HP in friend battles, which count only the level and logging today. */
  friendHp: number
  /** Percent faster steps on the Map (0 on foot). */
  speedPct: number
}

const BASE_HP = petMaxHp(0, false)
const PER_LEVEL = petMaxHp(1, false) - BASE_HP

export function petStats(state: Pick<PetState, 'level' | 'drawn' | 'perks'>, loggedToday: boolean): PetStats {
  const buddy = buddyOf(state.drawn)
  const ride = rideOf(state.drawn)
  const mount = rideHelp(ride)
  const notLogged = loggedToday ? undefined : 'Off until you log today'
  const hpParts: StatPart[] = [
    { label: 'Base', value: BASE_HP },
    { label: `Level ${state.level}`, value: PER_LEVEL * state.level, note: `${PER_LEVEL} a level` },
    { label: 'Logged today', value: loggedToday ? FED_BONUS : 0, note: loggedToday ? undefined : `Log something today for +${FED_BONUS}` },
    { label: 'Talents', value: loggedToday ? state.perks.fedHp : 0, note: !state.perks.fedHp ? 'None learned' : notLogged },
    { label: buddy ? `Sub pet · ${buddy.pet.name}` : 'Sub pet', value: loggedToday ? buddyHp(buddy) : 0, note: !buddy ? 'None following' : notLogged },
    { label: ride ? `Mount · ${ride.mount.name}` : 'Mount', value: loggedToday ? mount.hp : 0, note: !ride ? 'Not riding' : notLogged },
  ]
  const blockParts: StatPart[] = [
    { label: 'Talents', value: state.perks.guard, note: state.perks.guard ? undefined : 'None learned' },
    { label: ride ? `Mount · ${ride.mount.name}` : 'Mount', value: loggedToday ? mount.block : 0, note: !ride ? 'Not riding' : !mount.block ? `${SUB_RARITY[ride.mount.rarity].name} mounts don't block` : notLogged },
  ]
  return {
    hp: hpParts.reduce((s, p) => s + p.value, 0),
    hpParts,
    hit: Math.round(state.level * HIT_PER_LEVEL * 10) / 10,
    block: blockParts.reduce((s, p) => s + p.value, 0),
    blockParts,
    friendHp: petMaxHp(state.level, loggedToday),
    speedPct: ride ? rideSpeedPct(ride.mount.rarity) : 0,
  }
}

