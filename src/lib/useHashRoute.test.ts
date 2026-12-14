import { describe, expect, it } from 'vitest'
import { parseHash } from './useHashRoute'

describe('parseHash', () => {
  it('parst Route und Parameter', () => {
    expect(parseHash('#/recipes/abc/edit')).toEqual({ route: 'recipes', params: ['abc', 'edit'] })
  })
  it('fällt auf den Tresor zurück', () => {
    expect(parseHash('')).toEqual({ route: 'vault', params: [] })
    expect(parseHash('#/unbekannt/x')).toEqual({ route: 'vault', params: [] })
  })
})
