// Game sounds, made on the spot with the browser's own synthesizer: no files to download, and every tune
// here is Fico's own. Browsers only allow sound after a tap, so the first tap anywhere wakes it up; a sound
// asked for before that is skipped, never played late.

import { useSoundStore } from '@/store/sound-store'

type Wave = 'square' | 'triangle' | 'sawtooth' | 'noise'
/** [wave, start Hz, end Hz, start s, length s, loudness 0-1] */
type Note = [Wave, number, number, number, number, number]

const run = (wave: Wave, hz: number[], each: number, vol: number, len = each): Note[] => hz.map((f, i) => [wave, f, f, i * each, len, vol])

export const SOUNDS = {
  step: [['noise', 900, 500, 0, 0.03, 0.05]],
  bump: [['square', 140, 90, 0, 0.07, 0.12]],
  select: [['square', 880, 880, 0, 0.04, 0.1]],
  open: run('square', [523, 784], 0.06, 0.12),
  coin: [['square', 988, 988, 0, 0.07, 0.14], ['square', 1319, 1319, 0.07, 0.22, 0.14]],
  stamp: [['noise', 500, 120, 0, 0.09, 0.3], ['square', 659, 659, 0.12, 0.08, 0.12], ['square', 988, 988, 0.2, 0.18, 0.12]],
  chest: [['sawtooth', 110, 170, 0, 0.16, 0.1], ...run('square', [523, 659, 784, 1047], 0.08, 0.13, 0.12).map((x): Note => [x[0], x[1], x[2], x[3] + 0.18, x[4], x[5]])],
  card: [['square', 440, 740, 0, 0.09, 0.1]],
  hit: [['noise', 1800, 200, 0, 0.13, 0.32], ['square', 240, 80, 0, 0.13, 0.14]],
  hurt: [['noise', 700, 90, 0, 0.18, 0.3], ['square', 170, 60, 0, 0.18, 0.14]],
  block: [['square', 1200, 1100, 0, 0.05, 0.1], ['triangle', 600, 560, 0.04, 0.12, 0.2]],
  heal: run('triangle', [523, 659, 784, 1047], 0.07, 0.25, 0.1),
  win: [...run('square', [523, 523, 523, 698], 0.11, 0.14, 0.09), ...run('square', [659, 784, 1047], 0.13, 0.14, 0.13).map((x, i): Note => [x[0], x[1], x[2], 0.56 + i * 0.13, i === 2 ? 0.45 : 0.12, x[5]]), ['triangle', 262, 262, 0.56, 0.7, 0.25]],
  rest: run('triangle', [440, 392, 330, 262], 0.16, 0.25, 0.18),
  glow: [['triangle', 220, 660, 0, 1.9, 0.14], ['square', 440, 880, 0.4, 1.5, 0.04]],
  grow: [...run('square', [523, 659, 784, 1047, 1319], 0.1, 0.13, 0.12), ['square', 1568, 1568, 0.5, 0.5, 0.13], ['triangle', 262, 262, 0.5, 0.7, 0.28]],
  travel: run('triangle', [392, 523, 659], 0.08, 0.22, 0.1),
} satisfies Record<string, Note[]>
export type SoundName = keyof typeof SOUNDS

/* Tunes as steps of an eighth note; 0 is a rest. Lead over bass, both looped. */
const N = { A2: 110, C3: 130.8, D3: 146.8, E3: 164.8, F2: 87.3, G2: 98, G3: 196, A3: 220, F3: 174.6, E2: 82.4, B2: 123.5, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, G4s: 415.3 }
const _ = 0
export const TUNES = {
  // An easy stroll in C.
  map: {
    beat: 0.24,
    lead: [N.G4, _, N.C5, _, N.D5, N.E5, _, N.C5, N.A4, _, N.C5, _, N.G4, _, _, _, N.F4, _, N.A4, _, N.C5, N.D5, _, N.A4, N.B4, _, N.D5, _, N.G4, _, _, _, N.E5, _, N.D5, N.C5, _, N.A4, N.C5, _, N.G4, _, N.E4, _, N.G4, _, _, _, N.A4, _, N.C5, N.F5, _, N.E5, N.D5, _, N.C5, _, _, N.G4, N.C5, _, _, _],
    bass: [N.C3, _, N.G3, _, N.C3, _, N.G3, _, N.A2, _, N.E3, _, N.C3, _, N.G3, _, N.F2, _, N.C3, _, N.F2, _, N.C3, _, N.G2, _, N.D3, _, N.G2, _, N.D3, _, N.A2, _, N.E3, _, N.A2, _, N.E3, _, N.C3, _, N.G3, _, N.C3, _, N.G3, _, N.F2, _, N.C3, _, N.G2, _, N.D3, _, N.C3, _, N.G3, _, N.C3, _, _, _],
  },
  // Quicker, in A minor.
  battle: {
    beat: 0.155,
    lead: [N.A4, _, N.A4, N.C5, N.E5, _, N.D5, N.C5, N.B4, _, N.G4, _, N.B4, _, N.D5, _, N.C5, _, N.A4, _, N.F4, _, N.A4, N.C5, N.B4, _, N.G4s, _, N.E4, _, _, _, N.A4, _, N.A4, N.C5, N.E5, _, N.G5, N.E5, N.D5, _, N.B4, _, N.G4, _, N.D5, _, N.F5, N.E5, N.D5, _, N.C5, _, N.B4, _, N.A4, _, N.E4, _, N.A4, _, _, _],
    bass: [N.A2, N.A2, N.E3, N.A2, N.A2, N.A2, N.E3, N.A2, N.G2, N.G2, N.D3, N.G2, N.G2, N.G2, N.D3, N.G2, N.F2, N.F2, N.C3, N.F2, N.F2, N.F2, N.C3, N.F2, N.E2, N.E2, N.B2, N.E2, N.E2, N.E2, N.B2, N.E2, N.A2, N.A2, N.E3, N.A2, N.A2, N.A2, N.E3, N.A2, N.G2, N.G2, N.D3, N.G2, N.G2, N.G2, N.D3, N.G2, N.F2, N.F2, N.C3, N.F2, N.E2, N.E2, N.B2, N.E2, N.A2, N.A2, N.E3, N.A2, N.A2, _, _, _],
  },
} satisfies Record<string, { beat: number; lead: number[]; bass: number[] }>
export type TuneName = keyof typeof TUNES

let ctx: AudioContext | null = null
let out: GainNode | null = null
let noise: AudioBuffer | null = null
let tune: { name: TuneName; gain: GainNode; timer: number } | null = null
/** Who wants music right now, latest last: the screen on top wins. */
const wanted: { name: TuneName }[] = []

/** Called from a real tap or key press: the only moment a browser lets sound start. */
function wake() {
  const { effects, music } = useSoundStore.getState()
  if (!effects && !music) return stopTune()
  try {
    if (!ctx) {
      // "Ambient" keeps the person's own music playing, and follows the iPhone's silent switch.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      if (session) session.type = 'ambient'
      ctx = new AudioContext()
      out = ctx.createGain()
      out.gain.value = 0.6
      out.connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state !== 'running' && !document.hidden) void ctx.resume().then(syncTune, () => {})
    else syncTune()
  } catch {
    ctx = null // no sound on this device: the game goes on without
  }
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
  for (const n of SOUNDS[name] as Note[]) note(n, ctx.currentTime + 0.005 + n[3], out)
}

function stopTune() {
  if (!tune || !ctx) return
  clearInterval(tune.timer)
  const g = tune.gain
  g.gain.cancelScheduledValues(ctx.currentTime)
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
  window.setTimeout(() => g.disconnect(), 400)
  tune = null
}

/** Starts, switches or stops the tune to match the setting and the screen. */
function syncTune() {
  const name = wanted.at(-1)?.name
  const on = !!name && useSoundStore.getState().music && ctx?.state === 'running' && !document.hidden
  if (!on) return stopTune()
  if (tune?.name === name) return
  stopTune()
  const { beat, lead, bass } = TUNES[name]
  const gain = ctx!.createGain()
  gain.gain.value = 0.5
  gain.connect(out!)
  let i = 0
  let at = ctx!.currentTime + 0.08
  // A little ahead of the clock, so a busy page doesn't make the tune stutter.
  const fill = () => {
    if (at < ctx!.currentTime) at = ctx!.currentTime + 0.05
    while (at < ctx!.currentTime + 0.5) {
      const l = lead[i % lead.length]
      const b = bass[i % bass.length]
      if (l) note(['square', l, l, 0, beat * 1.4, 0.07], at, gain)
      if (b) note(['triangle', b, b, 0, beat * 1.1, 0.24], at, gain)
      at += beat
      i++
    }
  }
  fill()
  tune = { name, gain, timer: window.setInterval(fill, 150) }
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
  const events = ['pointerup', 'touchend', 'keydown'] as const
  events.forEach((e) => window.addEventListener(e, wake, { passive: true, capture: true }))
  const hide = () => {
    if (!ctx) return
    if (document.hidden) {
      stopTune()
      void ctx.suspend().catch(() => {})
    } else void ctx.resume().then(syncTune, () => {})
  }
  document.addEventListener('visibilitychange', hide)
  // Turning a switch on is itself a tap, so sound may start right there.
  const off = useSoundStore.subscribe(wake)
  return () => {
    events.forEach((e) => window.removeEventListener(e, wake, { capture: true }))
    document.removeEventListener('visibilitychange', hide)
    off()
    stopTune()
  }
}
