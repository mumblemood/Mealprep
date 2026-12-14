import { describe, expect, it } from 'vitest'
import { acknowledge, addMinutes, createTimer, formatClock, isRinging, pause, remainingMs, start } from './timers'

describe('Schritt-Timer', () => {
  it('läuft, pausiert und läuft weiter', () => {
    let t = createTimer(2)
    t = start(t, 0)
    expect(remainingMs(t, 30_000)).toBe(90_000)
    t = pause(t, 30_000)
    expect(remainingMs(t, 999_000)).toBe(90_000)
    t = start(t, 100_000)
    expect(remainingMs(t, 160_000)).toBe(30_000)
  })

  it('klingelt nach Ablauf bis zur Quittierung', () => {
    let t = start(createTimer(1), 0)
    expect(isRinging(t, 59_000)).toBe(false)
    expect(isRinging(t, 61_000)).toBe(true)
    t = acknowledge(t, 61_000)
    expect(isRinging(t, 70_000)).toBe(false)
  })

  it('verlängert und setzt den Alarm zurück', () => {
    let t = acknowledge(start(createTimer(1), 0), 61_000)
    t = addMinutes(t, 1, 61_000)
    expect(remainingMs(t, 61_000)).toBe(59_000)
    expect(t.alarmAcknowledged).toBe(false)
  })

  it('formatiert Restzeit und Überzeit', () => {
    expect(formatClock(90_000)).toBe('1:30')
    expect(formatClock(500)).toBe('0:01')
    expect(formatClock(-65_000)).toBe('+1:05')
  })
})
