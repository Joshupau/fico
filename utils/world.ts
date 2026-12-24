// The world the pet walks through: four big lands, one after the other (utils/world-map.ts builds them
// around the small maps they started as, which stay in their top left corners). Pure rules (tiles, walking,
// what stands where and what it says), checked by scripts/test-world.mts. The first land is a town
// where every building is one of the user's own money pages, and looks the way that page is doing.
// Nothing here costs anything or blocks a page: a closed land only means "come back at this level".

import { MONSTERS, monsterById, monsterState } from './battle'
import { BOSSES, bossById, bossState } from './bosses'
import { LANDS, landAt, type Growth, type Land } from './page-scenes'
import { CLOTHES, TROPHIES, type TrophyId } from './pet'
import { SEASON_DOOR, SEASON_TILES, seasonEnds, seasonFor, type MapLand } from './seasons'
import { AREAS, LAND_H, LAND_W, areaAt, bigLands } from './world-map'
import type { InvestmentType } from '@/types/investment'

export type Dir = 'up' | 'down' | 'left' | 'right'
export const STEP: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

/** The widest and tallest land, in tiles. The season land is smaller: see `sizeOf`. */
export const MAP_W = LAND_W
export const MAP_H = LAND_H

/* T tree, ^ rock, ~ water: solid. . grass, : path, = planks, * flowers, w tall grass: walkable.
 * < and > are the ways to the land before and after. These are the first maps, now the top left area of
 * each big land; their way east leads on into the rest of it. */
export const FIRST_TILES: Record<Land, string[]> = {
  meadow: [
    'TTTTTTTTTTTTTTTTTT',
    'T................T',
    'T................T',
    'T................T',
    'T::::::::::::::::>',
    'T....:.....:.....T',
    'T....:.....:.....T',
    'T....:.....:.....T',
    'T*...:...*.:.....T',
    'T:::::::::::::...T',
    'T......:...wwwwwwT',
    'T......:...wwwwwwT',
    'T*.....:.*.wwwwwwT',
    'TTTTTTTTTTTTTTTTTT',
  ],
  grove: [
    'TTTTTTTTTTTTTTTTTT',
    'TT....TT..www..TTT',
    'T..*...T..www...TT',
    'T......:..www....T',
    '<:::::::..www.*..T',
    'T......:...T.....T',
    'TT.*...:::::::...T',
    'T......T.....:...T',
    'T.www..T..*..:..TT',
    'T.www..T.....::::>',
    'T.www......T.....T',
    'TT.......*...wwwwT',
    'TTT..T.......wwwwT',
    'TTTTTTTTTTTTTTTTTT',
  ],
  lake: [
    'TTTTTTTTTTTTTTTTTT',
    'T...~~~~~~~~~....T',
    'T..~~~~~~~~~~~...T',
    'T..~~~~~~~~~~~...T',
    '<::=====~~~~~~.*.T',
    'T..~~~~=~~~~~~...T',
    'T.*~~~~=~~~~~~...T',
    'T..~~~~=======:::>',
    'T..~~~~~~=~~~~...T',
    'T...~~~~~=~~~....T',
    'T.....~~~=~~..wwwT',
    'T.www....:....wwwT',
    'T.www...*:....wwwT',
    'TTTTTTTTTTTTTTTTTT',
  ],
  summit: [
    '^^^^^^^^^^^^^^^^^^',
    '^^^^^^......^^^^^^',
    '^^^^....::....^^^^',
    '^^......::......^^',
    '^.......::.......^',
    '^..^^...::...^^..^',
    '^.^^....::....^^.^',
    '<:::::::::.......^',
    '^.......::...www.^',
    '^..www..::...www.^',
    '^..www..::..^^...^',
    '^^.www......^^..^^',
    '^^^^..........^^^^',
    '^^^^^^^^^^^^^^^^^^',
  ],
}
export const TILES: Record<MapLand, string[]> = {
  // This month's land, through the Season Gate in Nest Meadow (utils/seasons.ts).
  season: SEASON_TILES,
  ...bigLands(FIRST_TILES),
}
export const sizeOf = (land: MapLand) => ({ w: TILES[land][0].length, h: TILES[land].length })
const SOLID = new Set(['T', '^', '~'])

export type PlaceId = 'bank' | 'shop' | 'post' | 'garden' | 'nest' | 'bridge' | 'barn' | 'camp' | 'den' | 'stable' | 'lair' | 'tower'
export interface Thing {
  id: string
  land: MapLand
  kind: 'place' | 'monster' | 'boss' | 'trophy' | 'sign' | 'daily' | 'gate'
  x: number
  y: number
  w: number
  h: number
}
const place = (id: PlaceId, x: number, y: number, w: number, h: number): Thing => ({ id, land: 'meadow', kind: 'place', x, y, w, h })
const one = (kind: Thing['kind'], land: MapLand, id: string, x: number, y: number): Thing => ({ id, land, kind, x, y, w: 1, h: 1 })

const THINGS_BEFORE: Thing[] = [
  place('bank', 2, 1, 3, 3),
  place('shop', 7, 1, 3, 3),
  place('post', 12, 1, 3, 3),
  place('garden', 1, 6, 3, 2),
  place('nest', 7, 6, 2, 2),
  place('bridge', 13, 6, 3, 2),
  place('barn', 3, 10, 3, 3),
  place('camp', 8, 10, 2, 2),
  place('den', 10, 1, 2, 2),
  place('stable', 19, 2, 2, 2), // just east of town, on the spot the big meadow keeps clear for it
  place('lair', 15, 1, 2, 2),
  place('tower', 1, 10, 2, 3),
  one('sign', 'meadow', 'town', 15, 5),
  one('monster', 'meadow', 'imp', 12, 11),
  one('monster', 'meadow', 'flea', 15, 12),
  one('sign', 'grove', 'grove', 3, 5),
  one('monster', 'grove', 'crab', 11, 2),
  one('monster', 'grove', 'snail', 3, 9),
  one('monster', 'grove', 'moth', 15, 11),
  one('trophy', 'grove', 'coin', 9, 7),
  one('trophy', 'grove', 'wallet', 11, 7),
  one('trophy', 'grove', 'piggy', 15, 7),
  one('sign', 'lake', 'lake', 2, 5),
  one('monster', 'lake', 'toad', 3, 11),
  one('monster', 'lake', 'fog', 15, 11),
  one('trophy', 'lake', 'shield', 15, 2),
  one('trophy', 'lake', 'card', 15, 5),
  one('trophy', 'lake', 'growth', 15, 9),
  one('sign', 'summit', 'summit', 4, 6),
  one('monster', 'summit', 'dragon', 9, 1),
  one('trophy', 'summit', 'chest', 6, 3),
  one('trophy', 'summit', 'peacock', 11, 3),
  one('boss', 'meadow', 'golem', 15, 9),
  one('boss', 'grove', 'ogre', 16, 3),
  one('boss', 'lake', 'leech', 1, 8),
  one('boss', 'summit', 'colossus', 15, 4),
  // Monster of the day (utils/daily-foe.ts): a new one stands here every day.
  one('daily', 'meadow', 'daily', 12, 8),
  one('gate', 'meadow', 'season', 16, 8),
  one('sign', 'season', 'season', 2, 6),
  one('boss', 'season', seasonFor().boss.id, 15, 6),
]
// Out in the big lands: two more monsters in each land, and a sign in every new area. Each one stands
// beside a road and leaves all the ground around it reachable (scripts/test-world.mts checks both).
export const THINGS: Thing[] = [
  ...THINGS_BEFORE,
  one('monster', 'meadow', 'latte', 51, 21),
  one('monster', 'meadow', 'pigeon', 51, 35),
  one('monster', 'grove', 'owl', 36, 20),
  one('monster', 'grove', 'beetle', 47, 33),
  one('monster', 'lake', 'eel', 36, 23),
  one('monster', 'lake', 'crane', 22, 34),
  one('monster', 'summit', 'goat', 49, 22),
  one('monster', 'summit', 'wyvern', 50, 34),
  one('sign', 'meadow', 'meadow-fields', 25, 3),
  one('sign', 'meadow', 'meadow-hill', 52, 6),
  one('sign', 'meadow', 'meadow-brook', 6, 16),
  one('sign', 'meadow', 'meadow-green', 22, 21),
  one('sign', 'meadow', 'meadow-bramble', 45, 19),
  one('sign', 'meadow', 'meadow-orchard', 6, 29),
  one('sign', 'meadow', 'meadow-pond', 33, 37),
  one('sign', 'meadow', 'meadow-pasture', 44, 37),
  one('sign', 'grove', 'grove-canopy', 25, 5),
  one('sign', 'grove', 'grove-glade', 52, 5),
  one('sign', 'grove', 'grove-log', 4, 17),
  one('sign', 'grove', 'grove-hollow', 36, 17),
  one('sign', 'grove', 'grove-thicket', 43, 17),
  one('sign', 'grove', 'grove-spring', 4, 30),
  one('sign', 'grove', 'grove-ruins', 22, 31),
  one('sign', 'grove', 'grove-deep', 43, 31),
  one('sign', 'lake', 'lake-reeds', 21, 3),
  one('sign', 'lake', 'lake-point', 51, 3),
  one('sign', 'lake', 'lake-lilies', 8, 15),
  one('sign', 'lake', 'lake-dock', 22, 17),
  one('sign', 'lake', 'lake-cove', 41, 14),
  one('sign', 'lake', 'lake-isles', 12, 34),
  one('sign', 'lake', 'lake-falls', 22, 31),
  one('sign', 'lake', 'lake-mist', 41, 34),
  one('sign', 'summit', 'summit-steps', 33, 4),
  one('sign', 'summit', 'summit-ledge', 42, 4),
  one('sign', 'summit', 'summit-springs', 8, 14),
  one('sign', 'summit', 'summit-pass', 21, 19),
  one('sign', 'summit', 'summit-cliffs', 43, 19),
  one('sign', 'summit', 'summit-cave', 12, 30),
  one('sign', 'summit', 'summit-field', 21, 30),
  one('sign', 'summit', 'summit-crown', 43, 31),
]
export { AREAS, areaAt }

export interface Spot {
  land: MapLand
  x: number
  y: number
  dir: Dir
}
export const START: Spot = { land: 'meadow', x: 5, y: 5, dir: 'down' }
/** Just through the Season Gate, and just in front of it on the way back. */
export const SEASON_START: Spot = { land: 'season', ...SEASON_DOOR, dir: 'right' }
const GATE_FRONT: Spot = { land: 'meadow', x: 16, y: 9, dir: 'up' }

export const tileAt = (land: MapLand, x: number, y: number) => TILES[land]?.[y]?.[x] ?? 'T'
export const thingAt = (land: MapLand, x: number, y: number) => THINGS.find((t) => t.land === land && x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) ?? null
export const canStand = (land: MapLand, x: number, y: number) => !SOLID.has(tileAt(land, x, y)) && !thingAt(land, x, y)

/** A saved spot, or the start when it no longer makes sense (an old map, a land not open). */
export function validSpot(s: Partial<Spot> | null | undefined, level: number): Spot {
  if (!s || !s.land || !TILES[s.land] || !s.dir || !(s.dir in STEP) || !Number.isInteger(s.x) || !Number.isInteger(s.y)) return START
  if (!isOpen(s.land, level) || !canStand(s.land, s.x!, s.y!) || '<>'.includes(tileAt(s.land, s.x!, s.y!))) return START
  return s as Spot
}

export const landInfo = (land: MapLand): { id: MapLand; name: string; from: number; to: number } =>
  land === 'season' ? { id: 'season', name: seasonFor().name, from: 1, to: 12 } : LANDS.find((l) => l.id === land)!
export const isOpen = (land: MapLand, level: number) => level >= landInfo(land).from

const findExit = (land: MapLand, mark: '<' | '>') => {
  const y = TILES[land].findIndex((r) => r.includes(mark))
  return y < 0 ? null : { x: TILES[land][y].indexOf(mark), y }
}

export type Move = { type: 'walk' | 'travel'; to: Spot } | { type: 'bump'; to: Spot } | { type: 'closed'; to: Spot; land: MapLand }

/** One step. Turning toward something solid still turns the pet, so it can look at it. */
export function step(at: Spot, dir: Dir, level: number): Move {
  const [dx, dy] = STEP[dir]
  const x = at.x + dx
  const y = at.y + dy
  const stay = { ...at, dir }
  if (!canStand(at.land, x, y)) return { type: 'bump', to: stay }
  const t = tileAt(at.land, x, y)
  if (t !== '<' && t !== '>') return { type: 'walk', to: { land: at.land, x, y, dir } }
  if (at.land === 'season') return { type: 'travel', to: GATE_FRONT }
  const next = LANDS[LANDS.findIndex((l) => l.id === at.land) + (t === '>' ? 1 : -1)].id
  if (!isOpen(next, level)) return { type: 'closed', to: stay, land: next }
  const door = findExit(next, t === '>' ? '<' : '>')!
  return { type: 'travel', to: { land: next, x: door.x + (t === '>' ? 1 : -1), y: door.y, dir } }
}

/** What the pet is looking at. */
export const facing = (at: Spot): Thing | null => thingAt(at.land, at.x + STEP[at.dir][0], at.y + STEP[at.dir][1])

/**
 * The steps to walk to a tile, or up to a thing and turned toward it. Null when there is no way.
 * Every step is one move, so a last step into something solid only turns the pet.
 */
export function pathTo(at: Spot, x: number, y: number): Dir[] | null {
  const goal = thingAt(at.land, x, y)
  if (!goal && !canStand(at.land, x, y)) return null
  const key = (a: number, b: number) => b * 256 + a
  const from = new Map<number, { prev: number; dir: Dir } | null>([[key(at.x, at.y), null]])
  const queue: [number, number][] = [[at.x, at.y]]
  while (queue.length) {
    const [cx, cy] = queue.shift()!
    const dirs = Object.keys(STEP) as Dir[]
    const last = goal ? dirs.find((d) => thingAt(at.land, cx + STEP[d][0], cy + STEP[d][1]) === goal) : undefined
    if (goal ? last : cx === x && cy === y) {
      const out: Dir[] = last ? [last] : []
      for (let k = key(cx, cy), p = from.get(k); p; k = p.prev, p = from.get(k)) out.unshift(p.dir)
      return out
    }
    for (const d of dirs) {
      const nx = cx + STEP[d][0]
      const ny = cy + STEP[d][1]
      if (from.has(key(nx, ny)) || !canStand(at.land, nx, ny)) continue
      // An exit is only stepped on when it is where the walk ends.
      if ('<>'.includes(tileAt(at.land, nx, ny)) && !(nx === x && ny === y)) continue
      from.set(key(nx, ny), { prev: key(cx, cy), dir: d })
      queue.push([nx, ny])
    }
  }
  return null
}

// --- what things say ---------------------------------------------------------------------------------

/** What the money pages look like right now. A null means not known yet, or nothing there. */
export interface WorldFacts {
  wallets: number | null
  wishes: number | null
  /** Wishes whose price fits in what is safe to spend, each on its own. */
  fits: number | null
  billsDue: number | null
  plants: { type: InvestmentType; growth: Growth }[] | null
  /** Average share saved over the open goals. */
  goalPct: number | null
  goals: number | null
  /** Share paid over the open debts. */
  debtPct: number | null
  debts: number | null
  budgets: number | null
}

const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
export const PLACES: Record<PlaceId, { name: string; page: string; href: string; line: (f: WorldFacts) => string }> = {
  bank: { name: 'Bank', page: 'Wallets', href: '/wallets', line: (f) => (f.wallets === null ? 'Your wallets are kept here.' : f.wallets ? `${n(f.wallets, 'wallet')} kept safe here.` : 'No wallet yet. Open your first one here.') },
  shop: {
    name: 'Shop',
    page: 'Wishlist',
    href: '/wishlist',
    line: (f) => (f.wishes === null ? 'Things you want stand on the shelves.' : !f.wishes ? 'The shelves are empty. Add something you want.' : `${f.wishes} ${f.wishes === 1 ? 'wish' : 'wishes'} on the shelves${f.fits ? `, ${f.fits} you can get now` : ''}.`),
  },
  post: { name: 'Post office', page: 'Bills', href: '/bills', line: (f) => (f.billsDue === null ? 'Bills arrive here.' : f.billsDue ? `${n(f.billsDue, 'bill')} to pay before payday.` : 'No bill to pay before payday.') },
  garden: { name: 'Garden', page: 'Investments', href: '/investments', line: (f) => (f.plants === null ? 'Your investments grow here.' : f.plants.length ? `${n(f.plants.length, 'plant')} growing.` : 'Nothing planted yet.') },
  nest: { name: 'Nest', page: 'Goals', href: '/goals', line: (f) => (f.goals === null ? 'Your savings goals are built here.' : f.goals ? `${n(f.goals, 'goal')}, ${Math.floor(f.goalPct ?? 0)}% built.` : 'No goal yet. Start a nest.') },
  bridge: { name: 'Bridge', page: 'Debts & loans', href: '/debts', line: (f) => (f.debts === null ? 'Each payment lays a plank.' : f.debts ? `${Math.floor(f.debtPct ?? 0)}% built. Each payment lays a plank.` : 'Nothing owed. The way is clear.') },
  tower: { name: 'Endless tower', page: 'The tower', href: '/pet/tower', line: () => 'Floor after floor, each one harder. How high can you climb?' },
  camp: { name: 'Camp', page: 'Raids & loot', href: '/pet/raids', line: () => 'Fight a boss with friends, and look through your loot bag.' },
  den: { name: 'Den', page: 'Sub pets', href: '/pet/den', line: () => 'Sub pets you found rest here. Pick one to follow you.' },
  stable: { name: 'Stable', page: 'Mounts', href: '/pet/stable', line: () => 'Mounts you found rest here. Saddle one up to ride faster.' },
  lair: { name: 'Lair', page: 'World boss', href: '/pet/world-boss', line: () => 'One huge boss for every Fico player this week. Each day you log is one attack.' },
  barn: { name: 'Barn', page: 'Budgets', href: '/budgets', line: (f) => (f.budgets === null ? 'Budgets are stored here.' : f.budgets ? `${n(f.budgets, 'budget')} stored here.` : 'No budget yet. Fill the first sack.') },
}

/** What a beaten monster says: it is a friend now, and learned the better habit. */
export const FRIEND_LINES: Record<string, string> = {
  imp: 'I waited three days. I don\u2019t even want it anymore!',
  flea: 'One transfer, not five. Fewer bites that way.',
  crab: 'I emptied my cart. My claws feel so light.',
  snail: 'I read my subscriptions list every month now.',
  moth: 'I shop in the morning. Everything looks different.',
  toad: 'Not everyone has one. I asked.',
  fog: 'I write it down the same day. The fog is gone.',
  dragon: 'I set a treat budget. It is a small hoard, but mine.',
  latte: 'I make my own coffee on weekdays now. Weekends are my treat.',
  pigeon: 'I left the mailing list. My inbox is so quiet.',
  owl: 'The small one was enough. It always was.',
  beetle: 'I closed every little tab. Now I know what I owe.',
  eel: 'I wait one night before I swipe. Most things can wait.',
  crane: 'Cashback is nice. Not buying is nicer.',
  goat: 'I climb my own hill now. The view is better.',
  wyvern: 'Bills first, savings next, then a little fun. Payday lasts all month.',
}
const SIGNS: Record<string, string> = {
  town: 'Nest Meadow. Every house here is one of your money pages.',
  grove: 'Mango Grove. Statues light up when you win their trophy.',
  lake: 'Lantern Lake. Stay on the planks!',
  summit: 'Fan Summit. The Splurge Dragon sleeps at the top.',
}

export interface Talk {
  title: string
  line: string
  action?: { label: string; href?: string; fight?: string; boss?: string; travel?: 'season' }
}
/** `bosses` is the list of bosses beaten. */
export function talk(t: Thing, facts: WorldFacts, beaten: string[], earned: Set<string>, bosses: string[] = []): Talk {
  if (t.kind === 'boss') {
    const b = bossById(t.id)!
    const s = bossState(b, beaten, new Set(bosses.map((id) => `boss:${id}`)))
    if (s === 'asleep') return { title: '???', line: `Something huge is asleep here. Beat ${monsterById(b.after)!.name} to wake it.` }
    if (s === 'beaten') return { title: b.name, line: `${b.friendLine} Fight it again for loot${b.land === 'season' ? '' : ', or bring others along'}.`, action: { label: 'Fight for loot', boss: b.id } }
    return { title: b.name, line: `${b.about} The boss of ${landInfo(b.land).name} is awake!`, action: { label: 'Fight the boss', boss: b.id } }
  }
  if (t.kind === 'gate') {
    const s = seasonFor()
    const prize = CLOTHES.find((c) => c.id === s.outfit)!
    const until = seasonEnds().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    const won = bosses.includes(s.boss.id)
    return {
      title: 'Season Gate',
      line: `${s.name} is open until ${until}. ${won ? `You won the ${prize.name}. Come back next month for a new land.` : `Beat the ${s.boss.name} there to win the ${prize.name}. It is only out this month.`}`,
      action: { label: `Go to ${s.name}`, travel: 'season' },
    }
  }
  if (t.kind === 'place') {
    const p = PLACES[t.id as PlaceId]
    return { title: p.name, line: p.line(facts), action: { label: `Open ${p.page}`, href: p.href } }
  }
  if (t.kind === 'monster') {
    const m = monsterById(t.id)!
    const s = monsterState(m.id, beaten)
    if (s === 'beaten') return { title: m.name, line: FRIEND_LINES[m.id], action: { label: 'Battle again', fight: m.id } }
    if (s === 'next') return { title: m.name, line: `${m.about} It wants to battle!`, action: { label: 'Battle', fight: m.id } }
    const first = MONSTERS.find((x) => monsterState(x.id, beaten) === 'next')!
    return { title: '???', line: `Something hides here. Beat ${first.name} in ${landInfo(landOf(first.id)).name} first.` }
  }
  if (t.kind === 'trophy') {
    const x = TROPHIES.find((y) => y.id === (t.id as TrophyId))!
    return earned.has(x.id) ? { title: x.name, line: x.message } : { title: 'Dark statue', line: `${x.how} to light it up.` }
  }
  if (t.kind === 'daily') return { title: 'Monster of the day', line: 'A new monster stands here every day.' }
  return { title: 'Sign', line: t.id === 'season' ? seasonFor().sign : SIGNS[t.id] ?? AREAS.find((a) => `${a.land}-${a.id}` === t.id)!.sign }
}
export const landOf = (monster: string): Land => (THINGS.find((t) => t.kind === 'monster' && t.id === monster)?.land as Land | undefined) ?? landAt(1).id

// --- wild fights ----------------------------------------------------------------------------------------

/** Chance of a wild fight on each step through tall grass. */
export const WILD_CHANCE = 0.08
/** A monster already beaten in this land that jumps out of the tall grass, or null. `r` is 0 to 1. */
export function wildFoe(land: MapLand, beaten: string[], r: number): string | null {
  if (r >= WILD_CHANCE) return null
  // The season land has no monsters of its own: any monster already beaten can turn up there.
  const here = land === 'season' ? MONSTERS.filter((m) => beaten.includes(m.id)).map((m) => m.id) : THINGS.filter((t) => t.land === land && t.kind === 'monster' && beaten.includes(t.id)).map((t) => t.id)
  return here.length ? here[Math.floor((r / WILD_CHANCE) * here.length) % here.length] : null
}
export const bossThings = () => THINGS.filter((t) => t.kind === 'boss' && BOSSES.some((b) => b.id === t.id))

// --- finding things -------------------------------------------------------------------------------------

/** Where a monster or boss stands on the Map (season boss included), or null. */
export const whereIs = (id: string): Thing | null => THINGS.find((t) => (t.kind === 'monster' || t.kind === 'boss') && t.id === id) ?? null

/** A free tile right next to a thing, with the pet turned toward it: for "Show on map". Below first. */
export function spotBeside(t: Thing): Spot | null {
  const tries: [number, number, Dir][] = []
  for (let x = t.x; x < t.x + t.w; x++) tries.push([x, t.y + t.h, 'up'])
  for (let y = t.y; y < t.y + t.h; y++) tries.push([t.x - 1, y, 'right'], [t.x + t.w, y, 'left'])
  for (let x = t.x; x < t.x + t.w; x++) tries.push([x, t.y - 1, 'down'])
  const ok = tries.find(([x, y]) => canStand(t.land, x, y) && !'<>'.includes(tileAt(t.land, x, y)))
  return ok ? { land: t.land, x: ok[0], y: ok[1], dir: ok[2] } : null
}
