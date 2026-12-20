import { describe, expect, it } from 'vitest'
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
