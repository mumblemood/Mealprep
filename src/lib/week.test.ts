import { describe, expect, it } from 'vitest'
import { isoWeekNumber, startOfWeek, weekDates } from './week'

describe('Wochen-Helfer', () => {
  it('findet den Montag', () => {
    expect(weekDates(startOfWeek(new Date(2026, 11, 14)))[0]).toBe('2026-12-14') // Montag
    expect(weekDates(startOfWeek(new Date(2026, 11, 20)))).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
    ])
  })
  it('berechnet die KW', () => {
    expect(isoWeekNumber(new Date(2026, 11, 14))).toBe(51)
    expect(isoWeekNumber(new Date(2027, 0, 1))).toBe(53)
  })
})
