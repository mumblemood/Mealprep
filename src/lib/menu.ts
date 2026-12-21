import {
  COURSE_LABELS,
  type AddonSelection,
  type Course,
  type Ingredient,
  type Menu,
  type MenuDietMode,
  type PlannedMeal,
  type Recipe,
  type RecipeAddon,
  type RecipePrepBase,
  type RecipeStep,
} from '../types'
import { recipeKind } from './recipeKind'
import { findDependencyCycle } from './recipeValidation'

// ---------- Klassifikation ----------

/** Tags, die auf eine Vorspeise hindeuten. */
const STARTER_TAGS = new Set(['Vorspeise', 'Salat', 'Suppe', 'Snack', 'Dip', 'Sauce', 'Tapas', 'Antipasti', 'Fingerfood'])
/** Tags, die auf eine Hauptspeise hindeuten. */
const MAIN_TAGS = new Set([
  'Hauptgericht', 'Pfannengericht', 'Pfanne', 'Schmorgericht', 'Pasta', 'Nudeln', 'Burger', 'Curry', 'Bowl', 'Pizza',
  'Eintopf', 'Auflauf', 'Ofengericht', 'Reis',
])

export interface CourseGuess {
  /** Geschätzter Gang oder `null`, wenn nichts dafür spricht. */
  course: Course | null
  /** `explicit` = am Rezept gesetzt, `tags` = aus Typ/Tags geschätzt. */
  source: 'explicit' | 'tags' | 'none'
  /** Spricht etwas für beide Gänge (z. B. Salat + Hauptgericht)? Dann manuell zuordnen. */
  ambiguous: boolean
}

/**
 * Gang eines Rezepts: zuerst `course`, dann Tags. Bausteine (Saucen, Grundrezepte)
 * sind keine eigenen Gänge, bleiben aber manuell zuordenbar.
 */
export function classifyCourse(recipe: Pick<Recipe, 'course' | 'tags' | 'kind'>): CourseGuess {
  if (recipe.course) return { course: recipe.course, source: 'explicit', ambiguous: false }
  if (recipeKind(recipe) === 'component') return { course: null, source: 'none', ambiguous: false }
  const starter = recipe.tags.some((t) => STARTER_TAGS.has(t))
  const main = recipe.tags.some((t) => MAIN_TAGS.has(t)) || recipe.kind === 'platter'
  if (starter && !main) return { course: 'starter', source: 'tags', ambiguous: false }
  if (main && !starter) return { course: 'main', source: 'tags', ambiguous: false }
  if (main && starter) return { course: 'main', source: 'tags', ambiguous: true }
  return { course: null, source: 'none', ambiguous: false }
}

export const otherCourse = (c: Course): Course => (c === 'starter' ? 'main' : 'starter')

export interface PairingCandidate {
  recipe: Recipe
  guess: CourseGuess
  recommended: boolean
  /** Passt die Ernährung (vegan/vegetarisch) zum Ausgangsrezept? */
  dietMatch: boolean
}

/**
 * Partner-Rezepte für ein Rezept, das als `role` ins Menü kommt. Ohne `showAll`
 * nur Rezepte, die als Gegen-Gang erkannt werden (oder ausdrücklich empfohlen
 * sind). Reihenfolge: empfohlen, gleiche Ernährung, ausdrücklicher Gang, Name.
 */
export function pairingCandidates(recipe: Recipe, role: Course, all: readonly Recipe[], showAll = false): PairingCandidate[] {
  const wanted = otherCourse(role)
  const recommendedIds = new Set(recipe.pairing?.recommendedRecipeIds ?? [])
  const result: PairingCandidate[] = []
  for (const r of all) {
    if (r.id === recipe.id || r.deletedAt) continue
    const guess = classifyCourse(r)
    const recommended = recommendedIds.has(r.id) || (r.pairing?.recommendedRecipeIds ?? []).includes(recipe.id)
    const compatible = r.pairing?.compatibleCourses ? r.pairing.compatibleCourses.includes(role) : true
    const fits = guess.course === wanted && compatible
    if (!showAll && !fits && !recommended) continue
    result.push({ recipe: r, guess, recommended, dietMatch: recipe.baseDiet !== 'vegan' || r.baseDiet === 'vegan' })
  }
  const score = (c: PairingCandidate) =>
    (c.recommended ? 8 : 0) + (c.dietMatch ? 4 : 0) + (c.guess.course === wanted ? 2 : 0) + (c.guess.source === 'explicit' ? 1 : 0)
  return result.sort((a, b) => score(b) - score(a) || a.recipe.name.localeCompare(b.recipe.name, 'de'))
}

// ---------- Referenzen & Diät ----------

export interface MenuParts {
  starter?: Recipe
  main?: Recipe
  /** Gänge, deren Rezept gelöscht wurde oder fehlt. */
  missing: Course[]
}

/** Löst die Rezepte eines Menüs auf; gelöschte Rezepte gelten als fehlend („verwaist“). */
export function resolveMenu(menu: Pick<Menu, 'starterRecipeId' | 'mainRecipeId'>, recipes: ReadonlyMap<string, Recipe>): MenuParts {
  const get = (id: string) => {
    const r = recipes.get(id)
    return r && !r.deletedAt ? r : undefined
  }
  const starter = get(menu.starterRecipeId)
  const main = get(menu.mainRecipeId)
  const missing: Course[] = []
  if (!starter) missing.push('starter')
  if (!main) missing.push('main')
  return { ...(starter ? { starter } : {}), ...(main ? { main } : {}), missing }
}

/** Aktive Add-ons eines Gangs nach Diät-Modus und Auswahl des Menüs. */
export function activeAddons(menu: Pick<Menu, 'dietMode' | 'starterAddonIds' | 'mainAddonIds'>, course: Course, recipe: Recipe): RecipeAddon[] {
  if (menu.dietMode !== 'with-addons') return []
  const picked = course === 'starter' ? menu.starterAddonIds : menu.mainAddonIds
  return recipe.optionalAddons.filter((a) => !picked || picked.includes(a.id))
}

/** Sinnvoller Diät-Modus für zwei Rezepte: vegan nur, wenn beide vegan sind. */
export function defaultDietMode(starter: Recipe, main: Recipe): MenuDietMode {
  return starter.baseDiet === 'vegan' && main.baseDiet === 'vegan' ? 'vegan' : 'vegetarian'
}

export interface MenuWarning {
  kind: 'diet' | 'oven' | 'stove' | 'orphan' | 'timing'
  severity: 'info' | 'warning'
  message: string
  /** Vorschlag für `Menu.starterOffsetMinutes`, der den Konflikt auflöst. */
  suggestedStarterOffset?: number
}

/** Prüft, ob Basis-Ernährung, Diät-Modus und Add-ons zusammenpassen. */
export function checkMenuDiet(menu: Pick<Menu, 'dietMode' | 'starterAddonIds' | 'mainAddonIds'>, starter: Recipe, main: Recipe): MenuWarning[] {
  const warnings: MenuWarning[] = []
  const parts: [Course, Recipe][] = [['starter', starter], ['main', main]]
  if (menu.dietMode === 'vegan')
    for (const [course, r] of parts)
      if (r.baseDiet !== 'vegan')
        warnings.push({ kind: 'diet', severity: 'warning', message: `${COURSE_LABELS[course]} „${r.name}“ ist nur vegetarisch, das Menü soll vegan sein.` })
  if (menu.dietMode === 'with-addons') {
    const s = activeAddons(menu, 'starter', starter)
    const m = activeAddons(menu, 'main', main)
    if (s.length === 0 && m.length === 0)
      warnings.push({ kind: 'diet', severity: 'info', message: 'Keiner der Gänge hat Add-ons – das Menü bleibt vegetarisch.' })
    else if (s.length === 0 || m.length === 0) {
      const [plainCourse, plain] = s.length === 0 ? (['starter', starter] as const) : (['main', main] as const)
      const [, other] = s.length === 0 ? (['main', main] as const) : (['starter', starter] as const)
      const added = (s.length === 0 ? m : s).map((a) => a.name).join(', ')
      warnings.push({
        kind: 'diet',
        severity: 'info',
        message: `Uneinheitlich: ${COURSE_LABELS[plainCourse]} „${plain.name}“ bleibt ${plain.baseDiet === 'vegan' ? 'vegan' : 'vegetarisch'}, „${other.name}“ kommt mit ${added}.`,
      })
    }
  }
  return warnings
}

// ---------- Portionen & Speiseplan ----------

/** Skalierungsfaktor eines Gangs auf die Zielportionen. */
export const scaleFactor = (targetServings: number, recipe: Pick<Recipe, 'servings'>) => targetServings / (recipe.servings || 1)

/** Add-on-Buchungen eines Gangs: alle aktiven Add-ons für alle Portionen. */
export function menuAddonSelections(menu: Menu, course: Course, recipe: Recipe): AddonSelection[] {
  return activeAddons(menu, course, recipe).map((a) => ({ addonId: a.id, servings: menu.targetServings }))
}

/**
 * Die beiden Mahlzeiten, die ein Menü im Speiseplan belegt. Jede ist eine normale
 * Mahlzeit (Einkaufsliste, Vorrat, „Gekocht“ wirken je Gang), verbunden über `menuId`.
 */
export function mealsForMenu(
  menu: Menu,
  parts: { starter: Recipe; main: Recipe },
  target: { date: string; slot: PlannedMeal['slot']; onShoppingList?: boolean },
  newId: () => string,
): Omit<PlannedMeal, 'updatedAt'>[] {
  return (['starter', 'main'] as const).map((course) => {
    const recipe = parts[course]
    return {
      id: newId(),
      date: target.date,
      slot: target.slot,
      recipeId: recipe.id,
      servings: menu.targetServings,
      addonSelections: menuAddonSelections(menu, course, recipe),
      usePrepBase: recipe.usablePrepBases.length > 0,
      ...(target.onShoppingList ? { onShoppingList: true } : {}),
      menuId: menu.id,
      menuCourse: course,
    }
  })
}

/**
 * Gruppiert die Mahlzeiten eines Slots: Gänge desselben Menüs stehen zusammen
 * (Vorspeise vor Hauptspeise), alle anderen einzeln. Menüs, die es nicht mehr
 * gibt, gelten als entkoppelt.
 */
export function groupSlotMeals<M extends Pick<PlannedMeal, 'id' | 'menuId' | 'menuCourse'>>(
  meals: readonly M[],
  menuExists: (id: string) => boolean,
): { menuId?: string; meals: M[] }[] {
  const groups: { menuId?: string; meals: M[] }[] = []
  const byMenu = new Map<string, { menuId?: string; meals: M[] }>()
  for (const meal of meals) {
    if (meal.menuId && menuExists(meal.menuId)) {
      const g = byMenu.get(meal.menuId)
      if (g) g.meals.push(meal)
      else {
        const created = { menuId: meal.menuId, meals: [meal] }
        byMenu.set(meal.menuId, created)
        groups.push(created)
      }
    } else groups.push({ meals: [meal] })
  }
  for (const g of byMenu.values()) g.meals.sort((a, b) => courseRank(a.menuCourse) - courseRank(b.menuCourse))
  return groups
}
const courseRank = (c?: Course) => (c === 'starter' ? 0 : c === 'main' ? 1 : 2)

// ---------- Gemeinsame Timeline ----------

/** Puffer zwischen Vorspeise und Hauptspeise beim gestaffelten Servieren. */
export const STAGE_GAP_MINUTES = 15
/** Präfixe für eindeutige Schritt- und Add-on-IDs in der Menü-Timeline. */
export const COURSE_PREFIX: Record<Course, string> = { starter: 'v~', main: 'h~' }

const endOf = (s: RecipeStep) => s.startMinute + s.durationMinutes

/** Schritte eines Gangs, die mit den Add-on-Einstellungen sichtbar sind. */
function visibleSteps(recipe: Recipe, addons: readonly RecipeAddon[]): RecipeStep[] {
  const ids = new Set(addons.map((a) => a.id))
  return recipe.steps.filter((s) => !s.isAddonStep || (s.addonId !== undefined && ids.has(s.addonId)))
}

const spanOf = (steps: readonly RecipeStep[]) => Math.max(0, ...steps.map(endOf))

/** Schritte ohne Nachfolger (die letzten eines Gangs). */
function sinks(steps: readonly RecipeStep[]): RecipeStep[] {
  const hasSuccessor = new Set(steps.flatMap((s) => s.dependsOn))
  const end = spanOf(steps)
  const open = steps.filter((s) => !hasSuccessor.has(s.id))
  // Bevorzugt die, die am Ende liegen (sonst z. B. ein frühes, loses Vorbereiten)
  const atEnd = open.filter((s) => endOf(s) === end)
  return atEnd.length ? atEnd : open
}

/** Schritte ohne Vorgänger (die ersten eines Gangs). */
function roots(steps: readonly RecipeStep[]): RecipeStep[] {
  const ids = new Set(steps.map((s) => s.id))
  return steps.filter((s) => !s.dependsOn.some((d) => ids.has(d)))
}

/** Versatz beider Gänge (Minuten ab Kochbeginn) für den gewählten Ablauf. */
export function courseOffsets(menu: Pick<Menu, 'timingMode' | 'starterOffsetMinutes'>, starterSpan: number, mainSpan: number): Record<Course, number> {
  let starter = 0
  let main = 0
  if (menu.timingMode === 'parallel') {
    starter = Math.max(0, mainSpan - starterSpan)
    main = Math.max(0, starterSpan - mainSpan)
  } else if (menu.timingMode === 'sequential') {
    main = starterSpan
  } else {
    starter = Math.max(0, mainSpan - STAGE_GAP_MINUTES - starterSpan)
    main = Math.max(0, starterSpan + STAGE_GAP_MINUTES - mainSpan)
  }
  starter += menu.starterOffsetMinutes ?? 0
  const shift = Math.min(0, starter, main)
  return { starter: starter - shift, main: main - shift }
}

const ns = (course: Course, id: string) => `${COURSE_PREFIX[course]}${id}`

function namespaceSteps(course: Course, steps: readonly RecipeStep[], offset: number): RecipeStep[] {
  const visible = new Set(steps.map((s) => s.id))
  return steps.map((s) => ({
    ...s,
    id: ns(course, s.id),
    title: `${COURSE_LABELS[course]} · ${s.title}`,
    startMinute: s.startMinute + offset,
    dependsOn: s.dependsOn.filter((d) => visible.has(d)).map((d) => ns(course, d)),
    ...(s.addonId ? { addonId: ns(course, s.addonId) } : {}),
  }))
}

function scaleIngredients(ings: readonly Ingredient[], factor: number, course: Course): Ingredient[] {
  return ings.map((i) => ({ ...i, id: ns(course, i.id), amount: i.amount * factor }))
}

export interface MenuTimeline {
  /** Kochbares Gesamt-Rezept (Schritt-IDs mit Gang-Präfix), für den Swimlane-Kochmodus. */
  recipe: Recipe
  offsets: Record<Course, number>
  /** Vorab zubereitete Vorspeise – nicht in der Timeline. */
  prepAhead?: Recipe
  /** Probleme beim Zusammenführen (z. B. zirkuläre Abhängigkeiten). */
  errors: string[]
}

/**
 * Führt die Schritte beider Gänge zu einem Ablauf zusammen:
 * IDs bekommen ein Gang-Präfix (`v~`/`h~`), Add-on-Schritte erscheinen nur für
 * aktive Add-ons, der Versatz folgt dem Ablauf-Modus. Zusätzliche Kanten sichern
 * die Reihenfolge: nacheinander = Hauptspeise erst nach der Vorspeise; gestaffelt =
 * Vorspeise fertig vor dem letzten Schritt der Hauptspeise.
 */
export function buildMenuTimeline(menu: Menu, starter: Recipe, main: Recipe): MenuTimeline {
  const sAddons = activeAddons(menu, 'starter', starter)
  const mAddons = activeAddons(menu, 'main', main)
  const prepAhead = Boolean(menu.starterPrepAhead)
  const sSteps = prepAhead ? [] : visibleSteps(starter, sAddons)
  const mSteps = visibleSteps(main, mAddons)
  const offsets = prepAhead ? { starter: 0, main: 0 } : courseOffsets(menu, spanOf(sSteps), spanOf(mSteps))

  const starterSteps = namespaceSteps('starter', sSteps, offsets.starter)
  const mainSteps = namespaceSteps('main', mSteps, offsets.main)
  if (starterSteps.length && mainSteps.length && menu.timingMode !== 'parallel') {
    const before = sinks(starterSteps).map((s) => s.id)
    const targets = menu.timingMode === 'sequential' ? roots(mainSteps) : sinks(mainSteps)
    for (const t of targets) t.dependsOn = [...new Set([...t.dependsOn, ...before])]
  }
  const steps = [...starterSteps, ...mainSteps]

  const sFactor = scaleFactor(menu.targetServings, starter)
  const mFactor = scaleFactor(menu.targetServings, main)
  const prepBases = new Map<string, RecipePrepBase>()
  for (const b of [...(prepAhead ? [] : starter.usablePrepBases), ...main.usablePrepBases]) {
    const prev = prepBases.get(b.prepItemId)
    prepBases.set(b.prepItemId, { prepItemId: b.prepItemId, unitsPerServing: (prev?.unitsPerServing ?? 0) + b.unitsPerServing })
  }
  const addon = (course: Course, a: RecipeAddon): RecipeAddon => ({
    id: ns(course, a.id),
    name: `${a.name} (${COURSE_LABELS[course]})`,
    ingredients: scaleIngredients(a.ingredients, 1, course),
  })

  const recipe: Recipe = {
    id: `menu:${menu.id}`,
    name: menu.name,
    description: menu.notes ?? '',
    baseDiet: starter.baseDiet === 'vegan' && main.baseDiet === 'vegan' ? 'vegan' : 'vegetarian',
    servings: menu.targetServings,
    tags: [],
    ingredients: [
      ...(prepAhead ? [] : scaleIngredients(starter.ingredients, sFactor, 'starter')),
      ...scaleIngredients(main.ingredients, mFactor, 'main'),
    ],
    optionalAddons: [...sAddons.map((a) => addon('starter', a)), ...mAddons.map((a) => addon('main', a))],
    usablePrepBases: [...prepBases.values()],
    steps,
    updatedAt: menu.updatedAt,
  }
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of steps) {
    if (ids.has(s.id)) errors.push(`Schritt-ID „${s.id}“ ist doppelt.`)
    ids.add(s.id)
  }
  const cycle = findDependencyCycle(steps)
  if (cycle) errors.push(`Zirkuläre Abhängigkeit: ${cycle.join(' → ')}`)
  return { recipe, offsets, ...(prepAhead ? { prepAhead: starter } : {}), errors }
}

// ---------- Konflikte ----------

/** Liest die erste Temperaturangabe (°C) aus Titel/Beschreibung eines Schritts. */
export function stepTemperature(step: Pick<RecipeStep, 'title' | 'description'>): number | undefined {
  const m = `${step.title} ${step.description}`.match(/(\d{2,3})\s*°\s*C?/)
  return m ? Number(m[1]) : undefined
}

/** Ab diesem Temperatur-Unterschied passt der Ofen nicht für beide Gänge. */
export const OVEN_TEMP_TOLERANCE = 20
/** Gleichzeitig nutzbare Kochstellen. */
export const STOVE_BURNERS = 4

const courseOf = (id: string): Course => (id.startsWith(COURSE_PREFIX.starter) ? 'starter' : 'main')

/**
 * Erkennt Ressourcen-Konflikte in der Menü-Timeline (nominaler Ablauf):
 * - Ofen gleichzeitig von beiden Gängen belegt → Warnung (bei gleicher Temperatur nur Hinweis)
 *   mit Vorschlag, die Vorspeise so zu verschieben, dass die Ofenzeiten nicht mehr überlappen.
 * - Mehr als vier Kochstellen gleichzeitig → Warnung.
 */
export function detectMenuConflicts(timeline: Pick<MenuTimeline, 'recipe'>, currentStarterOffset = 0): MenuWarning[] {
  const steps = timeline.recipe.steps
  const warnings: MenuWarning[] = []
  const oven = steps.filter((s) => s.lane === 'oven')
  const sOven = oven.filter((s) => courseOf(s.id) === 'starter')
  const mOven = oven.filter((s) => courseOf(s.id) === 'main')
  const name = (s: RecipeStep) => s.title.replace(/^[^·]+· /, '')
  for (const a of sOven)
    for (const b of mOven) {
      const from = Math.max(a.startMinute, b.startMinute)
      const to = Math.min(endOf(a), endOf(b))
      if (to <= from) continue
      const ta = stepTemperature(a)
      const tb = stepTemperature(b)
      if (ta !== undefined && tb !== undefined && Math.abs(ta - tb) <= OVEN_TEMP_TOLERANCE) {
        warnings.push({
          kind: 'oven',
          severity: 'info',
          message: `Ofen geteilt (Min. ${from}–${to}): „${name(a)}“ und „${name(b)}“ bei ähnlicher Temperatur (${ta} / ${tb} °C).`,
        })
        continue
      }
      // Kleinste Verschiebung der Vorspeise: vor den Ofenschritt der Hauptspeise oder danach
      const earlier = b.startMinute - endOf(a)
      const later = endOf(b) - a.startMinute
      const delta = Math.abs(earlier) <= Math.abs(later) ? earlier : later
      const temps = ta !== undefined && tb !== undefined ? ` (${ta} °C vs. ${tb} °C)` : ''
      warnings.push({
        kind: 'oven',
        severity: 'warning',
        message: `Ofen-Konflikt Min. ${from}–${to}: Vorspeise „${name(a)}“ und Hauptspeise „${name(b)}“ brauchen den Ofen gleichzeitig${temps}. Vorschlag: Vorspeise ${Math.abs(delta)} Min. ${delta < 0 ? 'früher' : 'später'} starten.`,
        suggestedStarterOffset: currentStarterOffset + delta,
      })
    }

  const stove = steps.filter((s) => s.lane === 'stove')
  const edges = [...new Set(stove.flatMap((s) => [s.startMinute]))].sort((x, y) => x - y)
  for (const t of edges) {
    const busy = stove.filter((s) => s.startMinute <= t && endOf(s) > t)
    if (busy.length > STOVE_BURNERS && busy.some((s) => courseOf(s.id) === 'starter') && busy.some((s) => courseOf(s.id) === 'main')) {
      warnings.push({ kind: 'stove', severity: 'warning', message: `Ab Min. ${t} laufen ${busy.length} Herd-Schritte gleichzeitig – mehr als ${STOVE_BURNERS} Kochstellen.` })
      break
    }
  }
  return warnings
}

/** Alle Hinweise zu einem Menü: verwaiste Gänge, Diät und Ressourcen-Konflikte. */
export function menuWarnings(menu: Menu, recipes: ReadonlyMap<string, Recipe>): MenuWarning[] {
  const parts = resolveMenu(menu, recipes)
  if (!parts.starter || !parts.main)
    return parts.missing.map((c) => ({
      kind: 'orphan' as const,
      severity: 'warning' as const,
      message: `Verwaist: Die ${COURSE_LABELS[c]} wurde gelöscht. Wähle ein neues Rezept oder lösche das Menü.`,
    }))
  const timeline = buildMenuTimeline(menu, parts.starter, parts.main)
  return [
    ...checkMenuDiet(menu, parts.starter, parts.main),
    ...(menu.starterPrepAhead ? [] : detectMenuConflicts(timeline, menu.starterOffsetMinutes ?? 0)),
    ...timeline.errors.map((message) => ({ kind: 'timing' as const, severity: 'warning' as const, message })),
  ]
}

/** Vorschlag für den Menünamen. */
export const defaultMenuName = (starter: Pick<Recipe, 'name'>, main: Pick<Recipe, 'name'>) => `${starter.name} + ${main.name}`

// ---------- Vorspeise im Speiseplan ergänzen ----------

/**
 * Darf zu dieser geplanten Mahlzeit eine Vorspeise ergänzt werden? Nur bei
 * Rezept-Gerichten, die noch nicht gekocht und nicht schon Teil eines Menüs sind
 * und nicht selbst als Vorspeise oder Baustein gelten.
 */
export function canAddStarter(
  meal: Pick<PlannedMeal, 'recipeId' | 'cookedAt' | 'combo' | 'custom' | 'menuId'>,
  recipe: Recipe | undefined,
  menuExists: (id: string) => boolean,
): boolean {
  if (!recipe || recipe.deletedAt || meal.cookedAt || meal.combo || meal.custom) return false
  if (meal.menuId && menuExists(meal.menuId)) return false
  if (recipeKind(recipe) === 'component') return false
  return classifyCourse(recipe).course !== 'starter' || recipe.course === 'main'
}

/** Ist das Rezept als Vorspeise erkannt? (Filter in der Auswahl.) */
export const isStarterCandidate = (recipe: Pick<Recipe, 'course' | 'tags' | 'kind'>) => classifyCourse(recipe).course === 'starter'

/**
 * Menü-Entwurf, wenn zu einer geplanten Hauptspeise eine Vorspeise kommt:
 * Portionen und gebuchte Add-ons der Hauptspeise bleiben, die Vorspeise ohne Add-ons.
 */
export function starterMenuDraft(
  meal: Pick<PlannedMeal, 'servings' | 'addonSelections'>,
  main: Recipe,
  starter: Recipe,
): Omit<Menu, 'id' | 'createdAt' | 'updatedAt'> {
  const addonIds = meal.addonSelections.filter((s) => s.servings > 0).map((s) => s.addonId)
  return {
    name: defaultMenuName(starter, main),
    starterRecipeId: starter.id,
    mainRecipeId: main.id,
    targetServings: Math.max(1, meal.servings),
    dietMode: addonIds.length ? 'with-addons' : defaultDietMode(starter, main),
    ...(addonIds.length ? { mainAddonIds: addonIds, starterAddonIds: [] } : {}),
    timingMode: 'staged',
  }
}
