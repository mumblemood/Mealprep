import { describe, expect, it } from 'vitest'
import { enabledSlots, normalizeExtraSlots, slotForHour, slotsForDay } from './mealSlots'

describe('Mahlzeiten im Planer', () => {
  it('bereinigt gespeicherte Zusatz-Mahlzeiten', () => {
    expect(normalizeExtraSlots(undefined)).toEqual([])
    expect(normalizeExtraSlots(['snack', 'lunch', 'breakfast', 'snack', 'x'])).toEqual(['breakfast', 'snack'])
  })

  it('zeigt Mittag und Abend immer, Frühstück und Snack nur zugeschaltet', () => {
    expect(enabledSlots([])).toEqual(['lunch', 'dinner'])
    expect(enabledSlots(['snack', 'breakfast'])).toEqual(['breakfast', 'lunch', 'snack', 'dinner'])
  })

  it('zeigt eine ausgeschaltete Mahlzeit, sobald dort etwas geplant ist', () => {
    expect(slotsForDay([], ['breakfast'])).toEqual(['breakfast', 'lunch', 'dinner'])
  })

  it('wählt die Mahlzeit nach Uhrzeit vor', () => {
    const all = enabledSlots(['breakfast', 'snack'])
    expect(slotForHour(8, all)).toBe('breakfast')
    expect(slotForHour(12, all)).toBe('lunch')
    expect(slotForHour(15, all)).toBe('snack')
    expect(slotForHour(19, all)).toBe('dinner')
    const core = enabledSlots([])
    expect(slotForHour(8, core)).toBe('lunch')
    expect(slotForHour(15, core)).toBe('dinner')
  })
})
