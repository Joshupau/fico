/* eslint-disable */
// @ts-nocheck -- ported as-is from Joshupau/Skills-Mods showcase/pixel-fico.html (voxel models and
// the sprite-stack renderer). Keep it in step with that page: new clothes go in dress() there and here.
// Sprite-stacked pixel Fico: each piece is a voxel volume drawn as stacked slices, so it can turn.
// buildPiece(id, wear) makes a volume; renderStack() draws one turn of it into an ImageData.

/* ---------- palettes: 5-tone hue-shifted ramps (deep, shadow, mid, light, highlight) ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RAMPS = [
  null,
  ["#012A5E", "#004C99", "#0066CC", "#2E8BE6", "#7CC4FF"],  // 1 Fico blue
  ["#00706F", "#00A3A0", "#00D9CC", "#62F0DF", "#C2FFF4"],  // 2 cyan
  ["#0E6B45", "#1C9A5B", "#2ECC71", "#72E3A0", "#C0F7D4"],  // 3 green
  ["#9A3212", "#D2501E", "#FF6B35", "#FF9B63", "#FFD0A8"],  // 4 orange
  ["#05070B", "#0B0F15", "#0F1419", "#1E2633", "#3A475C"],  // 5 eye / keyhole
  ["#00183A", "#002E63", "#004C99", "#1B69BA", "#4F94DA"],  // 6 wing navy
  ["#7A470A", "#B5730E", "#F0A630", "#FFD064", "#FFF2B8"],  // 7 gold
  ["#55320A", "#86560E", "#C2841B", "#E3AA45", "#FADB84"],  // 8 gold rim
  ["#0B1020", "#121A2C", "#1D2843", "#2C3B60", "#435A86"],  // 9 chest wood (deep navy)
  ["#5A1E86", "#7C3AED", "#9B66F5", "#BD98FA", "#E3D4FF"],  // 10 violet card
  ["#8E2A55", "#C94776", "#EC6E98", "#F786AA", "#FFB3CB"],  // 11 piggy pink
  ["#7D6A55", "#B3A083", "#DCCDB2", "#F1E8D6", "#FFFDF6"],  // 12 eggshell cream
  ["#6E0F1E", "#A3172E", "#D9304A", "#F2607A", "#FFA3B3"],  // 13 scarf red
  ["#9FB3CC", "#C9D6E6", "#EAF1F8", "#F7FAFD", "#FFFFFF"],  // 14 eye shine
  ["#000C22", "#001A40", "#00285F", "#063A7D", "#1B5296"],  // 15 feather edge (darker navy)
  ["#B0456E", "#D9658C", "#F28CAB", "#F7A8C0", "#FFC9D8"],  // 16 cheek blush
  ["#005F5C", "#008A86", "#00B8AE", "#3FD9CC", "#9EF0E6"],  // 17 belly fluff (deeper cyan)
].map(r => r && r.map(hex));
const OUTLINE = hex("#04060A");

/* ---------- voxel volume ---------- */
function Vol(W, D, H) {
  const v = new Uint8Array(W * D * H);
  const idx = (x, y, z) => (z * D + y) * W + x;
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < D && z < H;
  const api = {
    W, D, H, v, idx, inb,
    set(x, y, z, m) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (inb(x, y, z)) v[idx(x, y, z)] = m; },
    get(x, y, z) { return inb(x, y, z) ? v[idx(x, y, z)] : 0; },
    fill(fn) { for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) { const m = fn(x, y, z); if (m) v[idx(x, y, z)] = m; } },
    paint(fn) { for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) { const i = idx(x, y, z); if (v[i]) { const m = fn(x, y, z, v[i]); if (m) v[i] = m; } } },
    ellipsoid(cx, cy, cz, rx, ry, rz, m) {
      api.fill((x, y, z) => (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1 ? m : 0));
    },
    box(x0, y0, z0, x1, y1, z1, m) { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) api.set(x, y, z, m); },
  };
  return api;
}

/* ---------- more slices: every model is drawn at RES x the voxels it was built with ---------- */
// The models are written on a coarse grid. refine() resamples each one at RES voxels per model voxel
// (so RES x the slices, and RES x the pixels across), smoothing the staircase on curved edges while
// keeping thin parts (feather shafts, glasses, eyes) and every colour exactly where the model put it.
const RES = 2;
const SIGMA = 0.62;          // blur radius, in model voxels, used to round edges
const KEEP = 0.3;            // a filled model voxel stays filled down to this much cover
const GROW = 0.56;           // an empty model voxel fills in (a concave corner) from this much cover
const NR = 2 * RES;          // half-width of the blur that surface normals are taken from
function refine(lo) {
  if (RES === 1) return lo;
  const { W, D, H, v } = lo;
  const hi = Vol(W * RES, D * RES, H * RES);
  const hv = hi.v;
  // For each sub-position inside a model voxel, the Gaussian weight of the 27 model voxels around it.
  const subs = [];
  for (let s = 0; s < RES; s++) subs.push((s + 0.5) / RES - 0.5);
  const tables = [];
  for (const oz of subs) for (const oy of subs) for (const ox of subs) {
    const w = [];
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const d2 = (dx - ox) ** 2 + (dy - oy) ** 2 + (dz - oz) ** 2;
      w.push(Math.exp(-d2 / (2 * SIGMA * SIGMA)));
    }
    const sum = w.reduce((a, b) => a + b, 0);
    tables.push(w.map((x) => x / sum));
  }
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= D || z >= H ? 0 : v[(z * D + y) * W + x]);
  for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const own = v[(z * D + y) * W + x];
    // Deep inside or far outside: copy the block as it is.
    let filled = 0;
    const near = [];
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const m = at(x + dx, y + dy, z + dz);
      near.push(m);
      if (m) filled++;
    }
    if (filled === 0) continue;
    let t = 0;
    for (let sz = 0; sz < RES; sz++) for (let sy = 0; sy < RES; sy++) for (let sx = 0; sx < RES; sx++, t++) {
      let m = own;
      if (filled < 27) {
        const w = tables[t];
        let cover = 0, best = 0, bestW = 0;
        for (let k = 0; k < 27; k++) if (near[k]) { cover += w[k]; if (w[k] > bestW) { bestW = w[k]; best = near[k]; } }
        if (own) { if (cover < KEEP) m = 0; }
        else m = cover >= GROW ? best : 0;
      }
      if (m) hv[((z * RES + sz) * hi.D + (y * RES + sy)) * hi.W + (x * RES + sx)] = m;
    }
  }
  return hi;
}

// Surface normals from a blurred "emptiness" field: box-blurred twice along each axis (a tent of
// half-width NR), so it costs the same per voxel whatever RES is. The normal points toward open space.
function blurAxis(src, dst, W, D, H, axis, r) {
  const [n0, n1, n2, s0, s1, s2] =
    axis === 0 ? [W, D, H, 1, W, W * D] : axis === 1 ? [D, W, H, W, 1, W * D] : [H, W, D, W * D, 1, W];
  const k = 1 / (2 * r + 1);
  for (let b = 0; b < n2; b++) for (let a = 0; a < n1; a++) {
    const base = a * s1 + b * s2;
    let sum = 0;
    for (let t = -r; t <= r; t++) sum += src[base + Math.min(n0 - 1, Math.max(0, t)) * s0];
    for (let t = 0; t < n0; t++) {
      dst[base + t * s0] = sum * k;
      sum += src[base + Math.min(n0 - 1, t + r + 1) * s0] - src[base + Math.max(0, t - r) * s0];
    }
  }
}
// Fine details drawn on the refined grid, which the coarse models have no room for: eyes with a shine,
// cheeks, rows of wing feathers and belly fluff. `fn` gets model coordinates (fractional on the fine
// grid) and the current material of each surface voxel, and returns a new material or 0.
function details(vol, fn) {
  const { W, D, H, v, idx, get } = vol;
  const m = (i) => (i + 0.5) / RES - 0.5;
  for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y, z), cur = v[i];
    if (!cur) continue;
    if (get(x - 1, y, z) && get(x + 1, y, z) && get(x, y - 1, z) && get(x, y + 1, z) && get(x, y, z - 1) && get(x, y, z + 1)) continue;
    const to = fn(m(x), m(y), m(z), cur);
    if (to) v[i] = to;
  }
}
// The same face for every stage: round eyes with a shine, and cheeks.
const face = (cx, front, ez, ex, er, cheekX, cheekZ, cheekR) => (x, y, z, cur) => {
  if (y < front || (cur !== 1 && cur !== 5)) return 0;
  for (const sx of [-1, 1]) {
    const e = cx + sx * ex;
    if (Math.hypot(x - (e - er * 0.32), z - (ez + er * 0.34)) <= er * 0.34) return 14;
    if (Math.hypot(x - e, z - ez) <= er) return 5;
    if (cur === 1 && Math.hypot(x - (cx + sx * cheekX), z - cheekZ) <= cheekR) return 16;
  }
  return cur === 5 ? 1 : 0;                                   // the coarse eye is replaced by the round one
};
// Overlapping rows of feather tips on the wings, below `top`.
const wingRows = (top, gap) => (x, y, z, cur) => (cur === 6 && z < top && (((top - z) % gap) + gap) % gap < 0.45 ? 15 : 0);
// Small "v" tufts on the belly, in staggered rows.
const fluff = (cx, rows, gap) => (x, y, z, cur) => {
  if (cur !== 2) return 0;
  for (let k = 0; k < rows.length; k++) {
    const u = (((x - cx + (k % 2) * gap / 2) % gap) + gap) % gap - gap / 2;
    if (Math.abs(z - (rows[k] + Math.abs(u) * 0.55)) < 0.28 && Math.abs(u) < gap * 0.42) return 17;
  }
  return 0;
};
// Glasses, shades, monocle and heart glasses draw their own lenses over the eyes, so the face is left alone.
const FACE_WEAR = ["glasses", "shades", "monocle", "hearts"];
const bareFace = (wear) => !FACE_WEAR.some((w) => wear.has(w));
const all = (...fns) => (x, y, z, cur) => { for (const f of fns) { if (!f) continue; const r = f(x, y, z, cur); if (r) return r; } return 0; };

function bake(model, detail) {
  const vol = refine(model);
  if (detail && RES > 1) details(vol, detail);
  const { W, D, H, v, idx, get } = vol;
  const N = W * D * H;
  let e = new Float32Array(N), tmp = new Float32Array(N);
  for (let i = 0; i < N; i++) e[i] = v[i] ? 0 : 1;
  for (let pass = 0; pass < 2; pass++) for (let axis = 0; axis < 3; axis++) {
    blurAxis(e, tmp, W, D, H, axis, NR);
    const t = e; e = tmp; tmp = t;
  }
  const n = new Float32Array(N * 3);
  const top = new Uint8Array(N);
  const ev = (x, y, z) => e[idx(Math.min(W - 1, Math.max(0, x)), Math.min(D - 1, Math.max(0, y)), Math.min(H - 1, Math.max(0, z)))];
  for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y, z); if (!v[i]) continue;
    top[i] = get(x, y, z + 1) ? 0 : 1;
    // Only surface voxels get a normal.
    if (get(x - 1, y, z) && get(x + 1, y, z) && get(x, y - 1, z) && get(x, y + 1, z) && get(x, y, z - 1) && !top[i]) continue;
    const sx = ev(x + 1, y, z) - ev(x - 1, y, z), sy = ev(x, y + 1, z) - ev(x, y - 1, z), sz = ev(x, y, z + 1) - ev(x, y, z - 1);
    const l = Math.hypot(sx, sy, sz) || 1;
    n[i * 3] = sx / l; n[i * 3 + 1] = sy / l; n[i * 3 + 2] = sz / l;
  }
  // How far each slice reaches from the turning axis, so drawing can skip the empty part of each slice.
  const reach = new Float32Array(H).fill(-1);
  const ox = (W - 1) / 2, oy = (D - 1) / 2;
  for (let z = 0; z < H; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    if (v[idx(x, y, z)]) reach[z] = Math.max(reach[z], Math.hypot(x - ox, y - oy) + 1);
  }
  vol.n = n; vol.top = top; vol.reach = reach;
  return vol;
}

/* ---------- models (front of each piece points +y, toward the camera at turn 0) ---------- */
// Clothes Fico can wear, in four slots (one item per slot in the app):
// head: crown tophat beanie cap wizard flowers headphones santa party hairbow · face: glasses shades monocle hearts
// neck: scarf bowtie medal bandana pearls lei · body: sundress gown tutu sweater barong raincoat
// back: cape backpack wings.  ?piece=chick&wear=tophat,shades,sundress
const NO_WEAR = new Set();
const HATS = ["tophat", "beanie", "cap", "wizard", "santa", "party"];          // these hide the crest or tuft
const hatOn = (wear) => HATS.some((h) => wear.has(h));
// a: anchor points for each stage. cx, hy (head centre y), hz/hr/hrz (head centre z, side and top radius),
// tz/cr (where a hat band sits, and its radius), ny/nz/nrx/nry/hang (neck ring), ez/ex/er/fy/arm (eyes),
// bz/by/bw (front of the chest), body bcy/bcz/brx/bry/brz.
function dress(V, wear, a) {
  const { cx } = a, R = Math.round;
  const ring = (y0, z, r, m, step = 3) => { for (let t = 0; t < 360; t += step) { const q = t * Math.PI / 180; V.set(cx + Math.cos(q) * r, y0 + Math.sin(q) * r, z, m); } };
  const disc = (y0, z, r, m) => V.fill((x, y, zz) => (zz === R(z) && Math.hypot(x - cx, y - y0) <= r ? m : 0));
  // put a voxel on the outside of the body, walking from the middle to the front (+1) or back (-1)
  const drape = (x, z, dir, m, thick = 1, from = a.bcy) => {
    x = R(x); z = R(z); let y = R(from); const lim = dir > 0 ? V.D - 1 : Math.max(0, R(a.bcy - a.bry - 3));
    if (!V.get(x, y, z)) return;
    while (y !== lim && V.get(x, y + dir, z)) y += dir;
    for (let k = 1; k <= thick; k++) V.set(x, y + dir * k, z, m);
  };
  /* ----- body: dresses and tops, drawn first so neck pieces, capes and packs sit on top ----- */
  // wrap(): a 2-voxel layer over whatever is already there (body, wings) between two heights, kept to the torso.
  // skirt(): a flared shell from the waist down to the hem. Both return the voxels they added, so patterns
  // only recolour the garment, never the bird.
  const body0 = V.v.slice();
  const NB = []; for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy || dz) && dx * dx + dy * dy + dz * dz <= 4) NB.push([dx, dy, dz]); // 2 voxels thick, so the bird never shows through
  const torso = (x, y, z) => ((x - cx) / (a.brx + 3)) ** 2 + ((y - a.bcy) / (a.bry + 3)) ** 2 + ((z - a.bcz) / (a.brz + 3)) ** 2 <= 1;
  const wrap = (z0, z1, m) => {
    const out = [], { W, D } = V;
    for (let z = Math.max(0, Math.ceil(z0)); z <= Math.min(V.H - 1, Math.floor(z1)); z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const i = V.idx(x, y, z);
      if (V.v[i] || !torso(x, y, z)) continue;
      if (NB.some(([dx, dy, dz]) => V.inb(x + dx, y + dy, z + dz) && body0[V.idx(x + dx, y + dy, z + dz)])) out.push([x, y, z, i]);
    }
    out.forEach((p) => (V.v[p[3]] = m));
    return out;
  };
  const across = (z) => Math.sqrt(Math.max(0.15, 1 - ((z - a.bcz) / a.brz) ** 2));
  const skirt = (zw, zh, flare, m, hemM) => {
    const out = [], kx0 = a.brx * across(zw) + 1, ky0 = a.bry * across(zw) + 1;
    for (let z = R(zh); z <= R(zw); z++) {
      const kx = kx0 + flare * (zw - z), ky = ky0 + flare * (zw - z), th = 2.4 / Math.min(kx, ky);
      V.fill((x, y, zz) => {
        if (zz !== z || V.get(x, y, zz)) return 0;
        const d = Math.hypot((x - cx) / kx, (y - a.bcy) / ky);
        if (d > 1 || d < 1 - th) return 0;
        out.push([x, y, z]);
        return z <= R(zh) && hemM ? hemM : m;
      });
    }
    return out;
  };
  const recolor = (pts, fn) => pts.forEach(([x, y, z]) => { const m = fn(x, y, z); if (m) V.set(x, y, z, m); });
  const front = (y) => y > a.bcy + a.bry * 0.45;
  const zTop = a.gt ?? a.nz + 0.5;   // the egg has no neck, so its tops reach higher than its scarf
  if (wear.has("sundress")) {                                   // pink with cream polka dots
    const pts = [...wrap(a.wz, zTop, 11), ...skirt(a.wz, a.hem, 0.45, 11, 12)];
    recolor(pts, (x, y, z) => ((x * 2 + y + z * 3) % 7 === 0 ? 12 : 0));
  }
  if (wear.has("gown")) {                                      // violet ball gown, wide skirt, gold hem and sash
    const top = wrap(a.wz, zTop, 10);
    skirt(a.wz, a.hem, 0.75, 10, 7);
    recolor(top, (x, y, z) => (z <= R(a.wz) + 1 ? 7 : 0));
  }
  if (wear.has("tutu")) {                                      // short, wide ruffle at the waist
    wrap(a.wz, a.wz + 3, 11);
    const pts = skirt(a.wz + 0.5, a.wz - 2.5, 1.6, 11);
    recolor(pts, (x, y) => (Math.floor((Math.atan2(y - a.bcy, x - cx) + Math.PI) * 5) % 2 ? 12 : 0));
  }
  if (wear.has("sweater")) {                                   // red holiday sweater with cream stripes
    const pts = wrap(a.wz - 3, zTop, 13);
    recolor(pts, (x, y, z) => (R(z) % 4 === 0 ? 12 : (R(z) % 4 === 2 && (x + y) % 3 === 0 ? 3 : 0)));
  }
  if (wear.has("barong")) {                                    // cream barong with gold embroidery down the front
    const z0 = a.wz - 4, pts = wrap(z0, zTop, 12);
    recolor(pts, (x, y, z) => (z <= Math.ceil(z0) || z >= Math.floor(zTop) || (front(y) && Math.abs(x - cx) <= 3.5 && (R(x) + R(z)) % 2 === 0) ? 8 : 0));
  }
  if (wear.has("raincoat")) {                                  // yellow raincoat, long, with dark buttons
    const pts = [...wrap(a.wz, zTop, 7), ...skirt(a.wz, a.hem + 1, 0.2, 7)];
    recolor(pts, (x, y, z) => (front(y) && Math.abs(x - cx) < 0.8 && R(z) % 3 === 0 ? 5 : 0));
  }
  /* ----- back ----- */
  if (wear.has("wings")) {                                     // white angel wings behind the shoulders
    let y0 = R(a.bcy); const zc = R(a.bcz + a.brz * 0.35);
    while (y0 > 0 && V.get(R(cx), y0 - 1, zc)) y0--;
    const lobe = (ex, ez, rx, rz) => V.fill((x, y, z) => {
      if (V.get(x, y, z)) return 0;
      const d = ((x - ex) / rx) ** 2 + ((y - (y0 - 1.5)) / 1.1) ** 2 + ((z - ez) / rz) ** 2;
      return d > 1 ? 0 : Math.abs(x - cx) > a.brx * 0.95 && (R(x) + R(z)) % 3 === 0 ? 2 : 12;   // cyan feather tips
    });
    for (const sx of [-1, 1]) {
      lobe(cx + sx * a.brx * 0.75, zc + a.brz * 0.15, a.brx * 0.62, a.brz * 0.5);
      lobe(cx + sx * a.brx * 1.05, zc - a.brz * 0.2, a.brx * 0.42, a.brz * 0.3);
    }
  }
  if (wear.has("cape")) {
    const zt = a.nz, zb = a.bcz - a.brz * 0.55;
    for (let z = zb; z <= zt; z++) for (let x = cx - a.brx * 0.95; x <= cx + a.brx * 0.95; x += 0.5) {
      const zig = (Math.abs(((x - cx) * 0.9) % 2) < 1 ? 0 : 1);
      if (z < zb + zig) continue;
      drape(x, z, -1, z >= zt - 1 ? 7 : 13, 1, a.bcy);
    }
    for (const sx of [-1, 1]) V.ellipsoid(cx + sx * (a.nrx * 0.7), a.ny + a.nry * 0.75, a.nz, 1, 1, 1, 7); // gold clasps
  }
  if (wear.has("backpack")) {
    let y0 = R(a.bcy); const zc = R(a.bcz + a.brz * 0.1);
    while (y0 > 0 && V.get(R(cx), y0 - 1, zc)) y0--;
    const hw = a.brx * 0.55, h0 = R(a.bcz - a.brz * 0.3), h1 = R(a.bcz + a.brz * 0.5), d = Math.max(3, R(a.brx * 0.35));
    V.box(R(cx - hw), y0 - d, h0, R(cx + hw), y0, h1, 4);
    V.box(R(cx - hw), y0 - d, h1 - 1, R(cx + hw), y0 - 1, h1, 8);          // flap
    V.box(R(cx - hw * 0.6), y0 - d - 1, h0 + 1, R(cx + hw * 0.6), y0 - d, R((h0 + h1) / 2) - 1, 8); // pocket
    V.box(R(cx) - 0.5, y0 - d - 1, h1 - 2, R(cx) + 0.5, y0 - d - 1, h1 - 1, 7); // buckle
  }
  /* ----- neck ----- */
  if (wear.has("scarf")) {
    for (let z = a.nz - 1; z <= a.nz + 1.5; z++) V.fill((x, y, zz) => (zz === R(z) && ((x - cx) / (a.nrx + 1.6)) ** 2 + ((y - a.ny) / (a.nry + 1.6)) ** 2 <= 1 ? 13 : 0));
    const fy = R(a.ny + a.nry + 1);                    // the loose end hanging in front
    V.box(R(cx + 1), fy, R(a.nz - a.hang), R(cx + 3), fy + 1, R(a.nz), 13);
    V.paint((x, y, z, m) => (m === 13 && z === R(a.nz - a.hang) ? 7 : 0)); // gold fringe
  }
  if (wear.has("bandana")) {
    for (let z = a.nz - 0.5; z <= a.nz + 0.5; z++) V.fill((x, y, zz) => (zz === R(z) && ((x - cx) / (a.nrx + 1.2)) ** 2 + ((y - a.ny) / (a.nry + 1.2)) ** 2 <= 1 ? 2 : 0));
    const h = a.hang + 1;
    for (let z = a.nz; z >= a.nz - h; z--) {             // the triangle in front
      const w = (z - (a.nz - h)) / h * (a.nrx * 0.85);
      for (let x = cx - w; x <= cx + w; x += 0.5) drape(x, z, 1, 2, 1, a.ny);
    }
    V.paint((x, y, z, m) => (m === 2 && (x + z) % 4 === 0 && y > a.ny ? 12 : 0)); // white dots
  }
  if (wear.has("medal")) {
    const mz = a.bz - 2.5;
    for (const sx of [-1, 1]) for (let t = 0; t <= 1; t += 0.05) {   // ribbon from the neck to the medal
      const x = cx + sx * (a.nrx * 0.75) * (1 - t) + sx * 0.6 * t, z = a.nz + 0.5 - (a.nz + 0.5 - (mz + 2)) * t;
      drape(x, z, 1, sx < 0 ? 1 : 13, 1, a.ny);
    }
    let y0 = R(a.ny); while (y0 < V.D - 1 && V.get(R(cx), y0 + 1, R(mz))) y0++;
    for (let x = -2.2; x <= 2.2; x += 0.5) for (let z = -2.2; z <= 2.2; z += 0.5) if (Math.hypot(x, z) <= 2.2) V.set(cx + x, y0 + 1, mz + z, 7);
    V.set(cx, y0 + 2, mz, 8); V.set(cx, y0 + 2, mz + 1, 8);
  }
  if (wear.has("bowtie")) {
    for (let dx = 0; dx <= a.bw; dx++) {
      const h = R(0.5 + dx * 0.7);
      for (const sx of [-1, 1]) V.box(R(cx + sx * (dx + 0.5)), a.by, a.bz - h, R(cx + sx * (dx + 0.5)), a.by + 1, a.bz + h, 10);
    }
    V.box(Math.floor(cx), a.by + 1, a.bz - 1, Math.ceil(cx), a.by + 2, a.bz + 1, 7);
  }
  if (wear.has("pearls")) {                                   // a strand of pearls, dipping lower in front
    for (let t = 0; t < 360; t += 24) {
      const q = t * Math.PI / 180, dip = Math.max(0, Math.sin(q)) * a.hang * 0.35;
      V.ellipsoid(cx + Math.cos(q) * (a.nrx + 1.3), a.ny + Math.sin(q) * (a.nry + 1.3 + dip * 0.4), a.nz - dip, 0.9, 0.9, 0.9, 12);
    }
  }
  if (wear.has("lei")) {                                      // flower garland: pink, orange and gold blooms
    for (let k = 0, t = 0; t < 360; t += 30, k++) {
      const q = t * Math.PI / 180, dip = Math.max(0, Math.sin(q)) * a.hang * 0.45;
      V.ellipsoid(cx + Math.cos(q) * (a.nrx + 1.5), a.ny + Math.sin(q) * (a.nry + 1.5 + dip * 0.5), a.nz - dip, 1.3, 1.3, 1.1, [11, 4, 7][k % 3]);
    }
  }
  /* ----- face ----- */
  const frames = (m, lens) => {
    for (const sx of [-1, 1]) {
      const ex = cx + sx * a.ex;
      for (let x = ex - a.er - 1; x <= ex + a.er + 1; x += 0.5) for (let z = a.ez - a.er - 1; z <= a.ez + a.er + 1; z += 0.5) {
        const r = Math.hypot(x - ex, z - a.ez);
        if (r >= a.er && r <= a.er + 0.9) { V.set(x, a.fy + 1, z, m); V.set(x, a.fy + 2, z, m); }
        else if (lens && r < a.er) V.set(x, a.fy + 2, z, lens);
      }
      for (let y = a.fy + 1; y >= a.fy - a.arm; y--) V.set(ex + sx * (a.er + 0.6), y, a.ez + 0.4, m);  // arms back to the ears
    }
    for (let x = cx - a.ex + a.er; x <= cx + a.ex - a.er; x += 0.5) V.set(x, a.fy + 2, a.ez + 0.6, m); // bridge
  };
  if (wear.has("glasses")) frames(a.gm || 12);           // navy on the cream egg
  if (wear.has("shades")) frames(5, 5);
  if (wear.has("monocle")) {
    const ex = cx + a.ex;
    for (let x = ex - a.er - 1; x <= ex + a.er + 1; x += 0.5) for (let z = a.ez - a.er - 1; z <= a.ez + a.er + 1; z += 0.5) {
      const r = Math.hypot(x - ex, z - a.ez);
      if (r >= a.er && r <= a.er + 0.9) { V.set(x, a.fy + 1, z, 7); V.set(x, a.fy + 2, z, 7); }
    }
    for (let t = 0; t <= 1; t += 0.08) V.set(ex + a.er + 0.5 + t * 2, a.fy + 2 - t * 2, a.ez - a.er - t * (a.hang + 1), 7); // chain
  }
  if (wear.has("hearts")) {                                   // heart-shaped pink sunglasses
    const heart = (u, v) => { u *= 1.15; v = v * 1.15 + 0.25; return (u * u + v * v - 1) ** 3 - u * u * v * v * v <= 0; };
    for (const sx of [-1, 1]) {
      const ex = cx + sx * a.ex, k = a.er + 1.3;
      for (let x = ex - k - 1; x <= ex + k + 1; x += 0.5) for (let z = a.ez - k - 1; z <= a.ez + k + 1; z += 0.5) {
        const u = (x - ex) / k, v = (z - a.ez) / k;
        if (heart(u * 1.35, v * 1.35)) V.set(x, a.fy + 2, z, 5);   // dark lens
        else if (heart(u, v)) { V.set(x, a.fy + 1, z, 11); V.set(x, a.fy + 2, z, 11); }
      }
      for (let y = a.fy + 1; y >= a.fy - a.arm; y--) V.set(ex + sx * (k + 0.2), y, a.ez + 0.4, 11);
    }
    for (let x = cx - a.ex + a.er; x <= cx + a.ex - a.er; x += 0.5) V.set(x, a.fy + 2, a.ez + 0.6, 11);
  }
  /* ----- head ----- */
  if (wear.has("crown")) {
    for (let z = a.tz - 1; z <= a.tz + 1; z++) for (const rr of [a.cr, a.cr + 0.8]) ring(a.hy, z, rr, 7, 4);
    for (let k = 0; k < 5; k++) {                               // five points
      const r = (k / 5) * Math.PI * 2 + Math.PI / 2;
      for (let z = a.tz + 2; z <= a.tz + 4; z++) {
        const w = (a.tz + 4 - z) * 0.5;
        for (let u = -w; u <= w; u += 0.5) V.set(cx + Math.cos(r) * (a.cr + 0.4) - Math.sin(r) * u, a.hy + Math.sin(r) * (a.cr + 0.4) + Math.cos(r) * u, z, 7);
      }
    }
    V.set(cx, a.hy + a.cr + 1, a.tz, 3); V.set(cx - 0.5, a.hy + a.cr + 1, a.tz, 3); // front gem
  }
  if (wear.has("flowers")) {
    for (let z = a.tz - 0.5; z <= a.tz + 0.5; z++) ring(a.hy, z, a.cr + 0.6, 3);
    for (let k = 0; k < 7; k++) {
      const q = (k / 7) * Math.PI * 2 + Math.PI / 2, px = cx + Math.cos(q) * (a.cr + 0.9), py = a.hy + Math.sin(q) * (a.cr + 0.9);
      V.ellipsoid(px, py, a.tz + 1, 1.4, 1.4, 1.1, k % 2 ? 11 : 12);
      V.set(px, py, a.tz + 2, 7);
    }
  }
  if (wear.has("tophat")) {
    const r = a.cr + 0.4, h = R(a.cr * 1.35);
    disc(a.hy, a.tz, r + 2.4, 9);                                 // brim
    for (let z = a.tz + 1; z <= a.tz + h; z++) disc(a.hy, z, r, z <= a.tz + 2 ? 13 : 9);
  }
  if (wear.has("beanie")) {
    const r = a.cr + 1, h = a.cr * 1.05;
    V.fill((x, y, z) => (z >= a.tz && ((x - cx) / r) ** 2 + ((y - a.hy) / r) ** 2 + ((z - a.tz) / h) ** 2 <= 1 ? 3 : 0));
    for (let z = a.tz - 1; z <= a.tz + 0.5; z++) disc(a.hy, z, r + 0.5, 12);   // cuff
    V.paint((x, y, z, m) => (m === 3 && (x + y) % 3 === 0 && z > a.tz + 1 ? 2 : 0)); // knit stripes
    V.ellipsoid(cx, a.hy, a.tz + h + 1, 1.7, 1.7, 1.7, 12);       // pompom
  }
  if (wear.has("cap")) {
    const r = a.cr + 0.8, h = a.cr * 0.8;
    V.fill((x, y, z) => (z >= a.tz - 0.5 && ((x - cx) / r) ** 2 + ((y - a.hy) / r) ** 2 + ((z - a.tz + 0.5) / h) ** 2 <= 1 ? 4 : 0));
    V.fill((x, y, z) => (R(a.tz) === z && y > a.hy && Math.abs(x - cx) <= r * 0.8 && ((x - cx) / (r * 0.85)) ** 2 + ((y - a.hy - r * 0.6) / (r * 0.95)) ** 2 <= 1 ? 4 : 0)); // bill
    V.ellipsoid(cx, a.hy, a.tz + h, 0.9, 0.9, 0.9, 12);
  }
  if (wear.has("wizard")) {
    const r = a.cr + 1.4, h = a.cr * 2.2;
    disc(a.hy, a.tz, r + 1.8, 10);
    for (let z = a.tz + 1; z <= a.tz + h; z++) {
      const t = (z - a.tz) / h, lean = t * t * 2.5;
      disc(a.hy - lean, z, r * (1 - t) + 0.4, 10);
    }
    V.paint((x, y, z, m) => (m === 10 && z > a.tz && (x * 7 + y * 3 + z * 5) % 17 === 0 ? 7 : 0)); // gold stars
  }
  if (wear.has("headphones")) {
    for (let t = 10; t <= 170; t += 3) {                       // band over the top
      const q = t * Math.PI / 180;
      for (const dy of [0, 1]) V.set(cx + Math.cos(q) * (a.hr + 1.2), a.hy + dy - 0.5, a.hz + Math.sin(q) * (a.hrz + 1.2), 9);
    }
    for (const sx of [-1, 1]) {
      V.ellipsoid(cx + sx * (a.hr + 1.4), a.hy, a.hz + 0.5, 1.4, 2.4, 2.6, 2);
      V.ellipsoid(cx + sx * (a.hr + 2.4), a.hy, a.hz + 0.5, 0.8, 1.6, 1.8, 9);
    }
  }
  if (wear.has("santa")) {                                    // red hat with a fluffy white brim, flopping to one side
    const r = a.cr + 1.3, h = a.cr * 1.9;
    for (let z = a.tz - 0.5; z <= a.tz + 1.2; z += 0.5) disc(a.hy, z, r + 0.9, 12);
    let tip = [cx, a.hy, a.tz];
    for (let z = a.tz + 2; z <= a.tz + h; z++) {
      const t = (z - a.tz) / h, lean = t * t * 4;
      tip = [cx + lean, a.hy, z];
      V.fill((x, y, zz) => (zz === R(z) && Math.hypot(x - cx - lean, y - a.hy) <= r * (1 - t) + 0.5 ? 13 : 0));
    }
    V.ellipsoid(tip[0] + 1.2, tip[1], tip[2] - 0.5, 1.7, 1.7, 1.7, 12);
  }
  if (wear.has("party")) {                                    // striped cone with a pompom
    const r = a.cr * 0.85, h = a.cr * 2;
    for (let z = a.tz; z <= a.tz + h; z++) {
      const t = (z - a.tz) / h;
      disc(a.hy, z, r * (1 - t) + 0.4, Math.floor((z - a.tz) / 2) % 2 ? 7 : 2);
    }
    V.ellipsoid(cx, a.hy, a.tz + h + 1.2, 1.5, 1.5, 1.5, 4);
  }
  if (wear.has("hairbow")) {                                  // a big pink bow on top of the head
    const z = a.tz + 0.5, w = a.cr * 0.55;
    for (const sx of [-1, 1]) V.ellipsoid(cx + sx * w, a.hy + 0.5, z + 0.8, w * 0.85, 1.4, w * 0.7, 11);
    V.ellipsoid(cx, a.hy + 1, z + 0.6, 1.2, 1.5, 1.2, 13);
  }
}

// stage: "young" has a short tail and crest; "adult" is the full peacock.
function peacock(stage = "adult", wear = NO_WEAR) {
  const young = stage === "young";
  const V = Vol(56, 42, 52), cx = 27.5, oy = 4;
  // Tail: a fan of separate feathers rising from behind the body and leaning back.
  // Each feather: 2px shaft, side barbs, and an eye (cyan vane, blue ring, green core) at the tip.
  const B = [cx, 13 + oy, 11];
  const D2R = Math.PI / 180;
  const feather = (aDeg, L, tiltDeg, eyeR) => {
    const a = aDeg * D2R, T = tiltDeg * D2R;
    const d = [Math.sin(a), -Math.cos(a) * Math.sin(T), Math.cos(a) * Math.cos(T)];
    const p = [Math.cos(a), Math.sin(a) * Math.sin(T), -Math.sin(a) * Math.cos(T)];
    const nrm = [d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]];
    const at = (t, u, w, m) => V.set(B[0] + d[0] * t + p[0] * u + nrm[0] * w, B[1] + d[1] * t + p[1] * u + nrm[1] * w, B[2] + d[2] * t + p[2] * u + nrm[2] * w, m);
    const tipC = L - eyeR;
    for (let t = 0; t <= tipC; t += 0.3) for (const u of [-0.5, 0.5]) for (const w of [-0.5, 0.5]) at(t, u, w, 6); // shaft
    for (let t = L * 0.3; t < tipC - eyeR + 0.5; t += 2.2) {                       // barbs, spread forward-outward
      const len = 1.6 + 2.2 * ((t - L * 0.3) / (tipC - L * 0.3));
      for (let s = 0; s <= len; s += 0.3) for (const side of [-1, 1]) for (const w of [-0.5, 0.5]) {
        at(t + s * 0.75, side * (0.8 + s), w, 2);
        at(t + s * 0.75 + 0.6, side * (0.8 + s), w, 2);
      }
    }
    for (let s = -eyeR - 0.6; s <= eyeR + 0.9; s += 0.3) for (let u = -eyeR; u <= eyeR; u += 0.3) {  // eye
      const r = Math.hypot(u, s < 0 ? s * 0.85 : s);
      if (r > eyeR) continue;
      const m = r < eyeR * 0.32 ? 3 : r < eyeR * 0.66 ? 1 : 2;
      for (const w of [-0.5, 0.5]) at(tipC + s, u, w, m);
    }
  };
  if (young) {
    // a few short feathers, eyes only just showing
    for (let a = -40; a <= 40; a += 20) feather(a, 13 - Math.abs(a) * 0.03, 34 + Math.abs(a) * 0.2, 1.7);
  } else {
    // back row: shorter, leaning further back, between the main feathers
    for (let a = -70; a <= 70; a += 20) feather(a, 17, 44 + Math.abs(a) * 0.15, 2.4);
    // main row: long, fanned wide, edges spread back
    for (let a = -80; a <= 80; a += 20) feather(a, 24 - Math.abs(a) * 0.05, 26 + Math.abs(a) * 0.18, 3.1);
  }
  V.ellipsoid(cx, 20 + oy, 13, 11, 10, 13.5, 1);                    // body
  V.ellipsoid(cx, 21 + oy, 30, 8.6, 8.6, 8.8, 1);                   // head
  V.paint((x, y, z, m) => (m === 1 && y >= 24 + oy && ((x - cx) / 7.2) ** 2 + ((z - 10) / 9) ** 2 < 1 ? 2 : 0)); // belly
  V.ellipsoid(cx - 11.3, 18.5 + oy, 13, 2.6, 6.5, 8.5, 6);          // wings
  V.ellipsoid(cx + 11.3, 18.5 + oy, 13, 2.6, 6.5, 8.5, 6);
  V.box(22, 24 + oy, 0, 25, 29 + oy, 1, 4); V.box(30, 24 + oy, 0, 33, 29 + oy, 1, 4); // feet
  V.box(26, 28 + oy, 27, 29, 30 + oy, 29, 4); V.box(27, 31 + oy, 27, 28, 31 + oy, 28, 4); // beak
  V.paint((x, y, z, m) => (m === 1 && y >= 25 + oy && (Math.hypot(x - (cx - 3.5), z - 32.5) <= 1.6 || Math.hypot(x - (cx + 3.5), z - 32.5) <= 1.6) ? 5 : 0)); // eyes
  const top = young ? 39 : 44, hat = hatOn(wear);
  for (let z = 35; z <= top && !hat; z++) {                             // crest stalks, 2px wide
    V.box(27, 20 + oy, z, 28, 21 + oy, z, 1);
    const off = Math.round((z - 35) * 0.45);
    if (young) continue;
    V.box(23 - off, 20 + oy, z, 24 - off, 21 + oy, z, 1);
    V.box(31 + off, 20 + oy, z, 32 + off, 21 + oy, z, 1);
  }
  if (!hat) V.ellipsoid(cx, 20.5 + oy, top + 2.5, 2.4, 2.4, 2.4, 2);
  if (!young && !hat) {
    V.ellipsoid(cx - 6.9, 20.5 + oy, 45.6, 2.4, 2.4, 2.4, 2);
    V.ellipsoid(cx + 6.9, 20.5 + oy, 45.6, 2.4, 2.4, 2.4, 2);
  }
  dress(V, wear, { cx, hy: 21 + oy, hz: 30, hr: 8.6, hrz: 8.8, ny: 20 + oy, nz: 23, nrx: 7.6, nry: 7, hang: 8, ez: 32.5, ex: 3.5, er: 2.3, fy: 32, arm: 6, tz: 37, cr: 5.8, bz: 18, by: 33, bw: 4, bcy: 20 + oy, bcz: 13, brx: 11, bry: 10, brz: 13.5, wz: 11, hem: 3 });
  return bake(V, all(bareFace(wear) && face(cx, 24.5 + oy, 32.6, 3.5, 1.75, 5.6, 29.6, 1.1), wingRows(16, 1.8), fluff(cx, [5.5, 8.5, 11.5], 2.6)));
}

// Stage 1: an egg with blue speckles in a little nest.
function egg(wear = NO_WEAR) {
  const V = Vol(30, 30, 40), cx = 14.5, cy = 14.5, cz = 15.5, rz = 13;
  V.fill((x, y, z) => {
    const t = (z - cz) / rz; if (Math.abs(t) > 1) return 0;
    const r = 9.4 * Math.sqrt(1 - t * t) * (1 - 0.13 * t);
    return Math.hypot(x - cx, y - cy) <= r ? 12 : 0;
  });
  V.paint((x, y, z, m) => (m === 12 && Math.sin(x * 1.9 + z * 0.7) + Math.sin(y * 1.7 - z * 1.1) + Math.sin(z * 2.3 + x * 0.5) > 2.2 ? 2 : 0)); // speckles
  V.fill((x, y, z) => {                                         // nest: a ring of twigs
    const R = Math.hypot(x - cx, y - cy), d = Math.hypot(R - 9.6, z - 3.2);
    if (d > 2.6) return 0;
    return Math.floor((Math.atan2(y - cy, x - cx) + Math.PI) * 4 + z) % 3 ? 8 : 7;
  });
  dress(V, wear, { cx, hy: cy, hz: 17, hr: 9.3, hrz: 11.4, ny: cy, nz: 11, nrx: 9.2, nry: 9.2, hang: 4, ez: 20, ex: 3.3, er: 2, fy: 21.5, arm: 5, gm: 9, tz: 25.5, cr: 5, bz: 12, by: 23, bw: 3, bcy: cy, bcz: 15.5, brx: 9.4, bry: 9.4, brz: 13, wz: 12, hem: 6.5, gt: 17 });
  return bake(V);
}

// Stage 2: a round chick sitting in the bottom half of its shell.
function chick(wear = NO_WEAR) {
  const V = Vol(32, 32, 40), cx = 15.5, cy = 15.5;
  V.ellipsoid(cx, cy, 12.5, 8.6, 8.2, 8, 1);                    // body
  V.ellipsoid(cx, cy + 0.5, 22.5, 6.6, 6.6, 6.3, 1);            // head
  V.paint((x, y, z, m) => (m === 1 && y >= cy + 4 && z < 18 && ((x - cx) / 5.4) ** 2 + ((z - 12) / 5.5) ** 2 < 1 ? 2 : 0)); // fluffy belly
  V.ellipsoid(cx - 8.4, cy - 0.5, 13, 1.8, 4, 4.6, 6);          // stubby wings
  V.ellipsoid(cx + 8.4, cy - 0.5, 13, 1.8, 4, 4.6, 6);
  V.box(Math.floor(cx) - 1, Math.round(cy + 6.6), 21, Math.ceil(cx) + 1, Math.round(cy + 7.6), 22, 4); // beak
  V.paint((x, y, z, m) => (m === 1 && y >= cy + 5 && (Math.hypot(x - (cx - 2.6), z - 24.2) <= 1.1 || Math.hypot(x - (cx + 2.6), z - 24.2) <= 1.1) ? 5 : 0)); // eyes
  if (!hatOn(wear)) {
    for (let z = 28; z <= 30; z++) V.box(15, Math.round(cy), z, 16, Math.round(cy) + 1, z, 1); // one tuft
    V.ellipsoid(cx, cy + 0.5, 31.5, 1.6, 1.6, 1.6, 2);
  }
  V.fill((x, y, z) => {                                         // bottom half of the shell, jagged rim
    const r = Math.hypot(x - cx, y - cy, (z - 10) * 1.1);
    if (r > 10.6 || r < 9.4) return 0;
    const ang = Math.atan2(y - cy, x - cx);
    const rim = 7 + 2 * Math.abs(((ang * 7 / Math.PI) % 2 + 2) % 2 - 1);
    return z <= rim ? 12 : 0;
  });
  dress(V, wear, { cx, hy: cy + 0.5, hz: 22.5, hr: 6.6, hrz: 6.3, bcy: cy, bcz: 12.5, brx: 8.6, bry: 8.2, brz: 8, ny: cy, nz: 18, nrx: 6.2, nry: 5.8, hang: 5, ez: 24.2, ex: 2.6, er: 1.7, fy: 21, arm: 4, tz: 27.5, cr: 4.4, bz: 14.5, by: 23, bw: 3, wz: 11.5, hem: 5 });
  return bake(V, all(bareFace(wear) && face(cx, cy + 4.5, 24.3, 2.6, 1.3, 4.1, 22.4, 0.85), wingRows(15, 1.5), fluff(cx, [9.5, 12], 2.2)));
}

function coin() {
  const V = Vol(32, 12, 32), cx = 15.5, cz = 16;
  const glyph = [
    ".#####...",
    ".##..##..",
    ".##..##..",
    "#########",
    ".##..##..",
    "#########",
    ".#####...",
    ".##......",
    ".##......",
    ".##......",
    ".##......",
  ];
  V.fill((x, y, z) => {
    const r = Math.hypot(x - cx, z - cz);
    if (r > 14.6) return 0;
    if (r > 12.4) return y >= 3 && y <= 8 ? 8 : 0;           // raised rim
    return y >= 4 && y <= 7 ? 7 : 0;                          // face
  });
  // raised peso sign on both faces (mirrored on the back)
  glyph.forEach((row, gr) => [...row].forEach((c, gc) => {
    if (c !== "#") return;
    const z = Math.round(cz + 5 - gr), xf = Math.round(cx - 4 + gc), xb = Math.round(cx + 4 - gc);
    V.set(xf, 8, z, 8); V.set(xb, 3, z, 8);
  }));
  return bake(V);
}

function wallet() {
  const V = Vol(36, 18, 28);
  const round = (x, z, x0, x1, z0, z1, r) => {
    const qx = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0;
    const qz = z < z0 + r ? z0 + r - z : z > z1 - r ? z - (z1 - r) : 0;
    return qx * qx + qz * qz <= r * r;
  };
  // cards peeking out of the top
  V.box(7, 9, 18, 18, 10, 25, 2);
  V.box(16, 7, 18, 27, 8, 24, 10);
  V.fill((x, y, z) => (x >= 3 && x <= 32 && y >= 5 && y <= 12 && z >= 1 && z <= 20 && round(x, z, 3, 32, 1, 20, 3) ? 1 : 0)); // body
  V.fill((x, y, z) => (x >= 3 && x <= 32 && y >= 13 && y <= 14 && z >= 9 && z <= 20 && round(x, z, 3, 32, 9, 20, 3) ? 6 : 0)); // flap
  // stitching on the back face and the flap edge
  V.paint((x, y, z, m) => {
    if (m === 1 && y === 5 && (x + z) % 2 === 0 && (x === 5 || x === 30 || z === 3 || z === 18) && x >= 5 && x <= 30 && z >= 3 && z <= 18) return 2;
    if (m === 6 && y === 14 && (x + z) % 2 === 0 && z === 11 && x >= 6 && x <= 29) return 2;
    return 0;
  });
  V.box(16, 15, 10, 19, 15, 13, 4);                            // clasp
  return bake(V);
}

function chest() {
  const V = Vol(36, 26, 30);
  V.box(3, 3, 1, 32, 22, 13, 9);                               // base
  V.fill((x, y, z) => (x >= 3 && x <= 32 && z >= 14 && ((y - 12.5) / 9.6) ** 2 + ((z - 14) / 9) ** 2 <= 1 ? 9 : 0)); // curved lid
  V.paint((x, y, z, m) => {
    if (x === 7 || x === 8 || x === 27 || x === 28) return 7; // metal bands
    if (z <= 2 || z === 13 || z === 14) return 8;             // trims
    return 0;
  });
  V.box(16, 23, 9, 19, 23, 16, 7);                             // lock plate
  V.box(17, 23, 11, 18, 23, 13, 5);                            // keyhole
  return bake(V);
}

function piggy() {
  const V = Vol(40, 32, 36), cx = 19.5;
  for (const [x, y] of [[11, 9], [28, 9], [11, 21], [28, 21]]) V.box(x - 2, y - 2, 0, x + 1, y + 1, 6, 11); // legs
  V.ellipsoid(cx, 15, 14, 14, 11.5, 10, 11);                    // body
  V.ellipsoid(cx, 26.5, 13, 3.8, 2.2, 3.2, 11);                 // snout
  V.ellipsoid(13, 19, 23, 2.6, 1.6, 3.2, 11);                   // ears
  V.ellipsoid(26, 19, 23, 2.6, 1.6, 3.2, 11);
  V.ellipsoid(cx, 3.2, 17, 1.6, 1.6, 1.6, 11);                  // tail
  V.paint((x, y, z, m) => {
    if (V.get(x, y + 1, z)) return 0;                           // front surface only
    if (m === 11 && y >= 27 && (Math.hypot(x - 18, z - 13) <= 0.8 || Math.hypot(x - 21, z - 13) <= 0.8)) return 5; // nostrils
    if (m === 11 && y >= 21 && (Math.hypot(x - 14.5, z - 18) <= 1.3 || Math.hypot(x - 24.5, z - 18) <= 1.3)) return 5; // eyes
    return 0;
  });
  V.box(16, 13, 22, 23, 14, 24, 5);                             // coin slot
  V.fill((x, y, z) => (y >= 13 && y <= 14 && Math.hypot(x - cx, z - 30) <= 3.2 ? (Math.hypot(x - cx, z - 30) > 2.3 ? 8 : 7) : 0)); // coin going in
  return bake(V);
}

function card() {
  const V = Vol(36, 9, 28);
  const round = (x, z, x0, x1, z0, z1, r) => {
    const qx = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0;
    const qz = z < z0 + r ? z0 + r - z : z > z1 - r ? z - (z1 - r) : 0;
    return qx * qx + qz * qz <= r * r;
  };
  V.fill((x, y, z) => (x >= 3 && x <= 32 && z >= 3 && z <= 23 && y >= 3 && y <= 5 && round(x, z, 3, 32, 3, 23, 3) ? 10 : 0)); // card body
  V.paint((x, y, z, m) => {
    if (y === 5 && z === 9 && x >= 7 && x <= 28 && (x - 7) % 6 !== 4 && (x - 7) % 6 !== 5 && x % 2 === 1) return 2; // card number dots
    if (y === 3 && z >= 17 && z <= 19) return 5;                // magnetic stripe on the back
    if (y === 5 && Math.hypot(x - 26, z - 18.5) <= 2.3) return 4; // two-ring mark
    if (y === 5 && Math.hypot(x - 29, z - 18.5) <= 2.3) return 7;
    return 0;
  });
  V.box(7, 6, 14, 11, 6, 18, 7);                                // chip, raised
  V.box(9, 6, 14, 9, 6, 18, 8); V.box(7, 6, 16, 11, 6, 16, 8);
  return bake(V);
}

function growth() {
  const V = Vol(34, 26, 42);
  V.box(3, 4, 0, 30, 21, 2, 9);                                 // base
  V.box(6, 9, 3, 11, 16, 12, 3);                                // bars, rising
  V.box(14, 9, 3, 19, 16, 20, 3);
  V.box(22, 9, 3, 27, 16, 29, 3);
  V.paint((x, y, z, m) => (m === 3 && (z === 12 || z === 20 || z === 29) ? 2 : 0)); // bright caps
  const line = (x0, z0, x1, z1) => { for (let t = 0; t <= 1.0001; t += 0.03) V.ellipsoid(x0 + (x1 - x0) * t, 18.5, z0 + (z1 - z0) * t, 1.4, 1.4, 1.4, 4); };
  const tip = [29, 38], d = [0.78, 0.62];
  line(5, 19, tip[0], tip[1]);                                  // the trend arrow, in front of the bars
  for (const s of [-1, 1]) {                                    // arrow head
    const a = Math.PI * 0.8 * s, c = Math.cos(a), sn = Math.sin(a);
    line(tip[0], tip[1], tip[0] + 6 * (d[0] * c - d[1] * sn), tip[1] + 6 * (d[0] * sn + d[1] * c));
  }
  return bake(V);
}

function shield() {
  const V = Vol(32, 15, 36), cx = 15.5;
  const inside = (x, z, k) => {                                 // flat top, straight sides, curved point
    if (z > 32 - k) return false;
    const u = Math.abs(x - cx);
    if (z >= 17) return u <= 12.5 - k;
    return z >= 1.5 + k && u <= 12.5 * Math.sqrt(Math.max(0, (z - 1.5) / 15.5)) - k;
  };
  V.fill((x, y, z) => {
    if (!inside(x, z, 0)) return 0;
    if (!inside(x, z, 2.2)) return y >= 4 && y <= 10 ? 7 : 0;   // gold rim
    return y >= 5 && y <= 9 ? 1 : 0;                            // blue face
  });
  const tick = (x0, z0, x1, z1) => { for (let t = 0; t <= 1.0001; t += 0.04) V.ellipsoid(x0 + (x1 - x0) * t, 10.5, z0 + (z1 - z0) * t, 1.7, 1.2, 1.7, 3); };
  tick(9, 19, 14, 13); tick(14, 13, 23, 26);                    // raised check mark
  return bake(V);
}

const L = (() => { const l = [-0.55, 0.4, 0.74], m = Math.hypot(...l); return l.map(c => c / m); })();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function renderStack(vol, turn, squash, spacing, frontier, img, BW, BH) {
  const { W, D, H, v, n, top } = vol;
  const data = img.data; data.fill(0);
  const c = Math.cos(turn), s = Math.sin(turn);
  const S = Math.ceil(Math.hypot(W, D)) + 2;
  const cx = (BW - 1) / 2;
  const cy0 = BH - 6 - (S * squash) / 2;
  const ox = (W - 1) / 2, oy = (D - 1) / 2;
  const halfW = S / 2, halfH = (S * squash) / 2;
  // dithered ground shadow (binary alpha, Bayer 4x4 edge)
  const rx = Math.max(W, D) * 0.42, ry = rx * squash * 0.9;
  for (let sy = Math.floor(cy0 - ry); sy <= Math.ceil(cy0 + ry); sy++) for (let sx = Math.floor(cx - rx); sx <= Math.ceil(cx + rx); sx++) {
    if (sx < 0 || sy < 0 || sx >= BW || sy >= BH) continue;
    const d = ((sx - cx) / rx) ** 2 + ((sy - cy0) / ry) ** 2;
    if (d > 1) continue;
    if ((1 - d) * 1.6 * 16 < BAYER[(sy & 3) * 4 + (sx & 3)] + 1) continue;
    const p = (sy * BW + sx) * 4; data[p] = 6; data[p + 1] = 10; data[p + 2] = 16; data[p + 3] = 150;
  }
  const zMax = Math.min(H, frontier);
  for (let z = 0; z < zMax; z++) {
    const rz = vol.reach ? vol.reach[z] : halfW;
    if (rz < 0) continue;                                         // empty slice
    const lift = z * spacing;
    const yMid = cy0 - lift;
    const hw = Math.min(halfW, rz), hh = Math.min(halfH, rz * squash);
    const y0 = Math.max(0, Math.floor(yMid - hh)), y1 = Math.min(BH - 1, Math.ceil(yMid + hh));
    const x0 = Math.max(0, Math.floor(cx - hw)), x1 = Math.min(BW - 1, Math.ceil(cx + hw));
    const zOff = z * D;
    for (let sy = y0; sy <= y1; sy++) {
      const wy = (sy - yMid) / squash;
      for (let sx = x0; sx <= x1; sx++) {
        const wx = sx - cx;
        const ix = Math.round(wx * c + wy * s + ox), iy = Math.round(-wx * s + wy * c + oy);
        if (ix < 0 || iy < 0 || ix >= W || iy >= D) continue;
        const i = (zOff + iy) * W + ix, m = v[i];
        if (!m) continue;
        const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
        const rnx = nx * c - ny * s, rny = nx * s + ny * c;
        const d = rnx * L[0] + rny * L[1] + nz * L[2];
        let t = d > 0.62 ? 4 : d > 0.25 ? 3 : d > -0.12 ? 2 : d > -0.45 ? 1 : 0;
        if (z < 2 * RES && t > 0) t--;
        const col = RAMPS[m][t];
        const p = (sy * BW + sx) * 4;
        data[p] = col[0]; data[p + 1] = col[1]; data[p + 2] = col[2]; data[p + 3] = 255;
      }
    }
  }
  // A dark outline around the finished stack (shadow pixels excluded), RES - 1 pixels thick so it
  // stays as bold as on the original coarse models.
  const solid = new Uint8Array(BW * BH);
  for (let i = 0; i < BW * BH; i++) solid[i] = data[i * 4 + 3] === 255 ? 1 : 0;
  for (let pass = 0; pass < Math.max(1, RES - 1); pass++) {
    const next = solid.slice();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const i = y * BW + x; if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < BW - 1 && solid[i + 1]) || (y > 0 && solid[i - BW]) || (y < BH - 1 && solid[i + BW])) {
        const p = i * 4; data[p] = OUTLINE[0]; data[p + 1] = OUTLINE[1]; data[p + 2] = OUTLINE[2]; data[p + 3] = 255;
        next[i] = 1;
      }
    }
    solid.set(next);
  }
}

// Locked trophies: keep only a faint trace of the shading, in Fico's slate, so the shape reads but not the colors.
function silhouette(d) {
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    d[i] = 34 + l * 22; d[i + 1] = 42 + l * 24; d[i + 2] = 58 + l * 28;
  }
}


const BUILDERS = {
  egg: (w) => egg(w), chick: (w) => chick(w), young: (w) => peacock("young", w), peacock: (w) => peacock("adult", w),
  coin: () => coin(), wallet: () => wallet(), chest: () => chest(), piggy: () => piggy(), card: () => card(), growth: () => growth(), shield: () => shield(),
};
const built = new Map();

/** A baked voxel volume for a piece. Cached per piece and outfit, since baking takes a few ms. */
export function buildPiece(id: string, wear: string[] = []): any {
  const key = id + "|" + [...wear].sort().join(",");
  let vol = built.get(key);
  if (!vol) {
    vol = BUILDERS[id](new Set(wear));
    built.set(key, vol);
    if (built.size > 40) built.delete(built.keys().next().value);
  }
  return vol;
}

export { renderStack, silhouette };
