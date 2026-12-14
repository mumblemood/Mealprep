import { describe, expect, it } from 'vitest'
import { createInitialRecipes, SEED_PREP_IDS, SEED_RECIPE_IDS } from '../seed/initialData'
import { computeSchedule, minutesSavedWithPrepBases } from './schedule'

const recipes = createInitialRecipes()
const get = (id: string) => recipes.find((r) => r.id === id)!
const none = new Set<string>()

describe('computeSchedule', () => {
  it.each(recipes.map((r) => [r.name, r] as const))('reproduziert das Autoren-Layout: %s', (_n, recipe) => {
    const sched = computeSchedule(recipe, { activePrepBaseIds: none, showAddons: true })
    for (const s of sched.steps) expect([s.step.id, s.start]).toEqual([s.step.id, s.step.startMinute])
    expect(sched.savedMinutes).toBe(0)
  })

  it('lässt Schritte mit Kürbiscreme entfallen und verkürzt die Gesamtzeit', () => {
    const recipe = get(SEED_RECIPE_IDS.spaetzle)
    const sched = computeSchedule(recipe, { activePrepBaseIds: new Set([SEED_PREP_IDS.kuerbis]), showAddons: false })
    const byId = Object.fromEntries(sched.steps.map((s) => [s.step.id, s]))
    expect(['sp-1', 'sp-2', 'sp-3'].map((id) => byId[id]!.state)).toEqual(['skipped', 'skipped', 'skipped'])
    expect(byId['sp-a1']!.state).toBe('hidden')
    expect(sched.nominalMinutes).toBe(41)
    expect(sched.totalMinutes).toBe(11)
    expect(sched.savedMinutes).toBe(30)
    // Abhängigkeiten bleiben gewahrt
    expect(byId['sp-7']!.start).toBeGreaterThanOrEqual(byId['sp-5']!.end)
    expect(byId['sp-7']!.start).toBeGreaterThanOrEqual(byId['sp-6']!.end)
  })

  it('verlängert bei eingeblendeten Add-ons und hält deren Reihenfolge', () => {
    const recipe = get(SEED_RECIPE_IDS.curry)
    const sched = computeSchedule(recipe, { activePrepBaseIds: new Set([SEED_PREP_IDS.curry]), showAddons: true })
    const byId = Object.fromEntries(sched.steps.map((s) => [s.step.id, s]))
    expect(sched.nominalMinutes).toBe(27)
    expect(sched.totalMinutes).toBe(21)
    expect(byId['cu-a2']!.start).toBeGreaterThanOrEqual(byId['cu-a1']!.end)
    expect(byId['cu-a2']!.end).toBeLessThanOrEqual(sched.totalMinutes)
    // Prep-Spur bleibt sequentiell
    expect(byId['cu-a1']!.start).toBeGreaterThanOrEqual(byId['cu-4']!.end)
  })

  it('hält jede Abhängigkeit in allen Seed-Varianten ein', () => {
    for (const recipe of recipes) {
      for (const showAddons of [true, false]) {
        const bases = new Set(recipe.usablePrepBases.map((b) => b.prepItemId))
        const sched = computeSchedule(recipe, { activePrepBaseIds: bases, showAddons })
        const byId = new Map(sched.steps.map((s) => [s.step.id, s]))
        for (const s of sched.steps.filter((x) => x.state === 'active')) {
          for (const d of s.step.dependsOn) {
            const dep = byId.get(d)!
            if (dep.state === 'active') expect(s.start).toBeGreaterThanOrEqual(dep.end)
          }
          expect(s.end).toBeLessThanOrEqual(sched.totalMinutes)
        }
      }
    }
  })

  it('berechnet die Ersparnis für den Planer', () => {
    expect(minutesSavedWithPrepBases(get(SEED_RECIPE_IDS.soja), [SEED_PREP_IDS.pilz])).toBeGreaterThan(0)
    expect(minutesSavedWithPrepBases(get(SEED_RECIPE_IDS.falafel), [])).toBe(0)
  })
})
