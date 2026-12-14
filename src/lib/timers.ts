/** Zustand eines Schritt-Timers. Zeiten in Millisekunden (epoch). */
export interface StepTimer {
  durationMs: number
  /** Gesetzt, solange der Timer läuft. */
  startedAt?: number
  /** Bereits verstrichene Zeit aus früheren Laufphasen (Pause). */
  elapsedBeforeMs: number
  /** Klingelt bereits / wurde quittiert. */
  alarmAcknowledged: boolean
}

export type TimerMap = Record<string, StepTimer>

export function createTimer(durationMinutes: number): StepTimer {
  return { durationMs: Math.round(durationMinutes * 60_000), elapsedBeforeMs: 0, alarmAcknowledged: false }
}

export function elapsedMs(t: StepTimer, now: number): number {
  return t.elapsedBeforeMs + (t.startedAt !== undefined ? Math.max(0, now - t.startedAt) : 0)
}

export function remainingMs(t: StepTimer, now: number): number {
  return t.durationMs - elapsedMs(t, now)
}

export const isRunning = (t: StepTimer) => t.startedAt !== undefined
export const isFinished = (t: StepTimer, now: number) => remainingMs(t, now) <= 0
/** Klingelt: abgelaufen und noch nicht quittiert. */
export const isRinging = (t: StepTimer, now: number) => isFinished(t, now) && !t.alarmAcknowledged

export function start(t: StepTimer, now: number): StepTimer {
  return isRunning(t) ? t : { ...t, startedAt: now }
}

export function pause(t: StepTimer, now: number): StepTimer {
  if (!isRunning(t)) return t
  const { startedAt: _s, ...rest } = t
  return { ...rest, elapsedBeforeMs: elapsedMs(t, now) }
}

export function acknowledge(t: StepTimer, now: number): StepTimer {
  return { ...pause(t, now), alarmAcknowledged: true }
}

/** +/- Minuten zur Laufzeit; setzt den Alarm zurück, wenn wieder Zeit übrig ist. */
export function addMinutes(t: StepTimer, minutes: number, now: number): StepTimer {
  const durationMs = Math.max(60_000, t.durationMs + minutes * 60_000)
  const next = { ...t, durationMs }
  return remainingMs(next, now) > 0 ? { ...next, alarmAcknowledged: false } : next
}

/** `mm:ss`, negativ als Überzeit mit `+`. */
export function formatClock(ms: number): string {
  const over = ms < 0
  const total = Math.ceil(Math.abs(ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${over ? '+' : ''}${m}:${String(s).padStart(2, '0')}`
}
