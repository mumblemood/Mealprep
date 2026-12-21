import { describe, expect, it } from 'vitest'
import type { Menu, PlannedMeal, Recipe, RecipeStep } from '../types'
import {
  buildMenuTimeline,
  canAddStarter,
  starterMenuDraft,
  checkMenuDiet,
  classifyCourse,
  courseOffsets,
  detectMenuConflicts,
  groupSlotMeals,
  mealsForMenu,
  menuWarnings,
  pairingCandidates,
  resolveMenu,
  STAGE_GAP_MINUTES,
  stepTemperature,
} from './menu'
import { computeSchedule } from './schedule'
import { buildShoppingList } from './shoppingList'
import { normalizeRecipe, parseRecipeImport } from './recipeValidation'

const step = (id: string, lane: RecipeStep['lane'], start: number, dur: number, extra: Partial<RecipeStep> = {}): RecipeStep => ({
  id,
  lane,
  startMinute: start,
  durationMinutes: dur,
  title: id,
  description: '',
  dependsOn: [],
  ...extra,
})

function recipe(partial: Partial<Recipe> & Pick<Recipe, 'id'>): Recipe {
  return {
    name: partial.id,
    description: '',
    baseDiet: 'vegetarian',
    servings: 2,
    tags: [],
    ingredients: [],
    optionalAddons: [],
    usablePrepBases: [],
    steps: [],
    updatedAt: '2026-12-21T00:00:00.000Z',
    ...partial,
  }
}

/** Vorspeise für 1 Portion mit Fleisch-Add-on und Add-on-Schritt. */
const salad = recipe({
  id: 'salad',
  name: 'Caesar Salad',
  servings: 1,
  tags: ['Salat'],
  ingredients: [
    { id: 'i1', name: 'Romana', amount: 1, unit: 'Stk', category: 'Gemüse' },
    { id: 'i2', name: 'Parmesan', amount: 20, unit: 'g', category: 'Kühlregal' },
  ],
  optionalAddons: [{ id: 'chicken', name: 'Hähnchen', ingredients: [{ id: 'a1', name: 'Hähnchenbrust', amount: 120, unit: 'g', category: 'Kühlregal' }] }],
  steps: [
    step('s1', 'prep', 0, 5, { title: 'Salat waschen' }),
    step('s2', 'oven', 0, 10, { title: 'Croutons rösten', description: 'Bei 200 °C rösten.' }),
    step('s3', 'stove', 5, 8, { title: 'Hähnchen braten', isAddonStep: true, addonId: 'chicken' }),
    step('s4', 'finish', 13, 2, { title: 'Anrichten', dependsOn: ['s1', 's2'] }),
  ],
})

/** Hauptspeise für 4 Portionen, Ofen bei 160 °C. */
const lasagne = recipe({
  id: 'lasagne',
  name: 'Lasagne',
  servings: 4,
  tags: ['Hauptgericht', 'Pasta'],
  ingredients: [
    { id: 'j1', name: 'Parmesan', amount: 80, unit: 'g', category: 'Kühlregal' },
    { id: 'j2', name: 'Lasagneplatten', amount: 250, unit: 'g', category: 'Trockenvorrat' },
  ],
  steps: [
    step('m1', 'prep', 0, 10, { title: 'Schichten' }),
    step('m2', 'oven', 10, 40, { title: 'Backen', description: 'Bei 160 °C backen.', dependsOn: ['m1'] }),
    step('m3', 'finish', 50, 10, { title: 'Ruhen lassen', dependsOn: ['m2'] }),
  ],
})

const menu = (partial: Partial<Menu> = {}): Menu => ({
  id: 'menu1',
  name: 'Salat + Lasagne',
  starterRecipeId: 'salad',
  mainRecipeId: 'lasagne',
  targetServings: 2,
  dietMode: 'vegetarian',
  timingMode: 'staged',
  createdAt: '2026-12-21T00:00:00.000Z',
  updatedAt: '2026-12-21T00:00:00.000Z',
  ...partial,
})

const recipes = new Map([salad, lasagne].map((r) => [r.id, r]))

describe('classifyCourse', () => {
  it('nimmt zuerst das ausdrückliche Feld course', () => {
    expect(classifyCourse({ course: 'starter', tags: ['Hauptgericht'] })).toEqual({ course: 'starter', source: 'explicit', ambiguous: false })
  })
  it('schätzt aus Tags', () => {
    expect(classifyCourse({ tags: ['Salat'] }).course).toBe('starter')
    expect(classifyCourse({ tags: ['Schmorgericht'] }).course).toBe('main')
    expect(classifyCourse({ tags: ['Amerikanisch'] })).toEqual({ course: null, source: 'none', ambiguous: false })
  })
  it('meldet Mehrdeutigkeit statt zu blockieren', () => {
    expect(classifyCourse({ tags: ['Salat', 'Hauptgericht'] })).toMatchObject({ course: 'main', ambiguous: true })
  })
  it('behandelt Bausteine nicht als eigenen Gang', () => {
    expect(classifyCourse({ tags: ['Sauce'], kind: 'component' }).course).toBeNull()
    expect(classifyCourse({ tags: ['Sauce'], kind: 'component', course: 'starter' }).course).toBe('starter')
  })
})

describe('pairingCandidates', () => {
  const soup = recipe({ id: 'soup', name: 'Suppe', tags: ['Suppe'], baseDiet: 'vegan' })
  const curry = recipe({ id: 'curry', name: 'Curry', tags: ['Curry'] })
  const other = recipe({ id: 'other', name: 'Unklar', tags: [] })
  const all = [salad, lasagne, soup, curry, other]

  it('zeigt nur passende Gegen-Gänge, empfohlene zuerst', () => {
    const withPairing = { ...lasagne, pairing: { recommendedRecipeIds: ['salad'] } }
    const ids = pairingCandidates(withPairing, 'main', all).map((c) => c.recipe.id)
    expect(ids).toEqual(['salad', 'soup'])
  })
  it('erlaubt mit showAll die manuelle Zuordnung unklarer Rezepte', () => {
    expect(pairingCandidates(lasagne, 'main', all, true).map((c) => c.recipe.id)).toContain('other')
  })
  it('bevorzugt bei veganen Rezepten vegane Partner', () => {
    const veganMain = recipe({ id: 'vm', tags: ['Hauptgericht'], baseDiet: 'vegan' })
    const res = pairingCandidates(veganMain, 'main', all)
    expect(res[0]?.recipe.id).toBe('soup')
    expect(res.find((c) => c.recipe.id === 'salad')?.dietMatch).toBe(false)
  })
})

describe('Referenzintegrität', () => {
  it('markiert Menüs mit gelöschtem Rezept als verwaist statt abzustürzen', () => {
    const deleted = new Map([...recipes, ['salad', { ...salad, deletedAt: '2026-12-21T10:00:00.000Z' }]])
    expect(resolveMenu(menu(), deleted).missing).toEqual(['starter'])
    expect(resolveMenu(menu({ mainRecipeId: 'gibt-es-nicht' }), recipes).missing).toEqual(['main'])
    const warnings = menuWarnings(menu(), deleted)
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatchObject({ kind: 'orphan', severity: 'warning' })
  })
  it('behandelt Speiseplan-Gänge eines gelöschten Menüs als entkoppelt', () => {
    const meals = [
      { id: 'a', menuId: 'gone', menuCourse: 'main' as const },
      { id: 'b', menuId: 'menu1', menuCourse: 'main' as const },
      { id: 'c' },
      { id: 'd', menuId: 'menu1', menuCourse: 'starter' as const },
    ]
    const groups = groupSlotMeals(meals, (id) => id === 'menu1')
    expect(groups.map((g) => [g.menuId, g.meals.map((m) => m.id)])).toEqual([
      [undefined, ['a']],
      ['menu1', ['d', 'b']],
      [undefined, ['c']],
    ])
  })
})

describe('Diät und Add-ons', () => {
  it('warnt bei veganem Menü mit vegetarischem Gang', () => {
    const w = checkMenuDiet(menu({ dietMode: 'vegan' }), salad, { ...lasagne, baseDiet: 'vegan' })
    expect(w.map((x) => x.message)).toEqual([expect.stringContaining('Caesar Salad')])
  })
  it('weist auf uneinheitliche Add-ons hin (vegane Vorspeise, Fleisch zur Hauptspeise)', () => {
    const veganStarter = { ...salad, baseDiet: 'vegan' as const, optionalAddons: [] }
    const meatyMain = { ...lasagne, optionalAddons: [{ id: 'hack', name: 'Hackfleisch', ingredients: [] }] }
    const w = checkMenuDiet(menu({ dietMode: 'with-addons' }), veganStarter, meatyMain)
    expect(w[0]?.message).toMatch(/Uneinheitlich: Vorspeise .* bleibt vegan, .* Hackfleisch/)
  })
})

describe('Skalierung, Add-ons und Einkaufsliste', () => {
  it('koppelt 1-Portionen-Rezept mit Add-on und 4-Portionen-Rezept korrekt', () => {
    const m = menu({ targetServings: 3, dietMode: 'with-addons' })
    let n = 0
    const meals = mealsForMenu(m, { starter: salad, main: lasagne }, { date: '2026-12-22', slot: 'dinner', onShoppingList: true }, () => `meal${++n}`)
    expect(meals.map((x) => [x.recipeId, x.servings, x.menuCourse])).toEqual([
      ['salad', 3, 'starter'],
      ['lasagne', 3, 'main'],
    ])
    expect(meals[0]?.addonSelections).toEqual([{ addonId: 'chicken', servings: 3 }])
    expect(meals[1]?.addonSelections).toEqual([])

    const res = buildShoppingList({
      meals: meals.map((x) => ({ ...x, updatedAt: '' }) as PlannedMeal),
      recipes,
      prepItems: new Map(),
      from: '2026-12-22',
      to: '2026-12-22',
      today: '2026-12-21',
    })
    const find = (name: string) => res.items.find((i) => i.name === name)
    // Salat × 3, Lasagne × 3/4
    expect(find('Romana')?.amount).toBe(3)
    expect(find('Lasagneplatten')?.amount).toBe(187.5)
    // gleiche Zutat aus beiden Gängen wird zusammengeführt: 20 × 3 + 80 × 0,75
    expect(find('Parmesan')).toMatchObject({ amount: 120, unit: 'g', category: 'Kühlregal' })
    expect(find('Parmesan')?.sources).toEqual(['Caesar Salad', 'Lasagne'])
    // Add-on pro Portion × 3
    expect(find('Hähnchenbrust')?.amount).toBe(360)
  })

  it('übernimmt Add-on-Schritte nur bei aktivem Add-on in die Timeline', () => {
    const off = buildMenuTimeline(menu(), salad, lasagne)
    expect(off.recipe.steps.map((s) => s.id)).not.toContain('v~s3')
    const on = buildMenuTimeline(menu({ dietMode: 'with-addons' }), salad, lasagne)
    const addonStep = on.recipe.steps.find((s) => s.id === 'v~s3')
    expect(addonStep).toMatchObject({ isAddonStep: true, addonId: 'v~chicken' })
    expect(on.recipe.optionalAddons.map((a) => a.id)).toEqual(['v~chicken'])
    const sched = computeSchedule(on.recipe, { activePrepBaseIds: new Set(), showAddons: true })
    expect(sched.steps.find((s) => s.step.id === 'v~s3')?.state).toBe('active')
    // mit Auswahl ohne dieses Add-on bleibt der Schritt draußen
    const none = buildMenuTimeline(menu({ dietMode: 'with-addons', starterAddonIds: [] }), salad, lasagne)
    expect(none.recipe.steps.map((s) => s.id)).not.toContain('v~s3')
  })
})

describe('buildMenuTimeline', () => {
  it('vergibt eindeutige Schritt-IDs per Namespace, auch bei gleichen IDs in beiden Rezepten', () => {
    const twin = { ...lasagne, id: 'twin', steps: salad.steps.filter((s) => !s.isAddonStep) }
    const t = buildMenuTimeline(menu({ mainRecipeId: 'twin', timingMode: 'parallel' }), salad, twin)
    const ids = t.recipe.steps.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(t.errors).toEqual([])
    expect(t.recipe.steps.find((s) => s.id === 'h~s4')?.dependsOn).toEqual(['h~s1', 'h~s2'])
  })

  it('gestaffelt: Vorspeise ist vor dem letzten Schritt der Hauptspeise fertig', () => {
    const t = buildMenuTimeline(menu({ timingMode: 'staged' }), salad, lasagne)
    expect(t.offsets).toEqual({ starter: 60 - STAGE_GAP_MINUTES - 15, main: 0 })
    const sched = computeSchedule(t.recipe, { activePrepBaseIds: new Set(), showAddons: false })
    const at = (id: string) => sched.steps.find((s) => s.step.id === id)!
    expect(at('v~s4').end).toBeLessThanOrEqual(at('h~m3').start)
    expect(sched.totalMinutes).toBe(60)
    expect(t.recipe.steps.find((s) => s.id === 'h~m3')?.dependsOn).toEqual(['h~m2', 'v~s4'])
  })

  it('nacheinander: Hauptspeise startet nach der Vorspeise', () => {
    const t = buildMenuTimeline(menu({ timingMode: 'sequential' }), salad, lasagne)
    const sched = computeSchedule(t.recipe, { activePrepBaseIds: new Set(), showAddons: false })
    const at = (id: string) => sched.steps.find((s) => s.step.id === id)!
    expect(at('h~m1').start).toBeGreaterThanOrEqual(at('v~s4').end)
    // kritischer Pfad: Vorspeise 12 Min. (Ofen 10 + Anrichten 2), dann Lasagne 60 Min.
    expect(sched.totalMinutes).toBe(72)
  })

  it('parallel: beide Gänge enden gleichzeitig', () => {
    expect(courseOffsets({ timingMode: 'parallel' }, 15, 60)).toEqual({ starter: 45, main: 0 })
    expect(courseOffsets({ timingMode: 'parallel' }, 60, 15)).toEqual({ starter: 0, main: 45 })
  })

  it('verschiebt bei negativem Versatz stattdessen die Hauptspeise', () => {
    expect(courseOffsets({ timingMode: 'sequential', starterOffsetMinutes: -10 }, 15, 60)).toEqual({ starter: 0, main: 25 })
  })

  it('lässt eine vorab zubereitete Vorspeise aus der Timeline', () => {
    const t = buildMenuTimeline(menu({ starterPrepAhead: true }), salad, lasagne)
    expect(t.recipe.steps.every((s) => s.id.startsWith('h~'))).toBe(true)
    expect(t.prepAhead?.id).toBe('salad')
  })

  it('skaliert die Zutaten beider Gänge auf die Zielportionen', () => {
    const t = buildMenuTimeline(menu({ targetServings: 4 }), salad, lasagne)
    expect(t.recipe.servings).toBe(4)
    expect(t.recipe.ingredients.find((i) => i.id === 'v~i2')?.amount).toBe(80)
    expect(t.recipe.ingredients.find((i) => i.id === 'h~j2')?.amount).toBe(250)
  })
})

describe('Konflikterkennung', () => {
  it('liest Temperaturen aus Schritten', () => {
    expect(stepTemperature({ title: 'Backen', description: 'Ofen auf 180°C vorheizen' })).toBe(180)
    expect(stepTemperature({ title: 'Backen', description: 'goldbraun' })).toBeUndefined()
  })

  it('warnt bei überlappendem Ofenfenster mit unterschiedlicher Temperatur und schlägt einen Versatz vor', () => {
    const m = menu({ timingMode: 'parallel' })
    const t = buildMenuTimeline(m, salad, lasagne)
    // parallel: Vorspeise ab Min. 45, Croutons-Ofen 45–55 überlappt Lasagne 10–50
    const w = detectMenuConflicts(t)
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ kind: 'oven', severity: 'warning' })
    expect(w[0]?.message).toContain('200 °C vs. 160 °C')
    // mit dem Vorschlag verschwindet der Konflikt
    const fixed = menu({ timingMode: 'parallel', starterOffsetMinutes: w[0]!.suggestedStarterOffset! })
    expect(detectMenuConflicts(buildMenuTimeline(fixed, salad, lasagne))).toEqual([])
    expect(menuWarnings(fixed, recipes)).toEqual([])
  })

  it('warnt auch ohne Temperaturangaben, nur Hinweis bei gleicher Temperatur', () => {
    const plain = { ...lasagne, steps: lasagne.steps.map((s) => ({ ...s, description: '' })) }
    const t = buildMenuTimeline(menu({ timingMode: 'parallel' }), salad, plain)
    expect(detectMenuConflicts(t)[0]?.severity).toBe('warning')
    const same = { ...lasagne, steps: lasagne.steps.map((s) => (s.lane === 'oven' ? { ...s, description: '190 °C' } : s)) }
    const t2 = buildMenuTimeline(menu({ timingMode: 'parallel' }), salad, same)
    expect(detectMenuConflicts(t2)[0]?.severity).toBe('info')
  })

  it('meldet keinen Konflikt, wenn die Ofenzeiten getrennt liegen', () => {
    const t = buildMenuTimeline(menu({ timingMode: 'sequential' }), salad, lasagne)
    expect(detectMenuConflicts(t)).toEqual([])
  })
})

describe('Import/Export', () => {
  it('übernimmt course und pairing, Rezepte ohne bleiben unverändert', () => {
    const json = JSON.stringify({
      recipes: [
        { ...salad, course: 'starter', pairing: { compatibleCourses: ['main'], recommendedRecipeIds: ['lasagne'] } },
        { ...lasagne, course: 'unsinn', pairing: {} },
      ],
    })
    const res = parseRecipeImport(json)
    expect(res.errors).toEqual([])
    expect(res.recipes[0]).toMatchObject({ course: 'starter', pairing: { compatibleCourses: ['main'], recommendedRecipeIds: ['lasagne'] } })
    expect(res.recipes[1]).not.toHaveProperty('course')
    expect(res.recipes[1]).not.toHaveProperty('pairing')
    // Roundtrip: erneutes Normalisieren ändert nichts
    for (const r of res.recipes) expect(normalizeRecipe(JSON.parse(JSON.stringify(r)))).toEqual(r)
  })
})

describe('Vorspeise im Speiseplan ergänzen', () => {
  const planned = { recipeId: 'lasagne', servings: 3, addonSelections: [] as PlannedMeal['addonSelections'] }
  const none = () => false

  it('bietet die Vorspeise nur bei offenen Rezept-Gerichten außerhalb eines Menüs an', () => {
    expect(canAddStarter(planned, lasagne, none)).toBe(true)
    expect(canAddStarter({ ...planned, cookedAt: '2026-12-21T12:00:00Z' }, lasagne, none)).toBe(false)
    expect(canAddStarter({ ...planned, menuId: 'm1' }, lasagne, (id) => id === 'm1')).toBe(false)
    // Menü gelöscht → wieder möglich
    expect(canAddStarter({ ...planned, menuId: 'weg' }, lasagne, none)).toBe(true)
    expect(canAddStarter({ ...planned, recipeId: '', custom: { name: 'Pizza', ingredients: [] } }, undefined, none)).toBe(false)
    expect(canAddStarter(planned, salad, none)).toBe(false)
    expect(canAddStarter(planned, { ...lasagne, kind: 'component' }, none)).toBe(false)
  })

  it('übernimmt Portionen und gebuchte Add-ons der Hauptspeise ins Menü', () => {
    expect(starterMenuDraft(planned, lasagne, salad)).toMatchObject({ starterRecipeId: 'salad', mainRecipeId: 'lasagne', targetServings: 3, dietMode: 'vegetarian', timingMode: 'staged' })
    const withAddon = starterMenuDraft({ ...planned, addonSelections: [{ addonId: 'hack', servings: 3 }] }, lasagne, salad)
    expect(withAddon).toMatchObject({ dietMode: 'with-addons', mainAddonIds: ['hack'], starterAddonIds: [] })
  })
})
