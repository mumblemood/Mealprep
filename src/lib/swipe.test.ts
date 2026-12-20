import { describe, expect, it } from 'vitest'
import { classifySwipe, dragOffset } from './swipe'

describe('classifySwipe', () => {
  it('erkennt langsames Wischen nach links und rechts', () => {
    expect(classifySwipe({ dx: -120, dy: 10, ms: 600 })).toBe('left')
    expect(classifySwipe({ dx: 90, dy: -20, ms: 600 })).toBe('right')
  })
  it('erkennt einen kurzen, schnellen Flick', () => {
    expect(classifySwipe({ dx: -40, dy: 5, ms: 60 })).toBe('left')
  })
  it('ignoriert kurze, langsame Bewegungen (Tippen, Zittern)', () => {
    expect(classifySwipe({ dx: -40, dy: 0, ms: 400 })).toBeNull()
    expect(classifySwipe({ dx: 5, dy: 2, ms: 10 })).toBeNull()
  })
  it('blättert beim vertikalen oder schrägen Scrollen nicht um', () => {
    expect(classifySwipe({ dx: -80, dy: 300, ms: 300 })).toBeNull()
    expect(classifySwipe({ dx: 100, dy: 80, ms: 300 })).toBeNull()
  })
})

describe('dragOffset', () => {
  it('dämpft und deckelt die Verschiebung', () => {
    expect(dragOffset(50, 400)).toBe(30)
    expect(dragOffset(-1000, 400)).toBe(-140)
  })
})
