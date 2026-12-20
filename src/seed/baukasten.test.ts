import { describe, expect, it } from 'vitest'
import { LANES } from '../types'
import { computeSchedule } from '../lib/schedule'
import { validateRecipe } from '../lib/recipeValidation'
import { createBaukastenPrepItems, createBaukastenRecipes, BAUKASTEN_PREP_IDS, BAUKASTEN_RECIPE_IDS, BAUKASTEN_TAG } from './baukasten'
import { createInitialPrepItems, createInitialRecipes } from './initialData'

const items = createBaukastenPrepItems()
const prepIds = new Set(items.map((p) => p.id))
const recipes = createBaukastenRecipes()

describe('Baukasten-Seed', () => {
  it('hat stabile, eindeutige IDs ohne Überschneidung mit den Start-Daten', () => {
    expect(items.map((i) => i.id).sort()).toEqual(Object.values(BAUKASTEN_PREP_IDS).sort())
    expect(recipes.map((r) => r.id).sort()).toEqual(Object.values(BAUKASTEN_RECIPE_IDS).sort())
    const initial = new Set([...createInitialPrepItems(), ...createInitialRecipes()].map((x) => x.id))
    for (const x of [...items, ...recipes]) expect(initial.has(x.id)).toBe(false)
  })

  it('Bausteine starten leer und sind als Baukasten markiert', () => {
    for (const i of items) expect([i.portionsAvailable, i.kind]).toEqual([0, 'prep'])
  })

  it.each(recipes.map((r) => [r.name, r] as const))('%s ist gültig und konsistent', (_n, recipe) => {
    expect(validateRecipe(recipe)).toEqual([])
    expect(recipe.tags).toContain(BAUKASTEN_TAG)
    const ingIds = recipe.ingredients.map((i) => i.id)
    expect(new Set(ingIds).size).toBe(ingIds.length)
    for (const s of recipe.steps) {
      expect(LANES).toContain(s.lane)
      if (s.skippableWithPrepBaseId) expect(recipe.usablePrepBases.map((b) => b.prepItemId)).toContain(s.skippableWithPrepBaseId)
    }
    for (const b of recipe.usablePrepBases) expect(prepIds).toContain(b.prepItemId)
    for (const i of recipe.ingredients)
      if (i.coveredByPrepBaseId) expect(recipe.usablePrepBases.map((b) => b.prepItemId)).toContain(i.coveredByPrepBaseId)
  })

  it.each(recipes.map((r) => [r.name, r] as const))('Zeitplan reproduziert das Autoren-Layout: %s', (_n, recipe) => {
    const sched = computeSchedule(recipe, { activePrepBaseIds: new Set(), showAddons: true })
    for (const s of sched.steps) expect([s.step.id, s.start]).toEqual([s.step.id, s.step.startMinute])
  })

  it('vorbereitete Bausteine verkürzen die Kochzeit deutlich', () => {
    const R = BAUKASTEN_RECIPE_IDS
    const saved = (id: string) => {
      const r = recipes.find((x) => x.id === id)!
      return computeSchedule(r, { activePrepBaseIds: new Set(r.usablePrepBases.map((b) => b.prepItemId)), showAddons: false }).savedMinutes
    }
    // Bei Teriyaki/Gochujang/Ofenkartoffel bestimmt Tofu, Granulat bzw. Backzeit die Dauer.
    for (const id of [R.banhMi, R.fajita, R.tacos, R.bratreis]) expect(saved(id), id).toBeGreaterThanOrEqual(15)
    expect(saved(R.korma)).toBeGreaterThan(0)
  })

  it.each(recipes.map((r) => [r.name, r] as const))('Abhängigkeiten halten mit Bausteinen: %s', (_n, recipe) => {
    for (const showAddons of [true, false]) {
      const bases = new Set(recipe.usablePrepBases.map((b) => b.prepItemId))
      const sched = computeSchedule(recipe, { activePrepBaseIds: bases, showAddons })
      const byId = new Map(sched.steps.map((s) => [s.step.id, s]))
      for (const s of sched.steps.filter((x) => x.state === 'active')) {
        for (const d of s.step.dependsOn) {
          const dep = byId.get(d)!
          if (dep.state === 'active') expect(s.start).toBeGreaterThanOrEqual(dep.end)
        }
      }
    }
  })
})
