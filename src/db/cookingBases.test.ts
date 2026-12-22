import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { basePrepItemId } from '../lib/cookingBases'
import { SEED_PREP_IDS } from '../seed/initialData'
import { sortCookingBasesIfNeeded } from './cookingBases'
import { MealMatrixDB } from './database'
import { importRecipes } from './repositories'
import { seedIfNeeded } from './seed'

const recipe = (id: string, name: string, extra: Partial<Recipe> = {}): Recipe => ({
  id, name, description: '', baseDiet: 'vegan', servings: 4, tags: [], ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '2026-12-01T00:00:00.000Z', ...extra,
})
const cube = recipe('x-cube', 'Pilz-Miso-Würfel', { kind: 'component' })
const soup = recipe('x-soup', 'Pilzcremesuppe', { kind: 'dish', ingredients: [{ id: 'i', name: 'Pilz-Miso-Würfel (Baustein)', amount: 1, unit: 'Stk', category: 'Sonstiges' }] })

describe('Kochbasen in der Datenbank', () => {
  let db: MealMatrixDB
  beforeEach(() => {
    db = new MealMatrixDB(`bases-${Math.random()}`)
  })
  afterEach(() => db.delete())

  it('sortiert vorhandene Rezepte genau einmal um und verknüpft sie', async () => {
    await seedIfNeeded(db)
    await db.prepItems.update(SEED_PREP_IDS.curry, { category: 'Saucen & Basen' })
    await db.recipes.bulkPut([cube, soup])
    expect(await sortCookingBasesIfNeeded(db)).toBe(1)
    expect((await db.recipes.get('x-cube'))?.kind).toBe('base')
    expect((await db.recipes.get('x-soup'))?.usablePrepBases).toEqual([{ prepItemId: basePrepItemId('x-cube'), unitsPerServing: 0.25 }])
    expect((await db.prepItems.get(basePrepItemId('x-cube')))?.portionsAvailable).toBe(0)
    expect((await db.prepItems.get(SEED_PREP_IDS.curry))?.category).toBe('Kochbasen')
    // Eigene Änderung danach bleibt
    await db.recipes.update('x-cube', { kind: 'component' })
    expect(await sortCookingBasesIfNeeded(db)).toBe(0)
    expect((await db.recipes.get('x-cube'))?.kind).toBe('component')
  })

  it('verknüpft auch frisch importierte Gerichte', async () => {
    await importRecipes([{ ...cube, kind: 'base' }, soup], db)
    await importRecipes([soup], db)
    expect((await db.recipes.get('x-soup'))?.usablePrepBases).toHaveLength(1)
    expect(await db.prepItems.count()).toBe(1)
  })
})
