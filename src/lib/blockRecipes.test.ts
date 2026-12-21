import { describe, expect, it } from 'vitest'
import { blockRecipeMap, prepItemRecipeId } from './blockRecipes'
import { DEFAULT_PREP_RECIPES } from '../seed/prepRecipes'
import { BAUKASTEN_PREP_IDS } from '../seed/baukasten'
import { BUILDING_BLOCKS } from '../seed/modules'
import { BLOCK_RECIPE_IDS, createBlockRecipes } from '../seed/blockRecipes'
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

describe('prepItemRecipeId', () => {
  const recipes = [
    { id: 'r-teri', name: 'Teriyaki-Sauce', kind: 'component' as const },
    { id: 'r-session', name: 'Prep-Session', kind: 'component' as const },
    { id: 'r-alt', name: 'Alt', kind: 'component' as const, deletedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'r-dish', name: 'Linsen-Dal', kind: 'dish' as const },
  ]
  it('bevorzugt das gewählte Rezept, dann die Vorgabe', () => {
    expect(prepItemRecipeId({ id: 'x', name: 'Egal', recipeId: 'r-session' }, recipes, { x: 'r-teri' })).toBe('r-session')
    expect(prepItemRecipeId({ id: 'x', name: 'Egal' }, recipes, { x: 'r-teri' })).toBe('r-teri')
    expect(prepItemRecipeId({ id: 'x', name: 'Egal', recipeId: 'r-alt' }, recipes, { x: 'r-teri' })).toBe('r-teri')
  })
  it('sucht sonst ein gleichnamiges Baustein-Rezept, aber kein Gericht', () => {
    expect(prepItemRecipeId({ id: 'y', name: 'teriyaki sauce' }, recipes)).toBe('r-teri')
    expect(prepItemRecipeId({ id: 'z', name: 'Linsen-Dal' }, recipes)).toBeUndefined()
  })
  it('hat für jeden Baukasten-Eintrag eine Vorgabe', () => {
    expect(Object.keys(DEFAULT_PREP_RECIPES).length).toBe(Object.keys(BAUKASTEN_PREP_IDS).length)
    expect(DEFAULT_PREP_RECIPES[BAUKASTEN_PREP_IDS.teriyaki]).toBe(BLOCK_RECIPE_IDS.teriyaki)
  })
})
