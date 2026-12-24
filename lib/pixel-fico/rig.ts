// Bones for the voxel pet and mounts. A baked volume gets a rig: every filled voxel belongs to one bone
// (feet, head, wings, tail, legs, the mount's head and tail...), and each bone turns about its joint.
// A pose (idle breathing, a walk step, an attack, a hurt flinch) moves the bones, and posed() builds the
// moved copy of the volume that renderStack draws. Nothing is redrawn: the same voxels, moved.
//
// Bone moves are kept to whole voxels and a few degrees, so the art reads as the same model.

/* eslint-disable @typescript-eslint/no-explicit-any */

export type V3 = [number, number, number]
/** A bone: its name and the joint it turns about (in voxels of the finished volume). */
export type Bone = { name: string; pivot: V3 }
export type Rig = { bones: Bone[]; /** Bone index per voxel (0 = the root body). */ of: Uint8Array; /** Voxel indices per bone. */ cells?: Int32Array[] }

/** Where a voxel's parts are in a model, as tests on its position. The first test that passes wins. */
export type Part = { name: string; pivot: V3; test: (x: number, y: number, z: number, m: number) => boolean }

/** Label every filled voxel with the first part whose test passes (else the root, 0). */
export function label(vol: any, parts: Part[], k = 1): Rig {
  const { W, D, H, v } = vol
  const of = new Uint8Array(W * D * H)
  for (let z = 0; z < H; z++)
    for (let y = 0; y < D; y++)
      for (let x = 0; x < W; x++) {
        const i = (z * D + y) * W + x
        const m = v[i]
        if (!m) continue
        for (let b = 0; b < parts.length; b++)
          if (parts[b].test(x / k, y / k, z / k, m)) {
            of[i] = b + 1
            break
          }
      }
  return { bones: [{ name: 'root', pivot: [W / 2, D / 2, 0] }, ...parts.map((p) => ({ name: p.name, pivot: p.pivot.map((c) => c * k) as V3 }))], of }
}

/** One rig made of two: `add` (whose voxels were copied in at offset `at`) on top of `base`. Bones named
 * in `keep` stay; the others of `add` join the base's root, so they ride along with it. */
export function merge(base: Rig | undefined, add: Rig | undefined, W: number, D: number, H: number, at: { base: V3; add: V3 }, srcBase: any, srcAdd: any, prefix: string): Rig {
  const bones: Bone[] = [{ name: 'root', pivot: [W / 2, D / 2, 0] }]
  const map = (r: Rig | undefined, o: V3, pre: string) => {
    const ids: number[] = [0]
    for (let b = 1; b < (r?.bones.length ?? 0); b++) {
      ids.push(bones.length)
      const p = r!.bones[b].pivot
      bones.push({ name: pre + r!.bones[b].name, pivot: [p[0] + o[0], p[1] + o[1], p[2] + o[2]] })
    }
    return ids
  }
  const baseIds = map(base, at.base, '')
  const addIds = map(add, at.add, prefix)
  const of = new Uint8Array(W * D * H)
  const copy = (r: Rig | undefined, src: any, o: V3, ids: number[]) => {
    if (!r) return
    for (let z = 0; z < src.H; z++)
      for (let y = 0; y < src.D; y++)
        for (let x = 0; x < src.W; x++) {
          const i = (z * src.D + y) * src.W + x
          if (!src.v[i]) continue
          const X = x + o[0], Y = y + o[1], Z = z + o[2]
          if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= D || Z >= H) continue
          of[(Z * D + Y) * W + X] = ids[r.of[i]] ?? 0
        }
  }
  copy(base, srcBase, at.base, baseIds)
  copy(add, srcAdd, at.add, addIds)
  return { bones, of }
}

/**
 * How one bone moves: a whole-voxel shift `t`, and shears that lean it about its joint. A shear
 * [from, to, k] moves each voxel along axis `to` by k voxels for every voxel it is from the joint along
 * axis `from` (axes 0 x, 1 y, 2 z). Leaning by whole slices keeps thin feathers and wings solid, where a
 * turn would leave holes in them.
 */
export type Move = { t?: V3; sh?: [0 | 1 | 2, 0 | 1 | 2, number][] }
export type Pose = Record<string, Move>

/**
 * The posed copy of a rigged volume, cropped to the filled voxels. renderStack reads `crop` (where the
 * box sits in the full volume) and `src` (which source voxel each cell came from, for its shading).
 * `blink` swaps the eye voxels (material 5) for the colour just above them.
 */
export function posed(vol: any, pose: Pose, blink = false): any {
  const rig: Rig | undefined = vol.rig
  const { W, D, H, v } = vol
  if (!rig) return vol
  if (!rig.cells) {
    const count = new Int32Array(rig.bones.length)
    for (let i = 0; i < v.length; i++) if (v[i]) count[rig.of[i]]++
    rig.cells = rig.bones.map((_, b) => new Int32Array(count[b]))
    const fill = new Int32Array(rig.bones.length)
    for (let i = 0; i < v.length; i++) if (v[i]) rig.cells[rig.of[i]][fill[rig.of[i]]++] = i
  }
  // Pass 1: where every voxel lands, bone by bone (the root first, so parts sit over it where they meet).
  const n = v.length
  const hitAt = new Int32Array(n)
  const hitSrc = new Int32Array(n)
  let hits = 0
  let x0 = W, y0 = D, z0 = H, x1 = -1, y1 = -1, z1 = -1
  const WD = W * D
  const c3: V3 = [0, 0, 0]
  for (let b = 0; b < rig.bones.length; b++) {
    const cells = rig.cells[b]
    if (!cells.length) continue
    const mv = pose[rig.bones[b].name] ?? {}
    const [tx, ty, tz] = mv.t ?? [0, 0, 0]
    const sh = mv.sh ?? []
    const pv = rig.bones[b].pivot
    for (let c = 0; c < cells.length; c++) {
      const i = cells[c]
      const z = Math.floor(i / WD), r = i - z * WD, y = Math.floor(r / W), x = r - y * W
      c3[0] = x + tx
      c3[1] = y + ty
      c3[2] = z + tz
      for (const [from, to, k] of sh) c3[to] += Math.round(k * ((from === 0 ? x : from === 1 ? y : z) - pv[from]))
      const [X, Y, Z] = c3
      if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= D || Z >= H) continue
      hitAt[hits] = (Z * D + Y) * W + X
      hitSrc[hits++] = i
      if (X < x0) x0 = X
      if (X > x1) x1 = X
      if (Y < y0) y0 = Y
      if (Y > y1) y1 = Y
      if (Z < z0) z0 = Z
      if (Z > z1) z1 = Z
    }
  }
  // Pass 2: write them into the cropped box. Later bones sit over the root where they meet.
  const CW = x1 - x0 + 1, CD = y1 - y0 + 1, CH = z1 - z0 + 1
  if (CW <= 0) return vol
  const out = new Uint8Array(CW * CD * CH)
  const src = new Int32Array(CW * CD * CH)
  for (let h = 0; h < hits; h++) {
    const at = hitAt[h], si = hitSrc[h]
    const Z = Math.floor(at / WD), r = at - Z * WD, Y = Math.floor(r / W), X = r - Y * W
    const j = ((Z - z0) * CD + (Y - y0)) * CW + (X - x0)
    let m = v[si]
    if (blink && m === 5) {
      // The lid: the colour of the nearest voxel above or behind the eye that isn't eye.
      for (const step of [WD, -W, 1, -1, -WD]) {
        let j = si + step
        while (j >= 0 && j < v.length && v[j] === 5) j += step
        if (j >= 0 && j < v.length && v[j]) {
          m = v[j]
          break
        }
      }
    }
    out[j] = m
    src[j] = si
  }
  const top = new Uint8Array(out.length)
  const CWD = CW * CD
  for (let j = 0; j < out.length; j++) if (out[j]) top[j] = j + CWD < out.length && out[j + CWD] ? 0 : 1
  return { W, D, H, v: out, src, top, n: vol.n, crop: [x0, y0, z0, CW, CD, CH] }
}

/* ---------- poses ---------- */

export type PoseName = 'idle' | 'walk' | 'attack' | 'hurt'
/** Frames in each pose's loop. Walk is two steps (left foot, right foot); idle is one breath. */
export const FRAMES: Record<PoseName, number> = { idle: 4, walk: 4, attack: 3, hurt: 2 }

type Sh = [0 | 1 | 2, 0 | 1 | 2, number]
/** Lean sideways with height (tail sway, egg rock): the top moves k voxels per voxel up. */
const sway = (k: number): Sh => [2, 0, k]
/** Lean forward with height: the top moves k voxels toward the front per voxel up. */
const tip = (k: number): Sh => [2, 1, k]
/** Lift a wing: the part below the shoulder swings out (side -1 left, 1 right). */
const flap = (side: number, k: number): Sh => [2, 0, -side * k]
/** Swing a leg from the hip: the hoof goes forward by k voxels per voxel below the hip. */
const swing = (k: number): Sh => [2, 1, -k]
/** Nod: the front of the head drops k voxels per voxel ahead of the neck. */
const nod = (k: number): Sh => [1, 2, -k]

/**
 * The bone moves for a pose at frame `f`. Bone names: the pet's footL/footR/head/tail/wingL/wingR/egg,
 * and when riding, the mount's legFL/legFR/legBL/legBR/mhead/mtail/wheels with the pet's bones under "r:".
 * `k` is the voxel scale of the model (the mounts are drawn finer), so a step lifts the same on screen.
 */
export function poseAt(name: PoseName, f: number, k = 1): Pose {
  const u = (n: number) => Math.round(n * k)
  if (name === 'walk') {
    // Four frames: contact (left foot forward), passing (body up), contact (right foot forward), passing.
    const side = f < 2 ? 1 : -1
    const up = f % 2 === 1
    const lift = (foot: number): V3 => [0, up ? side * foot : side * foot * 3, up && side === foot ? 2 : 0]
    const legs = (pair: number): Move => ({ sh: [swing(up ? 0 : 0.32 * side * pair)], t: [0, 0, up && side === pair ? u(1.5) : 0] })
    return {
      root: { t: [0, 0, up ? u(1) : 0], sh: [sway(up ? 0 : side * 0.03)] },
      footL: { t: lift(-1) },
      footR: { t: lift(1) },
      // The head lags the body: it dips as the body rises and pecks forward on each contact.
      head: { t: [0, up ? 0 : 1, up ? 0 : u(1)], sh: [sway(up ? 0 : side * 0.03)] },
      tail: { sh: [sway(side * 0.07), tip(up ? 0.05 : -0.02)], t: [0, 0, up ? u(1) : 0] },
      wingL: { sh: [flap(-1, up ? 0.22 : 0.06)], t: [0, 0, up ? u(1) : 0] },
      wingR: { sh: [flap(1, up ? 0.22 : 0.06)], t: [0, 0, up ? u(1) : 0] },
      egg: { sh: [sway(side * 0.12)], t: [0, 0, up ? 1 : 0] },
      // Mount legs swing in diagonal pairs from the hip.
      legFL: legs(1),
      legBR: legs(1),
      legFR: legs(-1),
      legBL: legs(-1),
      mhead: { sh: [nod(up ? -0.08 : 0.1)], t: [0, 0, up ? u(1) : 0] },
      mtail: { sh: [sway(-side * 0.25)], t: [0, 0, up ? u(1) : 0] },
      wheels: {},
      // The rider sits on the mount's back; its own head and tail lag a little.
      'r:head': { t: [0, up ? 0 : 1, up ? u(1) : 0] },
      'r:tail': { sh: [sway(side * 0.05)], t: [0, 0, up ? u(1) : 0] },
      'r:wingL': { sh: [flap(-1, up ? 0.15 : 0)], t: [0, 0, up ? u(1) : 0] },
      'r:wingR': { sh: [flap(1, up ? 0.15 : 0)], t: [0, 0, up ? u(1) : 0] },
      'r:footL': { t: [0, 0, up ? u(1) : 0] },
      'r:footR': { t: [0, 0, up ? u(1) : 0] },
    }
  }
  if (name === 'attack') {
    // Wind up (lean back, wings up), strike (lunge forward, head first), follow through.
    const lean = [-2, 4, 1][f] ?? 0
    const flare = [0.3, -0.05, 0.08][f] ?? 0
    return {
      root: { t: [0, lean, f === 0 ? 1 : 0], sh: [tip([-0.04, 0.1, 0.03][f] ?? 0)] },
      head: { t: [0, lean + (f === 1 ? 3 : 0), f === 0 ? 2 : f === 1 ? -1 : 0] },
      wingL: { sh: [flap(-1, flare)], t: [0, lean, f === 0 ? 2 : 0] },
      wingR: { sh: [flap(1, flare)], t: [0, lean, f === 0 ? 2 : 0] },
      tail: { sh: [tip([-0.08, 0.12, 0.04][f] ?? 0)], t: [0, lean, 0] },
      footL: { t: [0, f === 1 ? 3 : 0, 0] },
      footR: { t: [0, f === 1 ? 1 : 0, 0] },
      egg: { sh: [tip([-0.1, 0.18, 0.05][f] ?? 0)] },
    }
  }
  if (name === 'hurt') {
    // Knocked back: body and head jerk away, wings flare, the tail folds forward.
    const back = f === 0 ? -3 : -1
    return {
      root: { t: [0, back, 0], sh: [tip(f === 0 ? -0.08 : -0.03)] },
      head: { t: [0, back - 2, f === 0 ? 2 : 1] },
      wingL: { sh: [flap(-1, 0.3)], t: [0, back, 1] },
      wingR: { sh: [flap(1, 0.3)], t: [0, back, 1] },
      tail: { sh: [tip(f === 0 ? 0.1 : 0.04)], t: [0, back, 0] },
      footL: {},
      footR: {},
      egg: { sh: [tip(-0.15)] },
    }
  }
  // Idle: one slow breath. The head rises a voxel, the wings lift, the tail fan sways.
  const inhale = f === 1 || f === 2
  const s = [0, 1, 0, -1][f] ?? 0
  const breath = (b: number): Move => ({ t: [0, 0, inhale ? u(b) : 0] })
  return {
    head: breath(1),
    'r:head': breath(1),
    tail: { sh: [sway(s * 0.05)] },
    'r:tail': { sh: [sway(s * 0.05)] },
    wingL: { sh: [flap(-1, inhale ? 0.1 : 0)] },
    wingR: { sh: [flap(1, inhale ? 0.1 : 0)] },
    'r:wingL': { sh: [flap(-1, inhale ? 0.1 : 0)] },
    'r:wingR': { sh: [flap(1, inhale ? 0.1 : 0)] },
    egg: { sh: [sway(s * 0.06)] },
    mhead: { sh: [nod(inhale ? -0.06 : 0.04)] },
    mtail: { sh: [sway(s * 0.2)] },
  }
}

/** Cached posed volumes, per volume. Only the last few frames are kept (riders are big). */
const cache = new WeakMap<object, Map<string, any>>()
export function posedCached(vol: any, name: PoseName, f: number, blink: boolean): any {
  if (!vol.rig) return vol
  let m = cache.get(vol)
  if (!m) cache.set(vol, (m = new Map()))
  const key = `${name}:${f}:${blink ? 1 : 0}`
  let out = m.get(key)
  if (!out) {
    out = posed(vol, poseAt(name, f, vol.rigScale ?? 1), blink)
    m.set(key, out)
    if (m.size > 12) m.delete(m.keys().next().value!)
  }
  return out
}
