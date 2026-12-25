import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Sheet } from '../components/ui/Sheet'

/** Nachbau des Browser-Verhaltens: Eine Zurück-Aktion trifft nur den zuletzt angelegten Watcher. */
const active: FakeCloseWatcher[] = []
class FakeCloseWatcher extends EventTarget {
  constructor() {
    super()
    active.push(this)
  }
  destroy() {
    const i = active.indexOf(this)
    if (i >= 0) active.splice(i, 1)
  }
}
/** `false` = kein Fenster fängt „Zurück“ ab, der Browser geht eine Seite zurück. */
function pressBack(): boolean {
  const top = active.pop()
  if (!top) return false
  act(() => void top.dispatchEvent(new Event('close')))
  return true
}

function Nested() {
  const [outer, setOuter] = useState(true)
  const [inner, setInner] = useState(false)
  return (
    <>
      {outer && (
        <Sheet title="Außen" onClose={() => setOuter(false)}>
          <button onClick={() => setInner(true)}>Mehr</button>
        </Sheet>
      )}
      {inner && (
        <Sheet title="Innen" onClose={() => setInner(false)}>
          Inhalt
        </Sheet>
      )}
    </>
  )
}
const dialogs = () => screen.queryAllByRole('dialog').map((d) => d.getAttribute('aria-label'))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  active.length = 0
})

describe('Zurück-Taste bei offenem Fenster', () => {
  beforeEach(() => vi.stubGlobal('CloseWatcher', FakeCloseWatcher))

  it('schließt je Druck nur das oberste Fenster, danach gilt wieder die Seite', () => {
    render(<Nested />)
    fireEvent.click(screen.getByText('Mehr'))
    expect(dialogs()).toEqual(['Außen', 'Innen'])
    expect(pressBack()).toBe(true)
    expect(dialogs()).toEqual(['Außen'])
    expect(pressBack()).toBe(true)
    expect(dialogs()).toEqual([])
    expect(pressBack()).toBe(false)
  })

  it('gibt „Zurück“ wieder frei, wenn das Fenster über den Knopf geschlossen wurde', () => {
    render(<Nested />)
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(pressBack()).toBe(false)
  })

  it('behält die Reihenfolge, wenn das untere Fenster neu gezeichnet wird', () => {
    const { rerender } = render(<Nested />)
    fireEvent.click(screen.getByText('Mehr'))
    rerender(<Nested />)
    pressBack()
    expect(dialogs()).toEqual(['Außen'])
  })
})

describe('ohne CloseWatcher (ältere Browser)', () => {
  it('schließt weiterhin mit Escape', () => {
    render(<Nested />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(dialogs()).toEqual([])
  })
})
