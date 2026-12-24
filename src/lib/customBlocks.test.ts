import { describe, expect, it } from 'vitest'
import type { CustomBlock, Recipe } from '../types'
import { BUILDING_BLOCKS } from '../seed/modules'
import { blockDraftFromRecipe, blockForRecipe, emptyBlockDraft, guessSlot, mergeCatalog, normalizeBlockDraft, validateBlockDraft } from './customBlocks'
import { pickedBlocks } from './combo'

const recipe = (over: Partial<Recipe> = {}): Recipe => ({
  id: 'r-1',
  name: 'Grüne Tahini-Sauce',
  description: 'Cremig und frisch. Passt zu allem. Quelle: Eigenes Rezept',
  baseDiet: 'vegan',
  servings: 4,
  tags: [],
  ingredients: [{ id: 'i1', name: 'Tahini', amount: 100, unit: 'g', category: 'Trockenvorrat' }],
  optionalAddons: [],
  usablePrepBases: [],
  steps: [
    { id: 's1', lane: 'prep', startMinute: 0, durationMinutes: 5, title: 'Mixen', description: '', dependsOn: [] },
  ],
  updatedAt: '2026-12-21T00:00:00.000Z',
  ...over,
})

const custom = (over: Partial<CustomBlock> = {}): CustomBlock => ({
  ...normalizeBlockDraft({ ...emptyBlockDraft('protein'), name: 'Seitan' }),
  id: 'cb-1',
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
  ...over,
})

describe('eigene Bausteine', () => {
  it('rät den Slot aus dem Rezeptnamen', () => {
    expect(guessSlot({ name: 'Grüne Tahini-Sauce', tags: [] })).toBe('sauce')
    expect(guessSlot({ name: 'Kurkuma-Reis', tags: [] })).toBe('base')
    expect(guessSlot({ name: 'Knuspriger Tofu', tags: [] })).toBe('protein')
    expect(guessSlot({ name: 'Ofen-Kürbis', tags: [] })).toBe('veg')
  })

  it('übernimmt Name, Ernährung, Zutaten pro Portion und Rezeptverweis aus einem Rezept', () => {
    const d = blockDraftFromRecipe(recipe())
    expect(d.slot).toBe('sauce')
    expect(d.name).toBe('Grüne Tahini-Sauce')
    expect(d.tagline).toBe('Cremig und frisch.')
    expect(d.diet).toBe('vegan')
    expect(d.recipeId).toBe('r-1')
    expect(d.ingredients).toEqual([{ name: 'Tahini', amount: 25, unit: 'g', category: 'Trockenvorrat' }])
    expect(d.method).toBe('raw')
    expect(d.art).toEqual({ sauce: 'creamy' })
  })

  it('übernimmt Fleisch und Fisch, damit der Filter der Bauküche greift', () => {
    expect(blockDraftFromRecipe(recipe({ baseDiet: 'meat' })).diet).toBe('meat')
    expect(blockDraftFromRecipe(recipe({ baseDiet: 'fish' })).diet).toBe('fish')
  })

  it('prüft Pflichtangaben', () => {
    expect(validateBlockDraft(emptyBlockDraft('veg'))).toContain('Bitte einen Namen eingeben.')
    expect(validateBlockDraft({ ...emptyBlockDraft('veg'), name: 'Kürbis' })).toEqual([])
    expect(validateBlockDraft({ ...emptyBlockDraft('veg'), name: 'Kürbis', costPerPortion: -1 })).toHaveLength(1)
  })

  it('ergänzt beim Speichern Einkaufszeile, Radar-Stichwort und passende Grafik', () => {
    const n = normalizeBlockDraft({ ...emptyBlockDraft('sauce'), name: '  Mango-Chutney ', art: { piece: 'tofu' } })
    expect(n.name).toBe('Mango-Chutney')
    expect(n.art).toEqual({ sauce: 'creamy' })
    expect(n.ingredients).toEqual([{ name: 'Mango-Chutney', amount: 40, unit: 'g', category: 'Sonstiges' }])
    expect(n.fridgeTags).toEqual(['mango-chutney'])
    expect(n.cookMinutes).toBe(0)
    expect(n.satiety).toBeUndefined()
    expect(normalizeBlockDraft({ ...emptyBlockDraft('base'), name: 'Hirse' }).format).toBe('bowl')
  })

  it('hängt aktive eigene Bausteine an den Katalog, gelöschte nicht', () => {
    const catalog = mergeCatalog(BUILDING_BLOCKS, [custom(), custom({ id: 'cb-2', deletedAt: '2026-12-21T01:00:00.000Z' })])
    expect(catalog).toHaveLength(BUILDING_BLOCKS.length + 1)
    expect(pickedBlocks({ protein: 'cb-1' }, catalog).map((b) => b.name)).toEqual(['Seitan'])
    expect(pickedBlocks({ protein: 'cb-2' }, catalog)).toEqual([])
  })

  it('findet den Baustein eines Rezepts', () => {
    expect(blockForRecipe([custom({ recipeId: 'r-1' })], 'r-1')?.id).toBe('cb-1')
    expect(blockForRecipe([custom({ recipeId: 'r-1', deletedAt: 'x' })], 'r-1')).toBeUndefined()
  })
})
