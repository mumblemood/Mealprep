import { describe, expect, it } from 'vitest'
import { BAUKASTEN_PREP_IDS, BAUKASTEN_RECIPE_IDS, createBaukastenRecipes } from '../seed/baukasten'
import { recipesByPrepItem, sharedBaseRecipes } from './baukasten'

const recipes = createBaukastenRecipes()
const get = (id: string) => recipes.find((r) => r.id === id)!

describe('recipesByPrepItem', () => {
  it('findet alle Rezepte zu einem Baustein, alphabetisch', () => {
    const names = recipesByPrepItem(recipes).get(BAUKASTEN_PREP_IDS.jasminreis)!.map((r) => r.name)
    expect(names.length).toBeGreaterThanOrEqual(4)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'de')))
  })

  it('ignoriert gelöschte Rezepte', () => {
    const deleted = recipes.map((r) => (r.id === BAUKASTEN_RECIPE_IDS.tacos ? { ...r, deletedAt: '2026-12-20T00:00:00Z' } : r))
    const ids = recipesByPrepItem(deleted).get(BAUKASTEN_PREP_IDS.pico)!.map((r) => r.id)
    expect(ids).toEqual([BAUKASTEN_RECIPE_IDS.kartoffel])
  })
})

describe('sharedBaseRecipes', () => {
  it('listet je Baustein die anderen Rezepte, ohne das Rezept selbst', () => {
    const shared = sharedBaseRecipes(get(BAUKASTEN_RECIPE_IDS.fajita), recipes)
    const bohnen = shared.find((s) => s.prepItemId === BAUKASTEN_PREP_IDS.bohnen)!
    expect(bohnen.recipes.map((r) => r.id).sort()).toEqual([BAUKASTEN_RECIPE_IDS.kartoffel, BAUKASTEN_RECIPE_IDS.tacos].sort())
    // Mexikanischer Reis wird nur von der Fajita-Bowl genutzt → kein Eintrag
    expect(shared.some((s) => s.prepItemId === BAUKASTEN_PREP_IDS.mexReis)).toBe(false)
  })

  it('jeder Baustein außer dem Spezial-Reis steckt in mindestens zwei Gerichten', () => {
    const index = recipesByPrepItem(recipes)
    for (const id of Object.values(BAUKASTEN_PREP_IDS)) {
      if (id === BAUKASTEN_PREP_IDS.mexReis || id === BAUKASTEN_PREP_IDS.korma || id === BAUKASTEN_PREP_IDS.teriyaki) continue
      expect(index.get(id)?.length ?? 0, id).toBeGreaterThanOrEqual(2)
    }
  })
})
