// Monthly seasons: each month opens one extra land on the Map, through the Season Gate in Nest Meadow.
// Every season has its own boss and an outfit that only that boss gives. The land, boss and outfit come
// back the same month next year, so a missed outfit can still be won then.
//
// Same rules as the other bosses (utils/bosses.ts): a season boss is a money habit, never the user's own
// spending, strength comes from level and cards only, and nothing reads an amount. The first win pays
// boss XP (`boss:<id>` in pets.earned) and the outfit; after that it can be fought again for loot.
// Pure rules, checked by scripts/test-seasons.mts.

import type { Boss } from './bosses'
import type { Land } from './page-scenes'

/** Every land on the Map: the four lands in a row, and this month's season land. */
export type MapLand = Land | 'season'

export interface Season {
  /** 0 is January. */
  month: number
  /** Land name. */
  name: string
  /** What the sign at the way in says. */
  sign: string
  boss: Boss
  /** Clothing id (utils/pet.ts CLOTHES) that the boss gives. */
  outfit: string
  /** Ground colors, and what stands on the `o` tiles. */
  ground: { base: string; blade: string; path: string; edge: string; tall: string; tallDark: string; leaf: [string, string, string]; pine?: boolean; snow?: boolean }
  deco: 'snowman' | 'firework' | 'heart' | 'blossom' | 'palm' | 'lantern' | 'puddle' | 'pinwheel' | 'arcade' | 'parol' | 'pumpkin' | 'stall'
}

/** Season bosses: about Splurge Dragon and Pay-Later Colossus in strength, for players near the top. */
const LEVEL = 10
const boss = (b: Omit<Boss, 'land' | 'after' | 'raidHp' | 'level' | 'hp' | 'hit' | 'rage'> & Partial<Pick<Boss, 'hp' | 'hit' | 'rage'>>): Boss => ({
  hp: 210,
  hit: [11, 15],
  rage: 5,
  ...b,
  level: LEVEL,
  land: 'season',
  // Awake for anyone who has started: losing costs nothing, and the level hint says when it is fair.
  after: 'imp',
  raidHp: 0,
})

export const SEASONS: Season[] = [
  {
    month: 0,
    name: 'Firework Harbor',
    sign: 'Firework Harbor. New year, new plans. The Resolution Wraith waits on the pier.',
    boss: boss({ id: 'wraith', name: 'Resolution Wraith', about: 'Big plans on the 1st, gone by the 15th.', weak: 'calm', tough: 'plan', moves: ['promises to start on Monday', 'buys a gym pass it won\u2019t use'], friendLine: 'Small steps every day. I still log on the 15th.' }),
    outfit: 'sparkles',
    ground: { base: '#6FA8C9', blade: '#5A93B5', path: '#E9DDC0', edge: '#B9A57C', tall: '#3F7FA3', tallDark: '#285E80', leaf: ['#1E4A66', '#2F6E92', '#F0A630'] },
    deco: 'firework',
  },
  {
    month: 1,
    name: 'Heart Hollow',
    sign: 'Heart Hollow. Love isn\u2019t a price tag. Tell that to the Cupid.',
    boss: boss({ id: 'cupid', name: 'Overspend Cupid', about: 'Thinks love is measured in price tags.', weak: 'calm', tough: 'save', moves: ['fires a gift-card arrow', 'books the fanciest table'], friendLine: 'A letter I wrote meant more than the roses.' }),
    outfit: 'locket',
    ground: { base: '#F2B8C6', blade: '#E59FB0', path: '#FFF1E6', edge: '#E2B9A4', tall: '#D97A98', tallDark: '#B3557A', leaf: ['#8E2A55', '#D94F86', '#FFD3E0'] },
    deco: 'heart',
  },
  {
    month: 2,
    name: 'Blossom Garden',
    sign: 'Blossom Garden. Every spring sale makes the Haul Bloom grow.',
    boss: boss({ id: 'bloom', name: 'Haul Bloom', about: 'Every sale makes it grow another flower.', weak: 'save', tough: 'plan', moves: ['sprouts a "new arrivals" bud', 'scatters free-shipping pollen'], friendLine: 'I keep what I use. The rest I let go.' }),
    outfit: 'blossompin',
    ground: { base: '#A6DCA0', blade: '#8CC787', path: '#F6E7C8', edge: '#D7BE8E', tall: '#5BAF6A', tallDark: '#3A8A4D', leaf: ['#7A3B5E', '#E58FB8', '#FFD9EA'] },
    deco: 'blossom',
  },
  {
    month: 3,
    name: 'Sunny Isle',
    sign: 'Sunny Isle. Summer! Watch your snacks around the Getaway Gull.',
    boss: boss({ id: 'gull', name: 'Getaway Gull', about: 'Books a trip every long weekend.', weak: 'plan', tough: 'save', moves: ['swoops on a seat sale', 'steals your snacks fund'], friendLine: 'I saved up first. The beach felt even better.' }),
    outfit: 'strawhat',
    ground: { base: '#F4DE9C', blade: '#E5CB82', path: '#FFF6DA', edge: '#D9BE7A', tall: '#7CC27A', tallDark: '#4E9A55', leaf: ['#1F7A43', '#3DB56B', '#A2E8B0'] },
    deco: 'palm',
  },
  {
    month: 4,
    name: 'Fiesta Street',
    sign: 'Fiesta Street. Food, music, flags. And a Pi\u00f1ata full of your pay.',
    boss: boss({ id: 'pinata', name: 'Fiesta Pi\u00f1ata', about: 'Bursts open and spills your pay on treats.', weak: 'calm', tough: 'plan', moves: ['swings and drops candy bills', 'orders one more round of food'], friendLine: 'I bring a dish now, not my whole wallet.' }),
    outfit: 'banderitas',
    ground: { base: '#9FD98F', blade: '#85C477', path: '#F3D9A6', edge: '#CFA868', tall: '#4FA765', tallDark: '#2F7F49', leaf: ['#1F7A43', '#3DB56B', '#FFD064'] },
    deco: 'lantern',
  },
  {
    month: 5,
    name: 'Puddle Marsh',
    sign: 'Puddle Marsh. Rainy season. The Delivery Kraken loves a drizzle.',
    boss: boss({ id: 'kraken', name: 'Delivery Kraken', about: 'Orders food every time it drizzles.', weak: 'save', tough: 'calm', moves: ['taps "order again"', 'adds a rainy-day fee'], friendLine: 'I cook on rainy days. It smells better anyway.' }),
    outfit: 'froghood',
    ground: { base: '#7FB59A', blade: '#689F84', path: '#C9C1A6', edge: '#9C9276', tall: '#3E8A6B', tallDark: '#266750', leaf: ['#14503C', '#2A7A5B', '#7FD8C4'] },
    deco: 'puddle',
  },
  {
    month: 6,
    name: 'Windy Hills',
    sign: 'Windy Hills. Kites up! The Gacha Gale spins all day.',
    boss: boss({ id: 'gale', name: 'Gacha Gale', about: 'Spins for prizes it never wins.', weak: 'calm', tough: 'save', moves: ['spins one more time', 'blows a lucky-box wind'], friendLine: 'The prize was never in the box.' }),
    outfit: 'kite',
    ground: { base: '#B8E08E', blade: '#9ECB74', path: '#F1E3BD', edge: '#CDB47C', tall: '#6BB25A', tallDark: '#46893C', leaf: ['#2F6E2A', '#5BAF4A', '#C9F08E'] },
    deco: 'pinwheel',
  },
  {
    month: 7,
    name: 'Neon Arcade',
    sign: 'Neon Arcade. New gadgets every week. The Upgrade Gremlin wants them all.',
    boss: boss({ id: 'gremlin', name: 'Upgrade Gremlin', about: 'Your phone works fine. It wants the new one anyway.', weak: 'plan', tough: 'save', moves: ['shows off a shiny new model', 'calls your phone slow'], friendLine: 'Mine still works. I\u2019ll upgrade when it doesn\u2019t.' }),
    outfit: 'visor',
    ground: { base: '#4B4F86', blade: '#3F4275', path: '#8E86C9', edge: '#6A62A8', tall: '#3A7D8C', tallDark: '#245866', leaf: ['#1D2843', '#7446C4', '#5CF2D6'] },
    deco: 'arcade',
  },
  {
    month: 8,
    name: 'Lantern Lane',
    sign: 'Lantern Lane. The ber months are here! The Early-Bird Elf is already shopping.',
    boss: boss({ id: 'elf', name: 'Early-Bird Elf', about: 'Starts holiday shopping in September.', weak: 'plan', tough: 'save', moves: ['hangs up one more sale sign', 'counts down to Christmas'], friendLine: 'I made a gift list first. December is calm now.' }),
    outfit: 'parol',
    ground: { base: '#8FC7A0', blade: '#77B289', path: '#F1DFB4', edge: '#D3B679', tall: '#4FA765', tallDark: '#2F7F49', leaf: ['#1F5A3A', '#2F8A55', '#FFD064'] },
    deco: 'parol',
  },
  {
    month: 9,
    name: 'Pumpkin Patch',
    sign: 'Pumpkin Patch. Something fills carts here at night\u2026',
    boss: boss({ id: 'ghost', name: 'Cart Ghost', about: 'A cart that fills itself in the dark.', weak: 'calm', tough: 'plan', moves: ['haunts your saved card', 'whispers "free shipping"'], friendLine: 'Nothing checks out now unless I mean it.' }),
    outfit: 'batwings',
    ground: { base: '#7E8F5A', blade: '#6A7A4A', path: '#D9B98A', edge: '#A8875A', tall: '#5A6B38', tallDark: '#3D4A25', leaf: ['#3B2A14', '#C2611F', '#F0A630'] },
    deco: 'pumpkin',
  },
  {
    month: 10,
    name: 'Sale-Day Market',
    sign: 'Sale-Day Market. 11.11 is near. The Double-Date Fox has a voucher for you.',
    boss: boss({ id: 'fox', name: 'Double-Date Fox', about: '11.11, 12.12: to it, every date is a sale.', weak: 'save', tough: 'calm', moves: ['flashes a countdown timer', 'stacks three vouchers'], friendLine: 'A sale only saves money on things I needed.' }),
    outfit: 'leafcrown',
    ground: { base: '#C9B27A', blade: '#B39C66', path: '#F1E3BD', edge: '#CDB47C', tall: '#A77B3C', tallDark: '#7E5726', leaf: ['#7A2E12', '#D2501E', '#F0A630'] },
    deco: 'stall',
  },
  {
    month: 11,
    name: 'Frostlight Village',
    sign: 'Frostlight Village. Merry Christmas! The Gift-Rush Yeti is in town.',
    boss: boss({ id: 'yeti', name: 'Gift-Rush Yeti', about: 'Buys a gift for everyone, even the mailman.', weak: 'plan', tough: 'save', moves: ['wraps one more present', 'stomps through the mall'], friendLine: 'One gift each, from a list. Everyone still smiled.' }),
    outfit: 'antlers',
    ground: { base: '#EAF1F8', blade: '#D3DFEC', path: '#C9D4E3', edge: '#A3B0C4', tall: '#B9CBDD', tallDark: '#8FA6BE', leaf: ['#14503C', '#1F7A43', '#FFFFFF'], pine: true, snow: true },
    deco: 'snowman',
  },
]

/** This month's season, by the phone's own date. */
export const seasonFor = (d: Date = new Date()) => SEASONS[d.getMonth()]
export const seasonBosses = () => SEASONS.map((s) => s.boss)
export const seasonOfBoss = (id: string) => SEASONS.find((s) => s.boss.id === id)
/** A season boss can only be fought in its own month. */
export const inSeason = (id: string, d: Date = new Date()) => seasonFor(d).boss.id === id

/** The last day of this month, for "open until". */
export const seasonEnds = (d: Date = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 0)

/* One map for every season: the way back on the left, the boss at the end of the path on the right.
 * o: something of the season (solid). Boss at (15, 6), sign at (2, 6). */
export const SEASON_TILES = [
  'TTTTTTTTTTTTTTTTTT',
  'T..o.....T....o..T',
  'T......*.....*...T',
  'T.o..:::::::.....T',
  'T....:.....:..o..T',
  'T*...:..o..:.....T',
  'T....:.....::::..T',
  '<:::::..*.....:..T',
  'T....:..wwww..:..T',
  'T.o..:..wwww..:o.T',
  'T....:..wwww..:..T',
  'T..*.::::::::::..T',
  'T.......o.....*..T',
  'TTTTTTTTTTTTTTTTTT',
]
/** Where the pet stands after walking through the gate. */
export const SEASON_DOOR = { x: 1, y: 7 }
