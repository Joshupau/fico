// The Christmas look: snow, festive lights and Fico in a Santa hat, from 1 December to Three Kings'
// Day (6 January), going by the phone's own date. Pure, checked by scripts/test-holiday.mts.

/** True from 1 December through 6 January. */
export function isChristmasTime(d: Date = new Date()): boolean {
  const m = d.getMonth()
  return m === 11 || (m === 0 && d.getDate() <= 6)
}

/** The same rule as a tiny inline script, for the launch splash that paints before any app code runs. */
export const CHRISTMAS_CLASS_SCRIPT = `try{var d=new Date(),m=d.getMonth();if(m===11||(m===0&&d.getDate()<=6))document.documentElement.classList.add('xmas')}catch(e){}`

export interface Flake {
  x: number
  y: number
  /** Size in CSS pixels: 2, 3 or 4, so they read as pixels like the rest of the game. */
  size: number
  /** Fall speed, px per second. */
  speed: number
  /** Side-to-side sway: how far (px), and where in its swing it starts. */
  sway: number
  phase: number
  /** 0.45-0.9: the bigger, the nearer and brighter. */
  alpha: number
}

/** How many flakes for a screen: about one per 9,000 px², 24 to 110. */
export function flakeCount(width: number, height: number): number {
  return Math.max(24, Math.min(110, Math.round((width * height) / 9000)))
}

/** One flake at a random spot. `rand` is Math.random in the app, seeded in the tests. */
export function makeFlake(width: number, height: number, rand: () => number = Math.random): Flake {
  const size = 2 + Math.floor(rand() * 3)
  return {
    x: rand() * width,
    y: rand() * height,
    size,
    speed: 14 + size * 9 + rand() * 14,
    sway: 6 + rand() * 14,
    phase: rand() * Math.PI * 2,
    alpha: 0.45 + (size - 2) * 0.15 + rand() * 0.15,
  }
}

/** Moves a flake on by `dt` seconds; one that falls off the bottom comes back in at the top. */
export function stepFlake(f: Flake, dt: number, width: number, height: number, rand: () => number = Math.random): Flake {
  let y = f.y + f.speed * dt
  let x = f.x
  if (y > height + f.size) {
    y = -f.size
    x = rand() * width
  }
  return { ...f, x, y, phase: f.phase + dt * 0.9 }
}

/** Where a flake is drawn this frame, whole pixels so it stays crisp. */
export function flakeAt(f: Flake): { x: number; y: number } {
  return { x: Math.round(f.x + Math.sin(f.phase) * f.sway), y: Math.round(f.y) }
}
