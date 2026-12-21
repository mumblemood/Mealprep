import { describe, expect, it, vi } from 'vitest'
import { parseHash } from './useHashRoute'

describe('parseHash', () => {
  it('parst Route und Parameter', () => {
    expect(parseHash('#/recipes/abc/edit')).toEqual({ route: 'recipes', params: ['abc', 'edit'] })
  })
  it('fällt auf den Baukasten zurück', () => {
    expect(parseHash('')).toEqual({ route: 'build', params: [] })
    expect(parseHash('#/unbekannt/x')).toEqual({ route: 'build', params: [] })
  })
})

describe('navigateBack', () => {
  it('geht per Verlauf zurück, wenn die Zielseite die vorherige war', async () => {
    const { navigateBack } = await import('./useHashRoute')
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    history.replaceState({ scrollKey: 'x', prevHash: '#/recipes' }, '')
    navigateBack('recipes')
    expect(back).toHaveBeenCalledOnce()
    back.mockRestore()
  })
  it('navigiert normal, wenn man von woanders kam', async () => {
    const { navigateBack } = await import('./useHashRoute')
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    history.replaceState({ scrollKey: 'y', prevHash: '#/planner' }, '')
    navigateBack('recipes', 'abc')
    expect(back).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('#/recipes/abc')
    back.mockRestore()
  })
})
