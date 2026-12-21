import { describe, expect, it } from 'vitest'
import { blockRecipeMap } from './blockRecipes'
import { BUILDING_BLOCKS } from '../seed/modules'
import { createBlockRecipes } from '../seed/blockRecipes'
import type { BuildingBlock } from '../types'

const block = (id: string, name: string, recipeId?: string) => ({ id, name, recipeId }) as BuildingBlock

describe('blockRecipeMap', () => {
  it('nimmt das hinterlegte Rezept, solange es existiert', () => {
    const map = blockRecipeMap([block('s-x', 'Chimichurri', 'r-1')], [{ id: 'r-1', name: 'Irgendwas', kind: 'component' }])
    expect(map.get('s-x')).toBe('r-1')
  })

  it('fällt bei gelöschtem Rezept auf ein gleichnamiges Baustein-Rezept zurück', () => {
    const map = blockRecipeMap(
      [block('s-x', 'Chimichurri', 'r-1')],
      [
        { id: 'r-1', name: 'Chimichurri', kind: 'component', deletedAt: '2026-12-01T00:00:00.000Z' },
        { id: 'cw-chimichurri', name: 'chimichurri', kind: 'component' },
      ],
    )
    expect(map.get('s-x')).toBe('cw-chimichurri')
  })

  it('ignoriert Gerichte und Bausteine ohne Treffer', () => {
    const map = blockRecipeMap([block('b-reis', 'Jasminreis'), block('f-z', 'Za’atar')], [
      { id: 'd', name: 'Jasminreis', kind: 'dish' },
      { id: 'z', name: "Za'atar", kind: 'component' },
    ])
    expect(map.has('b-reis')).toBe(false)
    expect(map.get('f-z')).toBe('z')
  })

  it('jedes im Katalog hinterlegte Rezept gibt es als Seed-Rezept', () => {
    const seeds = createBlockRecipes()
    const map = blockRecipeMap(BUILDING_BLOCKS, seeds)
    const linked = BUILDING_BLOCKS.filter((b) => b.recipeId)
    expect(linked.length).toBe(seeds.length)
    for (const b of linked) expect(map.get(b.id)).toBe(b.recipeId)
    expect(seeds.every((r) => r.kind === 'component')).toBe(true)
  })
})
