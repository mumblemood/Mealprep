import { describe, expect, it } from 'vitest'
import { getShelfInfo, useSoonThreshold } from './prepStatus'

const today = new Date(2026, 11, 14) // 14.12.2026

describe('getShelfInfo', () => {
  it('meldet frische Basen', () => {
    const info = getShelfInfo({ frozenDate: '2026-12-01', shelfLifeDays: 90 }, today)
    expect(info.status).toBe('fresh')
    expect(info.daysLeft).toBe(77)
    expect(info.expiresOn).toBe('2027-03-01')
  })

  it('meldet "bald verbrauchen" innerhalb der Schwelle', () => {
    const info = getShelfInfo({ frozenDate: '2026-09-30', shelfLifeDays: 90 }, today)
    expect(info.daysLeft).toBe(15)
    expect(info.status).toBe('useSoon')
  })

  it('meldet abgelaufene Basen', () => {
    const info = getShelfInfo({ frozenDate: '2026-12-01', shelfLifeDays: 5 }, today)
    expect(info.status).toBe('expired')
    expect(info.daysLeft).toBe(-8)
  })

  it('nutzt mindestens 7 Tage als Schwelle', () => {
    expect(useSoonThreshold(10)).toBe(7)
    expect(useSoonThreshold(180)).toBe(36)
  })
})
