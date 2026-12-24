// Walkable rooms (Den, Stable): walking, the door, facing the keeper and the beds. Run: npx tsx scripts/test-rooms.mts
import { DOOR, ROOM_H, ROOM_START, ROOM_THINGS, ROOM_W, roomFacing, roomPath, roomStep, roomTile, type RoomSpot } from '../utils/rooms'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}
const walk = (at: RoomSpot, dirs: string[]) => dirs.reduce((s, d) => roomStep(s, d as 'up').to, at)

check('the door is in the bottom wall', roomTile(DOOR.x, DOOR.y) === 'D' && DOOR.y === ROOM_H - 1)
check('the pet starts inside, facing in', roomTile(ROOM_START.x, ROOM_START.y) === '.' && ROOM_START.dir === 'up')
check('stepping onto the door leaves', roomStep(ROOM_START, 'down').type === 'leave')
check('walls stop the pet', roomStep({ x: 1, y: 2, dir: 'up' }, 'left').type === 'bump' && roomStep({ x: 1, y: 2, dir: 'left' }, 'up').type === 'bump')
check('things are solid', ROOM_THINGS.every((t) => roomStep({ x: t.x, y: t.y + t.h, dir: 'down' }, 'up').type === 'bump'))
check('next to the door and facing down shows the door', roomFacing({ ...ROOM_START, dir: 'down' }) === 'door')
for (const t of ROOM_THINGS) {
  const path = roomPath(ROOM_START, t.x, t.y)
  const end = path && walk(ROOM_START, path)
  check(`a tap on the ${t.id} walks up to it and faces it`, !!end && roomFacing(end) === t.id, { path, end })
}
check('a tap never walks out of the door', roomPath(ROOM_START, DOOR.x, DOOR.y) === null)
check('every floor tile can be reached', Array.from({ length: ROOM_H }, (_, y) => Array.from({ length: ROOM_W }, (_, x) => [x, y])).flat().every(([x, y]) => roomTile(x, y) !== '.' || ROOM_THINGS.some((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) || roomPath(ROOM_START, x, y) !== null))

if (failures) {
  console.log(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nall room checks passed')
