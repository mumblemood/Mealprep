import { describe, expect, it } from 'vitest'
import { plateFill } from './PlatePreview'

describe('plateFill', () => {
  it('legt große Einzelstücke größer und kleine Stücke zahlreicher auf', () => {
    expect(plateFill(1)).toEqual({ count: 1, scale: 2.8, spread: 0 })
    expect(plateFill(2).count).toBe(3)
    expect(plateFill(9).count).toBe(20)
    expect(plateFill(90).count).toBeGreaterThan(90)
  })
})
