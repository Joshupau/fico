// The sub pet's trail: one step behind the pet. Run: npx tsx scripts/test-trail.mts
import { behind, follow, type At, type Trail } from '../utils/trail'
import { roomCanStand, ROOM_START, roomStep, type RoomSpot } from '../utils/rooms'
import { START, canStand, step, type Dir } from '../utils/world'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const open = () => true
const at = (x: number, y: number, dir: Dir): At => ({ x, y, dir })

check('first drawn: behind the pet', JSON.stringify(behind(at(5, 5, 'down'), open)) === JSON.stringify({ x: 5, y: 4, face: 'right' }))
check('behind a pet facing left is to its right, looking left', JSON.stringify(behind(at(5, 5, 'left'), open)) === JSON.stringify({ x: 6, y: 5, face: 'left' }))
check('a wall behind: the next free side', (() => { const t = behind(at(5, 5, 'down'), (x, y) => !(x === 5 && y === 4)); return !(t.x === 5 && t.y === 4) && Math.abs(t.x - 5) + Math.abs(t.y - 5) === 1 })())
check('boxed in: on the pet', JSON.stringify(behind(at(5, 5, 'down'), () => false)) === JSON.stringify({ x: 5, y: 5, face: 'right' }))

let t: Trail = behind(at(5, 5, 'right'), open)
t = follow(t, at(5, 5, 'right'), at(6, 5, 'right'), open)
check('a step: it takes the tile the pet left', t.x === 5 && t.y === 5 && t.face === 'right')
t = follow(t, at(6, 5, 'right'), at(6, 6, 'down'), open)
check('turning a corner: it follows the path, not a shortcut', t.x === 6 && t.y === 5 && t.face === 'right')
const same = follow(t, at(6, 6, 'down'), at(6, 6, 'left'), open)
check('only turning: it stays', same === t)
t = follow(t, at(6, 6, 'left'), at(5, 6, 'left'), open)
check('walking back left: it turns left', t.x === 6 && t.y === 6 && t.face === 'left')
check('a jump: straight behind again', JSON.stringify(follow(t, at(5, 6, 'left'), at(12, 2, 'up'), open)) === JSON.stringify(behind(at(12, 2, 'up'), open)))

// Walk the real Map and room: the follower is always on a tile the pet can stand on, one step away.
let spot = START
let trail = behind(spot, (x, y) => canStand(spot.land, x, y))
let fine = true
const dirs: Dir[] = ['right', 'right', 'down', 'down', 'left', 'up', 'right', 'right', 'right', 'down', 'down', 'down', 'left', 'left']
for (const d of dirs) {
  const m = step(spot, d, 12)
  if (m.type === 'travel' || m.type === 'closed') break
  const before = spot
  spot = m.to
  trail = follow(trail, before, spot, (x, y) => canStand(spot.land, x, y))
  if (!canStand(spot.land, trail.x, trail.y) || Math.abs(trail.x - spot.x) + Math.abs(trail.y - spot.y) > 1) fine = false
}
check('on the Map it stays on walkable ground, at most one step behind', fine, { spot, trail })
let room: RoomSpot = ROOM_START
let rt = behind(room, roomCanStand)
let inRoom = roomCanStand(rt.x, rt.y)
for (const d of ['up', 'up', 'left', 'left', 'up', 'right', 'right', 'right'] as Dir[]) {
  const m = roomStep(room, d)
  if (m.type === 'leave') break
  const before = room
  room = m.to
  rt = follow(rt, before, room, roomCanStand)
  if (!roomCanStand(rt.x, rt.y)) inRoom = false
}
check('in a room it never stands in a wall', inRoom, { room, rt })

if (failures) {
  console.error(`\n${failures} trail check(s) failed`)
  process.exit(1)
}
console.log('\nall trail checks passed')
