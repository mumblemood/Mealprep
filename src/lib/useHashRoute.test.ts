import { afterEach, describe, expect, it, vi } from 'vitest'
import { readEntryState } from './scrollMemory'
import { navigateBack, navigateBackTo, navigateReplace, parseHash } from './useHashRoute'

describe('parseHash', () => {
  it('parst Route und Parameter', () => {
    expect(parseHash('#/recipes/abc/edit')).toEqual({ route: 'recipes', params: ['abc', 'edit'] })
  })
  it('fällt auf den Baukasten zurück', () => {
    expect(parseHash('')).toEqual({ route: 'build', params: [] })
    expect(parseHash('#/unbekannt/x')).toEqual({ route: 'build', params: [] })
  })
})

describe('Zurück', () => {
  afterEach(() => vi.restoreAllMocks())
  const at = (trail: string[]) => {
    history.replaceState({ scrollKey: 'x', trail }, '', '#/recipes/abc')
    return vi.spyOn(history, 'go').mockImplementation(() => {})
  }

  it('geht immer zur vorherigen Seite, auch wenn sie nicht die erwartete ist', () => {
    const go = at(['#/recipes', '#/planner'])
    navigateBack('recipes')
    expect(go).toHaveBeenCalledWith(-1)
  })

  it('ersetzt die Einstiegsseite, wenn es keine vorherige gibt', () => {
    const go = at([])
    const length = history.length
    const changed = vi.fn()
    window.addEventListener('hashchange', changed, { once: true })
    navigateBack('recipes')
    expect(go).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('#/recipes')
    expect(history.length).toBe(length)
    expect(changed).toHaveBeenCalledOnce()
  })

  it('überspringt Seiten, die nicht passen (gelöschtes Rezept)', () => {
    const go = at(['#/planner', '#/recipes/abc'])
    navigateBackTo((p) => p.params[0] !== 'abc', 'recipes')
    expect(go).toHaveBeenCalledWith(-2)
  })

  it('behält beim Ersetzen die Seiten davor', () => {
    at(['#/recipes'])
    navigateReplace('build')
    expect(window.location.hash).toBe('#/build')
    expect(readEntryState(history.state)?.trail).toEqual(['#/recipes'])
  })
})
