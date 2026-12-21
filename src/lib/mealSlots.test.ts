import { describe, expect, it } from 'vitest'
import { enabledSlots, normalizeExtraSlots, normalizeSlots, resolveMealSlots, slotForHour, slotsForDay, toggleSlot } from './mealSlots'

describe('Mahlzeiten im Planer', () => {
  it('bereinigt gespeicherte Werte', () => {
    expect(normalizeSlots(undefined)).toEqual([])
    expect(normalizeSlots(['dinner', 'x', 'breakfast', 'dinner'])).toEqual(['breakfast', 'dinner'])
    expect(normalizeExtraSlots(['snack', 'lunch', 'breakfast'])).toEqual(['breakfast', 'snack'])
  })

  it('liest neue und alte Einstellungen', () => {
    expect(resolveMealSlots(undefined)).toEqual(['lunch', 'dinner'])
    expect(resolveMealSlots({ extraMealSlots: ['snack'] })).toEqual(['lunch', 'snack', 'dinner'])
    expect(resolveMealSlots({ mealSlots: ['dinner', 'breakfast'], extraMealSlots: ['snack'] })).toEqual(['breakfast', 'dinner'])
    expect(resolveMealSlots({ mealSlots: [] })).toEqual(['lunch', 'dinner'])
  })

  it('schaltet jede Mahlzeit, aber nie die letzte aus', () => {
    expect(toggleSlot(['lunch', 'dinner'], 'lunch', false)).toEqual(['dinner'])
    expect(toggleSlot(['dinner'], 'breakfast', true)).toEqual(['breakfast', 'dinner'])
    expect(toggleSlot(['dinner'], 'dinner', false)).toEqual(['dinner'])
  })

  it('zeigt eine ausgeschaltete Mahlzeit, sobald dort etwas geplant ist', () => {
    expect(slotsForDay(['dinner'], ['breakfast'])).toEqual(['breakfast', 'dinner'])
  })

  it('wählt die Mahlzeit nach Uhrzeit vor', () => {
    const all = enabledSlots(['breakfast', 'snack'])
    expect(slotForHour(8, all)).toBe('breakfast')
    expect(slotForHour(12, all)).toBe('lunch')
    expect(slotForHour(15, all)).toBe('snack')
    expect(slotForHour(19, all)).toBe('dinner')
    expect(slotForHour(8, ['lunch', 'dinner'])).toBe('lunch')
    expect(slotForHour(15, ['lunch', 'dinner'])).toBe('dinner')
    expect(slotForHour(19, ['breakfast', 'lunch'])).toBe('lunch')
  })
})
