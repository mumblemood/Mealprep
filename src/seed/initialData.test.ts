import { describe, expect, it } from 'vitest'
import { LANES } from '../types'
import { createInitialPrepItems, createInitialRecipes, SEED_PREP_IDS } from './initialData'

const prepIds = new Set(createInitialPrepItems().map((p) => p.id))
const recipes = createInitialRecipes()

describe('Seed-Daten', () => {
  it('enthält die geforderten Baukasten-Basen', () => {
    const byId = Object.fromEntries(createInitialPrepItems().map((p) => [p.id, p]))
    expect(byId[SEED_PREP_IDS.curry]?.portionsAvailable).toBe(4)
    expect(byId[SEED_PREP_IDS.pilz]?.portionsAvailable).toBe(3)
    expect(byId[SEED_PREP_IDS.kuerbis]?.portionsAvailable).toBe(2)
  })

  it('enthält mindestens 4 Rezepte', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(4)
  })

  it.each(recipes.map((r) => [r.name, r] as const))('%s ist in sich konsistent', (_name, recipe) => {
    const stepIds = new Set(recipe.steps.map((s) => s.id))
    const addonIds = new Set(recipe.optionalAddons.map((a) => a.id))
    expect(stepIds.size).toBe(recipe.steps.length)
    for (const s of recipe.steps) {
      expect(LANES).toContain(s.lane)
      expect(s.durationMinutes).toBeGreaterThan(0)
      for (const dep of s.dependsOn) expect(stepIds).toContain(dep)
      if (s.skippableWithPrepBaseId) expect(prepIds).toContain(s.skippableWithPrepBaseId)
      if (s.isAddonStep) expect(addonIds).toContain(s.addonId)
    }
    for (const base of recipe.usablePrepBases) expect(prepIds).toContain(base.prepItemId)
    for (const i of recipe.ingredients) {
      if (i.coveredByPrepBaseId) {
        expect(recipe.usablePrepBases.map((b) => b.prepItemId)).toContain(i.coveredByPrepBaseId)
      }
    }
  })
})
