'use client'

// The other players on the Map: goes online in the land the pet is in, tells the others where it walks,
// and walks their pets here. Offline or without the server the Map works as before, alone.

import { useCallback, useEffect, useRef, useState } from 'react'
import { PHRASES, SEND_MS, leaveWorld, openWorld, type Look, type Player, type WorldLink, type WorldMessage } from '@/queries/user/world/live-world'
import { STEP, pathTo, type Dir, type Spot } from '@/utils/world'
import type { Land } from '@/utils/page-scenes'

/** How often to say "still here" and read the room again. */
const LOOK_MS = 20_000
const SAY_MS = 4000
/** Further away than this, a pet just appears where it is. */
const FAR = 14

export interface Other extends Player {
  x: number
  y: number
  dir: Dir
  says?: string
}
interface Walker {
  x: number
  y: number
  dir: Dir
  route: Dir[]
  /** Which way it looks once it is there. */
  end: Dir
  says?: string
  until?: number
}

export type LiveStatus = 'off' | 'connecting' | 'on' | 'lost'

/** `handedOff`: another device of this account took the Map, so this one goes quiet without taking it off the Map. */
export function useLiveWorld({ on, spot, stepMs, handedOff = false }: { on: boolean; spot: Spot; stepMs: number; handedOff?: boolean }) {
  const [status, setStatus] = useState<LiveStatus>('off')
  const [others, setOthers] = useState<Other[]>([])
  const [parties, setParties] = useState<Look['parties']>([])
  const [mySay, setMySay] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const link = useRef<WorldLink | null>(null)
  const here = useRef(spot)
  here.current = spot
  const company = useRef(false)
  const land = spot.land
  const passed = useRef(handedOff)
  passed.current = handedOff

  // Only while the app is on screen: a phone in a pocket is not on the Map.
  const [awake, setAwake] = useState(true)
  useEffect(() => {
    const see = () => setAwake(document.visibilityState === 'visible')
    see()
    document.addEventListener('visibilitychange', see)
    return () => document.removeEventListener('visibilitychange', see)
  }, [])
  const live = on && awake && !handedOff

  useEffect(() => {
    if (!live) return
    let stop = false
    let mine: WorldLink | null = null
    let again = 0
    let soon = 0
    const cards = new Map<string, Player>()
    const walkers = new Map<string, Walker>()
    setStatus('connecting')

    const show = () =>
      setOthers([...walkers].flatMap(([k, w]) => (cards.has(k) ? [{ ...cards.get(k)!, x: w.x, y: w.y, dir: w.dir, says: w.says }] : [])))
    const look = () =>
      mine
        ?.look()
        .then((r) => {
          if (stop) return
          cards.clear()
          r.players.forEach((p) => cards.set(p.key, p))
          for (const k of walkers.keys()) if (!cards.has(k)) walkers.delete(k)
          company.current = cards.size > 0
          setParties(r.parties)
          show()
        })
        .catch(() => !stop && down())
    /** A new face or a new party: read the room, but not once per message. */
    const lookSoon = () => {
      if (!soon) soon = window.setTimeout(() => ((soon = 0), look()), 800 + Math.random() * 700)
    }
    const down = () => {
      if (stop || again) return
      setStatus('lost')
      setOthers([])
      again = window.setTimeout(() => setRetry((n) => n + 1), 5000)
    }

    const hear = (m: WorldMessage) => {
      if (stop) return
      if (m.type === 'party') return lookSoon()
      if (!cards.has(m.k)) lookSoon()
      const w = walkers.get(m.k)
      if (m.type === 'say') {
        if (w) {
          Object.assign(w, { says: PHRASES[m.n], until: Date.now() + SAY_MS })
          show()
        }
        return
      }
      company.current = true
      // Someone just arrived: tell them where I stand.
      if (m.type === 'hi') window.setTimeout(() => !stop && tell('at'), Math.random() * 400)
      const path = w ? pathTo({ land, x: w.x, y: w.y, dir: w.dir }, m.x, m.y) : null
      if (w && path && path.length <= FAR) Object.assign(w, { route: path, end: m.d })
      else walkers.set(m.k, { x: m.x, y: m.y, dir: m.d, route: [], end: m.d, says: w?.says, until: w?.until })
      show()
    }
    const tell = (type: 'at' | 'hi') => mine?.send({ type, k: mine.key, x: here.current.x, y: here.current.y, d: here.current.dir })

    // Off in the season land (WorldPage), so land is one of the four here.
    openWorld(land as Land, hear, down)
      .then((l) => {
        if (stop) return l.close()
        mine = link.current = l
        setStatus('on')
        tell('hi')
        look()
      })
      .catch((e) => {
        console.warn('[world] could not go online', e?.message ?? e)
        down()
      })

    const walk = window.setInterval(() => {
      let moved = false
      for (const w of walkers.values()) {
        const d = w.route.shift()
        if (d) Object.assign(w, { x: w.x + STEP[d][0], y: w.y + STEP[d][1], dir: d })
        else if (w.dir !== w.end) w.dir = w.end
        else if (!w.until || w.until > Date.now()) continue
        if (w.until && w.until <= Date.now()) Object.assign(w, { says: undefined, until: undefined })
        moved = true
      }
      if (moved) show()
    }, stepMs)
    const beat = window.setInterval(() => {
      look()
      if (company.current) tell('at')
    }, LOOK_MS)

    return () => {
      stop = true
      clearInterval(walk)
      clearInterval(beat)
      clearTimeout(again)
      clearTimeout(soon)
      mine?.close()
      link.current = null
      company.current = false
      setOthers([])
      setParties([])
      setStatus('off')
    }
  }, [live, land, stepMs, retry])

  // Off the Map altogether (not just into the next land): gone for the others at once.
  useEffect(() => {
    if (!live) return
    // Handed to another device: that one is on the Map now under the same account, so don't take it off.
    return () => void (passed.current || leaveWorld().catch(() => undefined))
  }, [live])

  // Where I am, at most once every SEND_MS, and only when someone is there to see it.
  const sent = useRef(0)
  const sending = useRef(0)
  useEffect(() => {
    if (status !== 'on' || sending.current) return
    sending.current = window.setTimeout(() => {
      sending.current = 0
      sent.current = Date.now()
      const l = link.current
      const s = here.current
      if (l && company.current) l.send({ type: 'at', k: l.key, x: s.x, y: s.y, d: s.dir })
    }, Math.max(0, sent.current + SEND_MS - Date.now()))
  }, [spot, status])
  useEffect(
    () => () => {
      clearTimeout(sending.current)
      sending.current = 0
    },
    []
  )

  useEffect(() => {
    if (!mySay) return
    const t = window.setTimeout(() => setMySay(null), SAY_MS)
    return () => clearTimeout(t)
  }, [mySay])
  const say = useCallback((n: number) => {
    setMySay(PHRASES[n])
    if (link.current) link.current.send({ type: 'say', k: link.current.key, n })
  }, [])
  /** Tell the room a party changed, so its flag shows at once. */
  const partyNews = useCallback(() => link.current?.send({ type: 'party' }), [])

  return { status, others, parties, say, mySay, partyNews }
}
