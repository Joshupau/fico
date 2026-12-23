'use client'

// One account walks the Map on one device at a time. Opening the Map says so on the account's own private
// Realtime channel 'me:<account id>' (fico-api migration 0094: only that account may listen or send);
// any other device of the same account that has the Map open hears it and steps off, with a way to take
// it back. The newest device wins. Online only: offline, in the demo, or before 0094 nothing happens.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { myId } from '@/queries/user/friends/live'
import { supabaseServer } from '@/utils/supabase-client'

const enabledBackend = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase'
const demo = () => (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEMO === 'on') || process.env.NEXT_PUBLIC_DEMO_FALLBACK === 'on'

/** This tab, for as long as it is open. */
const DEVICE = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2)

/** `here`: the Map is the page on screen. Returns whether another device took the Map, and a way to take it back. */
export function useOneMapDevice(here: boolean) {
  const [taken, setTaken] = useState(false)
  const channel = useRef<RealtimeChannel | null>(null)

  const claim = useCallback(() => {
    setTaken(false)
    channel.current?.send({ type: 'broadcast', event: 'took', payload: { device: DEVICE } }).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!here || demo() || !enabledBackend()) return
    let stop = false
    let ch: RealtimeChannel | null = null
    ;(async () => {
      const me = await myId()
      if (!me || stop) return
      await supabaseServer.realtime.setAuth()
      if (stop) return
      ch = supabaseServer
        .channel(`me:${me}`, { config: { private: true, broadcast: { self: false } } })
        .on('broadcast', { event: 'took' }, ({ payload }) => {
          if (payload?.device && payload.device !== DEVICE) setTaken(true)
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') ch?.send({ type: 'broadcast', event: 'took', payload: { device: DEVICE } }).catch(() => undefined)
        })
      channel.current = ch
    })().catch(() => undefined)
    return () => {
      stop = true
      channel.current = null
      setTaken(false)
      if (ch) supabaseServer.removeChannel(ch)
    }
  }, [here])

  return { taken, claim }
}
