import { useCallback, useEffect, useRef, useState } from 'react'
import * as T from '../../lib/timers'
import { ringOnce, unlockAudio } from './alarm'

interface SessionClock {
  startedAt?: number
  elapsedBeforeMs: number
}

type WakeLockSentinelLike = { release: () => Promise<void> }

function toggled(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set)
  if (!next.delete(id)) next.add(id)
  return next
}

/**
 * Zustand einer Koch-Sitzung: Gesamtuhr (wandernde Zeitlinie), erledigte Schritte,
 * abgehakte Zutaten und beliebig viele parallele Schritt-Timer mit Ton/Vibration.
 */
export function useCookSession() {
  const [now, setNow] = useState(() => Date.now())
  const [clock, setClock] = useState<SessionClock>({ elapsedBeforeMs: 0 })
  const [timers, setTimers] = useState<T.TimerMap>({})
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  const [gathered, setGathered] = useState<ReadonlySet<string>>(new Set())
  const wakeLock = useRef<WakeLockSentinelLike | null>(null)

  const clockRunning = clock.startedAt !== undefined
  const anyTimerRunning = Object.values(timers).some(T.isRunning)
  const ringing = Object.entries(timers).filter(([, t]) => T.isRinging(t, now)).map(([id]) => id)

  // Ticker nur, wenn etwas läuft
  useEffect(() => {
    if (!clockRunning && !anyTimerRunning) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [clockRunning, anyTimerRunning])

  // Alarm wiederholen, solange ein Timer klingelt
  const ringingKey = ringing.join(',')
  useEffect(() => {
    if (!ringingKey) return
    ringOnce()
    const id = window.setInterval(ringOnce, 2500)
    return () => window.clearInterval(id)
  }, [ringingKey])

  // Bildschirm wach halten, solange gekocht wird
  const active = clockRunning || anyTimerRunning
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }
    if (!active || !nav.wakeLock) return
    let cancelled = false
    nav.wakeLock.request('screen').then(
      (lock) => (cancelled ? void lock.release() : (wakeLock.current = lock)),
      () => undefined,
    )
    return () => {
      cancelled = true
      void wakeLock.current?.release().catch(() => undefined)
      wakeLock.current = null
    }
  }, [active])

  const elapsedMinutes = (clock.elapsedBeforeMs + (clock.startedAt !== undefined ? now - clock.startedAt : 0)) / 60_000

  const startClock = useCallback(() => {
    unlockAudio()
    const t = Date.now()
    setNow(t)
    setClock((c) => (c.startedAt !== undefined ? c : { ...c, startedAt: t }))
  }, [])
  const pauseClock = useCallback(() => {
    const t = Date.now()
    setClock((c) => (c.startedAt === undefined ? c : { elapsedBeforeMs: c.elapsedBeforeMs + t - c.startedAt }))
  }, [])
  const resetSession = useCallback(() => {
    setClock({ elapsedBeforeMs: 0 })
    setTimers({})
    setDone(new Set())
    setGathered(new Set())
  }, [])

  const updateTimer = useCallback((id: string, fn: (t: T.StepTimer | undefined, now: number) => T.StepTimer | undefined) => {
    const t = Date.now()
    setNow(t)
    setTimers((all) => {
      const next = fn(all[id], t)
      const copy = { ...all }
      if (next) copy[id] = next
      else delete copy[id]
      return copy
    })
  }, [])

  const startTimer = useCallback(
    (id: string, minutes: number) => {
      unlockAudio()
      updateTimer(id, (t, n) => T.start(t ?? T.createTimer(minutes), n))
    },
    [updateTimer],
  )
  const pauseTimer = useCallback((id: string) => updateTimer(id, (t, n) => (t ? T.pause(t, n) : t)), [updateTimer])
  const resetTimer = useCallback((id: string) => updateTimer(id, () => undefined), [updateTimer])
  const acknowledgeTimer = useCallback((id: string) => updateTimer(id, (t, n) => (t ? T.acknowledge(t, n) : t)), [updateTimer])
  const extendTimer = useCallback((id: string, min: number) => updateTimer(id, (t, n) => (t ? T.addMinutes(t, min, n) : t)), [updateTimer])

  const toggleDone = useCallback(
    (id: string) => {
      setDone((d) => toggled(d, id))
      // Erledigt → klingelnden/laufenden Timer beenden
      updateTimer(id, (t, n) => (t ? T.acknowledge(t, n) : t))
    },
    [updateTimer],
  )

  const toggleGathered = useCallback((key: string) => setGathered((g) => toggled(g, key)), [])

  return {
    now,
    elapsedMinutes,
    clockRunning,
    started: clockRunning || clock.elapsedBeforeMs > 0,
    timers,
    ringing,
    done,
    gathered,
    startClock,
    pauseClock,
    resetSession,
    startTimer,
    pauseTimer,
    resetTimer,
    acknowledgeTimer,
    extendTimer,
    toggleDone,
    toggleGathered,
  }
}

export type CookSession = ReturnType<typeof useCookSession>
