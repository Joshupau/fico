// Game sounds, made on the spot with the browser's own synthesizer: no files to download, and every tune
// here is Fico's own. Browsers only allow sound after a tap, so the first tap anywhere wakes it up; a sound
// asked for before that is skipped, never played late.

import { useSoundStore } from '@/store/sound-store'
import { isChristmasTime } from '@/utils/holiday'

type Wave = 'square' | 'triangle' | 'sawtooth' | 'noise'
/** [wave, start Hz, end Hz, start s, length s, loudness 0-1] */
type Note = [Wave, number, number, number, number, number]

/** Note name to Hz: 'A4' is 440, 'C#5' and 'Bb3' work too. */
export function hz(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) return 0
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
  return 440 * 2 ** ((step + 12 * (Number(m[3]) + 1) - 69) / 12)
}
const f = (x: number | string) => (typeof x === 'number' ? x : hz(x))
const t = (wave: Wave, from: number | string, to: number | string, at: number, len: number, vol: number): Note => [wave, f(from), f(to), at, len, vol]
/** Notes one after another, `each` seconds apart; '.' is a rest. */
const run = (wave: Wave, notes: string, each: number, vol: number, len = each, at = 0): Note[] =>
  notes.split(' ').flatMap((n, i) => (n === '.' ? [] : [t(wave, n, n, at + i * each, len, vol)]))

/* The set the user picked on the sound test page (2026-12-23). Comments name each pick there. */
export const SOUNDS = {
  // Menus
  select: [t('square', 660, 990, 0, 0.05, 0.09)], // Chirp
  open: run('square', 'G5 C6 G6', 0.04, 0.09), // Sparkle
  back: [t('triangle', 600, 300, 0, 0.09, 0.25)], // Slide down
  bump: run('square', 'A3 E3', 0.08, 0.1), // Uh-oh
  // Map
  step: [t('triangle', 180, 120, 0, 0.035, 0.18)], // Soft pad
  travel: run('triangle', 'G4 C5 E5', 0.08, 0.22, 0.1), // Little tune
  find: [...run('square', 'G5 B5 D6', 0.06, 0.1), t('square', 'G6', 'G6', 0.18, 0.3, 0.1)], // Ta-da
  // Battles
  card: [t('triangle', 330, 990, 0, 0.12, 0.25)], // Rise
  hit: [t('noise', 800, 100, 0, 0.1, 0.35), t('square', 300, 60, 0, 0.1, 0.16)], // Punch
  crit: [0, 0.07, 0.14].flatMap((at, i) => [t('noise', 2500, 300, at, 0.07, 0.3), t('square', 300 + i * 120, 100, at, 0.07, 0.12)]), // Combo
  miss: [t('noise', 4000, 2000, 0, 0.12, 0.1)], // Hush
  hurt: [t('triangle', 500, 80, 0, 0.28, 0.3)], // Deflate
  block: [t('noise', 1500, 300, 0, 0.08, 0.25), t('triangle', 300, 260, 0, 0.15, 0.3)], // Thump
  heal: run('triangle', 'G5 B5 D6 G6 B6', 0.05, 0.22, 0.08), // Twinkle
  win: [...run('square', 'D5 G5 B5 . D6 . B5 D6', 0.09, 0.13, 0.08), t('square', 'G6', 'G6', 0.72, 0.45, 0.12), t('triangle', 'G3', 'G3', 0.72, 0.6, 0.3)], // Hooray
  rest: run('square', 'G4 F#4 F4 E4', 0.22, 0.08, 0.24), // Wah wah
  // PvP and friends
  challenge: [t('square', 'E5', 'E5', 0, 0.07, 0.12), t('square', 'A5', 'A5', 0.09, 0.18, 0.12)], // Call out
  challenged: [t('sawtooth', 220, 440, 0, 0.3, 0.06), t('square', 'A5', 'A5', 0.3, 0.15, 0.1)], // Siren
  versus: [
    ...[0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36].map((at) => t('noise', 3000, 1200, at, 0.04, 0.08 + at * 0.4)),
    t('square', 'C5', 'C5', 0.42, 0.4, 0.1),
    t('square', 'G5', 'G5', 0.42, 0.4, 0.1),
    t('triangle', 'C3', 'C3', 0.42, 0.5, 0.35),
  ], // Drum roll
  pvpWin: [
    ...run('square', 'C5 E5 G5 C6 . G5 C6', 0.1, 0.13, 0.09),
    t('square', 'E6', 'E6', 0.7, 0.5, 0.13),
    t('triangle', 'C3', 'C3', 0, 0.4, 0.3),
    t('triangle', 'G3', 'G3', 0.4, 0.3, 0.3),
    t('triangle', 'C4', 'C4', 0.7, 0.6, 0.3),
  ], // Champion
  pvpLose: run('triangle', 'C5 E5 D5 C5', 0.14, 0.25, 0.2), // Good game
  friend: run('triangle', 'E5 G5 C6', 0.08, 0.25, 0.12), // Hello
  // Money moments
  coin: [t('triangle', 'G6', 'G6', 0, 0.06, 0.3), t('triangle', 'C7', 'C7', 0.06, 0.25, 0.3)], // Soft coin
  stamp: [t('noise', 5000, 3000, 0, 0.08, 0.15), t('square', 'G6', 'G6', 0.08, 0.06, 0.1), t('square', 'C7', 'C7', 0.15, 0.3, 0.1)], // Ka-ching
  chest: [t('square', 200, 900, 0, 0.06, 0.12), t('square', 'C6', 'C6', 0.12, 0.1, 0.12), t('square', 'G6', 'G6', 0.24, 0.35, 0.12)], // Pop open
  grow: [...run('square', 'C5 E5 G5 C6 E6', 0.1, 0.13, 0.12), t('square', 'G6', 'G6', 0.5, 0.5, 0.13), t('triangle', 'C4', 'C4', 0.5, 0.7, 0.28)], // Level up: Climb
  glow: [
    ...[1568, 2093, 1760, 2349, 1976, 2637, 2093, 3136].map((h, i) => t('square', h, h, [0, 0.12, 0.2, 0.35, 0.42, 0.55, 0.6, 0.72][i], 0.06, 0.06)),
    t('triangle', 262, 1047, 0, 0.9, 0.16),
  ], // Evolution: Starburst
  badge: [t('sawtooth', 'C5', 'C5', 0, 0.1, 0.06), t('sawtooth', 'C5', 'C5', 0.12, 0.1, 0.06), t('sawtooth', 'G5', 'G5', 0.24, 0.4, 0.06)], // Trumpet
} satisfies Record<string, Note[]>
export type SoundName = keyof typeof SOUNDS

/* ---------- Christmas sounds (1 Dec to 6 Jan, utils/holiday.ts) ----------
   The same moments, played on bells: a sleigh-bell jingle (bursts of bright noise), and bell notes (a
   triangle tone with a quiet overtone 2.76 times higher, which is what makes a bell sound like a bell).
   Battle hits, misses and the walk's bump keep their usual sounds so a fight still reads clearly.
   All melodies are Fico's own. */
/** One bell note, with its ringing overtone. */
const bell = (n: string, at: number, len: number, vol: number): Note[] => [t('triangle', n, n, at, len, vol), t('triangle', hz(n) * 2.76, hz(n) * 2.76, at, len * 0.45, vol * 0.3)]
/** Bells one after another, `each` seconds apart; '.' is a rest. */
const bells = (notes: string, each: number, vol: number, len = each * 2.2, at = 0): Note[] =>
  notes.split(' ').flatMap((n, i) => (n === '.' ? [] : bell(n, at + i * each, len, vol)))
/** A sleigh-bell shake: `n` quick bright bursts. */
const jingle = (at: number, n = 3, vol = 0.09): Note[] => Array.from({ length: n }, (_, i) => t('noise', 12000, 6500, at + i * 0.035, 0.05, vol * (1 - i * 0.12)))

export const FESTIVE_SOUNDS: Partial<Record<SoundName, Note[]>> = {
  select: [...bell('E6', 0, 0.12, 0.16)], // Tiny bell
  open: [...jingle(0, 2, 0.07), ...bells('G5 C6 E6', 0.05, 0.16)], // Bell sparkle
  back: bells('E6 B5', 0.06, 0.14), // Bell down
  step: [t('noise', 1400, 500, 0, 0.05, 0.12)], // Snow crunch
  travel: [...jingle(0, 4), ...bells('C5 E5 G5 C6', 0.08, 0.15)], // Sleigh ride
  find: [...jingle(0), ...bells('G5 B5 D6 G6', 0.07, 0.17)], // Bells ta-da
  card: [...bells('C6 G6', 0.06, 0.15)], // Ding-ding
  heal: bells('G5 B5 D6 G6 B6', 0.06, 0.15), // Snow twinkle
  win: [...jingle(0, 5), ...bells('D5 G5 B5 . D6 . B5 D6', 0.09, 0.17), ...bell('G6', 0.72, 0.8, 0.18), t('triangle', 'G3', 'G3', 0.72, 0.6, 0.28)], // Bells hooray
  pvpWin: [...jingle(0, 5), ...bells('C5 E5 G5 C6 . G5 C6', 0.1, 0.17), ...bell('E6', 0.7, 0.8, 0.18), t('triangle', 'C3', 'C3', 0.7, 0.6, 0.28)], // Bells champion
  friend: [...jingle(0, 2, 0.07), ...bells('E5 G5 C6', 0.08, 0.16)], // Merry hello
  coin: [...bell('G6', 0, 0.1, 0.2), ...bell('C7', 0.06, 0.35, 0.2), ...jingle(0.04, 2, 0.06)], // Bell coin
  stamp: [...jingle(0, 3), ...bells('G6 C7', 0.08, 0.16)], // Sleigh ka-ching
  chest: [...jingle(0, 4), ...bells('C6 E6 G6', 0.1, 0.17)], // Present opens
  grow: [...jingle(0, 4), ...bells('C5 E5 G5 C6 E6', 0.1, 0.16), ...bell('G6', 0.5, 0.9, 0.18), t('triangle', 'C4', 'C4', 0.5, 0.7, 0.26)], // Bells climb
  glow: [...jingle(0, 6, 0.08), ...['G6', 'C7', 'A6', 'D7', 'B6', 'E7', 'C7', 'G7'].flatMap((n, i) => bell(n, [0, 0.12, 0.2, 0.35, 0.42, 0.55, 0.6, 0.72][i], 0.3, 0.1)), t('triangle', 262, 1047, 0, 0.9, 0.14)], // Starburst bells
  badge: [...jingle(0, 3), ...bells('C5 C5 G5', 0.12, 0.17)], // Bell trumpet
}

/** The notes for a sound today: the bells version during the Christmas look, otherwise the usual one. */
export function soundFor(name: SoundName, now: Date = new Date()): Note[] {
  return (isChristmasTime(now) && FESTIVE_SOUNDS[name]) || (SOUNDS[name] as Note[])
}

/* Tunes, one step per eighth note, looped. Lead and bass are note names ('.' is a rest); bass() spells a
   line from one root per bar. Drums: k kick, s snare, h hat. */
interface Tune {
  beat: number
  lead: string
  bass: string
  drums?: string
  /** Lead voice; square unless set. */
  wave?: Wave
  /** Lead loudness and note length in beats. */
  vol?: number
  hold?: number
}
/** One bar of 8 steps per root, from a pattern: R root, 5 its fifth, 8 its octave, '.' rest. */
function bass(roots: string, pattern: string, steps?: number) {
  const line = roots.split(' ').flatMap((r) => [...pattern].map((c) => (c === '.' ? '.' : c === 'R' ? r : c === '5' ? String(hz(r) * 1.5) : String(hz(r) * 2))))
  return line.slice(0, steps ?? line.length).join(' ')
}
export const TUNES = {
  // Night trail: slow and dreamy, D minor.
  map: {
    beat: 0.3,
    wave: 'triangle',
    vol: 0.16,
    hold: 1.8,
    lead: 'D5 . F5 . A5 . . . G5 . F5 . E5 . . . F5 . E5 . D5 . C5 . D5 . . . . . . . A4 . D5 . F5 . . . E5 . D5 . C5 . . . Bb4 . A4 . G4 . A4 . D5 . . . . . . .',
    bass: bass('D3 C3 Bb2 A2 D3 C3 Bb2 A2', 'R...5...'),
  },
  // Morning coffee: laid back with a light beat.
  home: {
    beat: 0.26,
    vol: 0.05,
    lead: 'E5 . . C5 . . D5 . E5 . G5 . E5 . . . D5 . . B4 . . C5 . D5 . . . . . . . E5 . . C5 . . D5 . E5 . A5 . G5 . . . F5 . E5 . D5 . C5 . . . . . . . . .',
    bass: bass('C3 G2 A2 F2 C3 G2 F2 C3', 'R..5..8.'),
    drums: 'k.h.s.h.',
  },
  // Coin counter: cheerful shop tune.
  shop: {
    beat: 0.17,
    lead: 'C5 E5 G5 . E5 . C5 . D5 F5 A5 . F5 . D5 . E5 G5 C6 . G5 . E5 . D5 . G4 . . . . . C5 E5 G5 . E5 . C5 . F5 A5 C6 . A5 . F5 . E5 . D5 . G5 . B4 . C5 . . . . . . .',
    bass: bass('C3 D3 C3 G2 C3 F2 G2 C3', 'R.5.R.5.'),
    drums: 'k.h.k.s.',
  },
  // Spooky cave: low and tense, for monster battles.
  battle: {
    beat: 0.18,
    wave: 'sawtooth',
    vol: 0.04,
    lead: 'E4 . F4 . E4 . . . E4 . F4 . G4 . F4 . E4 . F4 . E4 . . . B3 . C4 . D4 . Eb4 .',
    bass: bass('E2 E2 E2 B2', 'R.R.R.R.'),
    drums: 'k...s...',
  },
  // Final round: big and dramatic, for battles with a friend.
  pvp: {
    beat: 0.12,
    vol: 0.06,
    lead: 'A4 A4 A4 . C5 . A4 . E5 . D5 . C5 . B4 . A4 A4 A4 . C5 . E5 . A5 . G5 . E5 . . . F5 F5 F5 . E5 . D5 . C5 . B4 . C5 . D5 . E5 E5 E5 . G#5 . B5 . A5 . . . . . . .',
    bass: bass('A2 A2 A2 C3 F2 G2 E2 A2', 'RRRRRRRR'),
    drums: 'kkskkksk',
  },
} satisfies Record<string, Tune>
export type TuneName = keyof typeof TUNES

let ctx: AudioContext | null = null
let out: GainNode | null = null
let noise: AudioBuffer | null = null
let tune: { name: TuneName; gain: GainNode; timer: number } | null = null
/** Who wants music right now, latest last: the screen on top wins. */
const wanted: { name: TuneName }[] = []

/* Only one Fico tune on a device. A page can end up with two copies of this file (an open page from
   before an update meeting files from the new one), and the iPhone can keep an old page alive in the
   background. Each copy has its own tune, so without this they play over each other. In one page the
   newest copy retires the older one (see installSound); across open Fico pages, the page that starts
   a tune tells the others on a shared channel to go quiet. */
const me = Math.random().toString(36).slice(2)
const ownerKey = '__ficoSound'
type Owner = { id: string; retire: () => void }
let channel: BroadcastChannel | null = null
/** Another page started its tune: stop ours and put the sound engine to sleep until the next tap here. */
function silenceHere() {
  stopTune()
  void ctx?.suspend().catch(() => {})
}

/** Called from a real tap or key press: the only moment a browser lets sound start. */
function wake() {
  const { effects, music } = useSoundStore.getState()
  if (!effects && !music) return stopTune()
  // Only ever one sound engine: a second one would play its tune over the first one's.
  if (!ctx) {
    try {
      // "Ambient" keeps the person's own music playing, and follows the iPhone's silent switch.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      if (session) session.type = 'ambient'
      const c = new AudioContext()
      out = c.createGain()
      out.gain.value = 0.6
      out.connect(c.destination)
      noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // iPhone pauses the engine for a call, an alarm or Siri ("interrupted"): the tune follows it.
      c.onstatechange = syncTune
      ctx = c
    } catch {
      ctx = null // no sound on this device: the game goes on without
      return
    }
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume().then(syncTune, () => {})
  else syncTune()
}

function note([wave, from, to, , len, vol]: Note, at: number, dest: AudioNode) {
  const g = ctx!.createGain()
  // A tiny fade at both ends, so notes don't click.
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(vol, at + 0.004)
  g.gain.setValueAtTime(vol, at + len * 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  g.connect(dest)
  let src: AudioScheduledSourceNode
  if (wave === 'noise') {
    const n = ctx!.createBufferSource()
    n.buffer = noise
    const f = ctx!.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(from, at)
    f.frequency.exponentialRampToValueAtTime(to, at + len)
    n.connect(f).connect(g)
    src = n
  } else {
    const o = ctx!.createOscillator()
    o.type = wave
    o.frequency.setValueAtTime(from, at)
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + len)
    o.connect(g)
    src = o
  }
  src.start(at)
  src.stop(at + len + 0.02)
  src.onended = () => g.disconnect()
}

export function playSound(name: SoundName) {
  if (!useSoundStore.getState().effects || !ctx || !out || ctx.state !== 'running' || document.hidden) return
  for (const n of soundFor(name)) note(n, ctx.currentTime + 0.005 + n[3], out)
}

function stopTune() {
  if (!tune) return
  clearInterval(tune.timer)
  const g = tune.gain
  tune = null
  try {
    const now = g.context.currentTime
    g.gain.cancelScheduledValues(now)
    g.gain.setTargetAtTime(0, now, 0.05)
  } catch {
    // already gone
  }
  window.setTimeout(() => g.disconnect(), 400)
}

/** Starts, switches or stops the tune to match the setting and the screen. */
function syncTune() {
  const name = wanted.at(-1)?.name
  const on = !!name && useSoundStore.getState().music && ctx?.state === 'running' && !document.hidden
  if (!on) return stopTune()
  if (tune?.name === name) return
  stopTune()
  channel?.postMessage({ playing: me })
  const c = ctx!
  const song: Tune = TUNES[name]
  const steps = (s: string) => s.split(' ').map((n) => (n === '.' ? 0 : f(Number(n) || n)))
  const lead = steps(song.lead)
  const low = steps(song.bass)
  const drums = song.drums ? [...song.drums] : []
  const { beat } = song
  const gain = c.createGain()
  gain.gain.value = 0.5
  gain.connect(out!)
  let i = 0
  let at = c.currentTime + 0.08
  // A little ahead of the clock, so a busy page doesn't make the tune stutter.
  const fill = () => {
    if (tune?.gain !== gain) return clearInterval(timer)
    if (at < c.currentTime) at = c.currentTime + 0.05
    while (at < c.currentTime + 0.5) {
      const l = lead[i % lead.length]
      const b = low[i % low.length]
      const d = drums.length ? drums[i % drums.length] : '.'
      if (l) note([song.wave ?? 'square', l, l, 0, beat * (song.hold ?? 1.4), song.vol ?? 0.07], at, gain)
      if (b) note(['triangle', b, b, 0, beat * 1.1, 0.24], at, gain)
      if (d === 'k') note(['triangle', 150, 45, 0, 0.12, 0.35], at, gain)
      else if (d === 's') note(['noise', 3000, 800, 0, 0.1, 0.12], at, gain)
      else if (d === 'h') note(['noise', 9000, 7000, 0, 0.03, 0.05], at, gain)
      at += beat
      i++
    }
  }
  const timer = window.setInterval(fill, 150)
  tune = { name, gain, timer }
  fill()
}

/** Asks for a tune while a screen is open. Returns the way to stop asking. */
export function requestTune(name: TuneName) {
  const me = { name }
  wanted.push(me)
  syncTune()
  return () => {
    wanted.splice(wanted.indexOf(me), 1)
    syncTune()
  }
}

/** Mount once: wakes sound on taps, sleeps with the app, and follows the settings. */
export function installSound() {
  const w = window as unknown as Record<string, Owner | undefined>
  const older = w[ownerKey]
  if (older && older.id !== me) older.retire()
  const events = ['pointerup', 'touchend', 'keydown'] as const
  events.forEach((e) => window.addEventListener(e, wake, { passive: true, capture: true }))
  const hide = () => {
    if (!ctx) return
    if (document.hidden) {
      stopTune()
      void ctx.suspend().catch(() => {})
    } else void ctx.resume().then(syncTune, () => {})
  }
  // Leaving the page (or the iPhone freezing it) must silence it too, or it can come back still playing.
  const leave = () => {
    stopTune()
    void ctx?.suspend().catch(() => {})
  }
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('fico-sound')
    channel.onmessage = (e: MessageEvent<{ playing?: string }>) => {
      if (e.data?.playing && e.data.playing !== me) silenceHere()
    }
  }
  document.addEventListener('visibilitychange', hide)
  window.addEventListener('pagehide', leave)
  document.addEventListener('freeze', leave)
  // Turning a switch on is itself a tap, so sound may start right there.
  const off = useSoundStore.subscribe(wake)
  const uninstall = () => {
    if (w[ownerKey]?.retire === retire) w[ownerKey] = undefined
    events.forEach((e) => window.removeEventListener(e, wake, { capture: true }))
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', leave)
    document.removeEventListener('freeze', leave)
    channel?.close()
    channel = null
    off()
    stopTune()
  }
  // Retired by a newer copy of this file: let go of the speaker for good.
  const retire = () => {
    uninstall()
    void ctx?.close().catch(() => {})
    ctx = null
  }
  w[ownerKey] = { id: me, retire }
  return uninstall
}
