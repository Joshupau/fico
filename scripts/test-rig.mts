// Bones for the voxel pet and mounts (lib/pixel-fico/rig.ts). Run: npx tsx scripts/test-rig.mts
import { buildPiece } from '../lib/pixel-fico/engine'
import { FRAMES, posed, poseAt, type PoseName } from '../lib/pixel-fico/rig'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const filled = (v: Uint8Array) => v.reduce((n, m) => n + (m ? 1 : 0), 0)

const looks: [string, string[]][] = [
  ['egg', []], ['chick', []], ['young', []], ['peacock', []], ['peacock', ['tophat', 'scarf', 'cape']],
  ['peacock', ['ride:pony']], ['peacock', ['ride:boar']], ['peacock', ['ride:moose']], ['peacock', ['ride:car']], ['peacock', ['ride:moto']], ['peacock', ['ride:sleigh']], ['chick', ['ride:jeep']], ['mount', ['ride:stag']],
]
for (const [piece, wear] of looks) {
  const vol = buildPiece(piece, wear)
  const name = `${piece}${wear.length ? ` (${wear.join(',')})` : ''}`
  check(`${name} has a rig with bones`, !!vol.rig && vol.rig.bones.length > 1, vol.rig?.bones.length)
  const bones = new Set(vol.rig.bones.map((b: { name: string }) => b.name))
  const want = piece === 'egg' ? ['egg'] : piece === 'chick' && !wear.length ? ['head', 'wingL', 'wingR'] : piece === 'mount' ? ['legFL', 'mhead'] : wear.some((w) => /ride:(car|moto|sleigh|jeep)/.test(w)) ? ['wheels', 'r:head'] : wear.some((w) => w.startsWith('ride:')) ? ['legFL', 'legBR', 'mhead', 'mtail', 'r:head', 'r:tail'] : ['footL', 'footR', 'head', 'tail', 'wingL', 'wingR']
  check(`${name} names its parts`, want.every((b) => bones.has(b)), [...bones])
  const n = filled(vol.v)
  // Every pose keeps the model whole: nothing lost, nothing much added.
  // (Battle poses push parts into each other a little, and are only used without a mount.)
  const riding = wear.some((w) => w.startsWith('ride:')) || piece === 'mount'
  for (const pose of Object.keys(FRAMES) as PoseName[]) {
    if (riding && (pose === 'attack' || pose === 'hurt')) continue
    const slack = pose === 'idle' || pose === 'walk' ? 0.03 : 0.06
    for (let f = 0; f < FRAMES[pose]; f++) {
      const p = posed(vol, poseAt(pose, f, vol.rigScale ?? 1))
      const m = filled(p.v)
      check(`${name} ${pose} ${f} keeps its voxels`, m >= n * (1 - slack) && m <= n * (1 + slack), { n, m })
    }
  }
  // At rest (idle frame 0 and no moves at all) it is exactly the model as drawn.
  const rest = posed(vol, {})
  const [x0, y0, z0, CW, CD] = rest.crop
  let same = true
  for (let i = 0; i < vol.v.length && same; i++) {
    if (!vol.v[i]) continue
    const z = Math.floor(i / (vol.W * vol.D)), r = i - z * vol.W * vol.D, y = Math.floor(r / vol.W), x = r - y * vol.W
    same = rest.v[((z - z0) * CD + (y - y0)) * CW + (x - x0)] === vol.v[i]
  }
  check(`${name} at rest is unchanged`, same && filled(rest.v) === n)
}
// A step moves the feet and the walk is not the same as standing.
const pet = buildPiece('peacock', [])
const a = posed(pet, poseAt('walk', 0)), b = posed(pet, poseAt('walk', 2))
check('left and right steps differ', a.v.length !== b.v.length || a.v.some((m: number, i: number) => m !== b.v[i]))
const blink = posed(pet, {}, true)
check('a blink shuts the eyes', !blink.v.includes(5) && pet.v.includes(5))

console.log(failures ? `\n${failures} failed` : '\nall rig checks passed')
if (failures) process.exit(1)
