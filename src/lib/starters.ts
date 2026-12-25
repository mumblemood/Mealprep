import type { Course, CourseShares, PlannedMeal, Recipe } from '../types'
import { recipeKind } from './recipeKind'

// ---------- Gang eines Rezepts ----------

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
  /** Spricht etwas für beide Gänge (z. B. Salat + Hauptgericht)? */
  ambiguous: boolean
}

/**
 * Gang eines Rezepts: zuerst `course`, dann Tags. Bausteine und Kochbasen
 * sind kein eigener Gang.
 */
export function classifyCourse(recipe: Pick<Recipe, 'course' | 'tags' | 'kind'>): CourseGuess {
  if (recipe.course) return { course: recipe.course, source: 'explicit', ambiguous: false }
  const kind = recipeKind(recipe)
  if (kind === 'component' || kind === 'base') return { course: null, source: 'none', ambiguous: false }
  const starter = recipe.tags.some((t) => STARTER_TAGS.has(t))
  const main = recipe.tags.some((t) => MAIN_TAGS.has(t)) || recipe.kind === 'platter'
  if (starter && !main) return { course: 'starter', source: 'tags', ambiguous: false }
  if (main && !starter) return { course: 'main', source: 'tags', ambiguous: false }
  if (main && starter) return { course: 'main', source: 'tags', ambiguous: true }
  return { course: null, source: 'none', ambiguous: false }
}

/** Ist das Rezept als Vorspeise erkannt? (Filter „Nur Vorspeisen“.) */
export const isStarterCandidate = (recipe: Pick<Recipe, 'course' | 'tags' | 'kind'>) => classifyCourse(recipe).course === 'starter'

// ---------- Vorspeise im Planer ----------

type SlotMeal = Pick<PlannedMeal, 'id' | 'starterForMealId' | 'menuId' | 'menuCourse'>

export interface MealWithStarters<M> {
  meal: M
  /** Vorspeisen, die zu dieser Mahlzeit gehören (eingerückt darüber/darunter). */
  starters: M[]
}

/**
 * Ordnet die Mahlzeiten eines Slots: Vorspeisen hängen an ihrer Hauptspeise
 * (`starterForMealId`, bei alten Menü-Einträgen über gleiche `menuId`). Fehlt die
 * Hauptspeise im Slot (gelöscht, verschoben), steht die Vorspeise für sich.
 */
export function groupStarters<M extends SlotMeal>(meals: readonly M[]): MealWithStarters<M>[] {
  const ids = new Set(meals.map((m) => m.id))
  const legacyMain = new Map<string, string>()
  for (const m of meals) if (m.menuId && m.menuCourse === 'main') legacyMain.set(m.menuId, m.id)
  const parentOf = (m: M): string | undefined => {
    if (m.starterForMealId && ids.has(m.starterForMealId) && m.starterForMealId !== m.id) return m.starterForMealId
    if (m.menuId && m.menuCourse === 'starter') return legacyMain.get(m.menuId)
    return undefined
  }
  const starters = new Map<string, M[]>()
  const top: M[] = []
  for (const m of meals) {
    const parent = parentOf(m)
    if (parent) starters.set(parent, [...(starters.get(parent) ?? []), m])
    else top.push(m)
  }
  return top.map((meal) => ({ meal, starters: starters.get(meal.id) ?? [] }))
}

/** Vorspeisen, die im selben Slot zu dieser Mahlzeit gehören. */
export function startersOf(meals: readonly PlannedMeal[], mealId: string): PlannedMeal[] {
  const meal = meals.find((m) => m.id === mealId)
  if (!meal) return []
  const inSlot = meals.filter((m) => !m.deletedAt && m.date === meal.date && m.slot === meal.slot)
  return groupStarters(inSlot).find((g) => g.meal.id === mealId)?.starters ?? []
}

/**
 * Plan, wie er nach dem Speichern des Entwurfs aussieht: Der Entwurf ersetzt seine
 * Mahlzeit (oder kommt dazu), und ihre Vorspeisen stehen am selben Tag und Slot.
 */
export function applyMealDraft(meals: readonly PlannedMeal[], draft: Omit<PlannedMeal, 'updatedAt'>): PlannedMeal[] {
  const moving = new Set(startersOf(meals, draft.id).map((s) => s.id))
  return [
    ...meals.filter((m) => m.id !== draft.id).map((m) => (moving.has(m.id) ? { ...m, date: draft.date, slot: draft.slot } : m)),
    { ...draft, updatedAt: meals.find((m) => m.id === draft.id)?.updatedAt ?? '' },
  ]
}

// ---------- Mengen bei Vor- und Hauptspeise ----------

/** Standard-Anteile der üblichen Menge, wenn eine Vorspeise zur Hauptspeise dazukommt (je Haushalt einstellbar). */
export const DEFAULT_COURSE_SHARES: CourseShares = {
  main: 0.75,
  /** Rezept, das als Vorspeise erkannt ist – die Portion ist schon klein. */
  starter: 0.75,
  /** Normales Gericht, das als Vorspeise dient. */
  dishAsStarter: 0.25,
}

/** Gespeicherte Anteile mit Standardwerten auffüllen; ungültige Werte werden ignoriert. */
export function resolveCourseShares(stored: Partial<CourseShares> | undefined): CourseShares {
  const pick = (key: keyof CourseShares) => {
    const v = stored?.[key]
    return typeof v === 'number' && v > 0 && v <= 1 ? v : DEFAULT_COURSE_SHARES[key]
  }
  return { main: pick('main'), starter: pick('starter'), dishAsStarter: pick('dishAsStarter') }
}

type ShareMeal = SlotMeal & Pick<PlannedMeal, 'date' | 'slot' | 'recipeId' | 'custom' | 'deletedAt'>

/**
 * Mengen-Anteil je Mahlzeit (ID → Faktor), damit Vor- und Hauptspeise zusammen
 * etwa eine normale Mahlzeit ergeben. Enthält nur Mahlzeiten mit angepasster
 * Menge; alle anderen zählen voll. Freie Gerichte bleiben unverändert, weil ihre
 * Mengen von Hand für die ganze Mahlzeit eingetragen sind.
 */
export function portionShares(
  meals: readonly ShareMeal[],
  recipes: ReadonlyMap<string, Pick<Recipe, 'course' | 'tags' | 'kind'>>,
  courseShares: CourseShares = DEFAULT_COURSE_SHARES,
): Map<string, number> {
  const slots = new Map<string, ShareMeal[]>()
  for (const m of meals) {
    if (m.deletedAt) continue
    const key = `${m.date}|${m.slot}`
    slots.set(key, [...(slots.get(key) ?? []), m])
  }
  const shares = new Map<string, number>()
  const set = (id: string, share: number) => {
    if (share !== 1) shares.set(id, share)
  }
  for (const inSlot of slots.values())
    for (const { meal, starters } of groupStarters(inSlot)) {
      if (starters.length === 0) continue
      if (!meal.custom) set(meal.id, courseShares.main)
      for (const s of starters) {
        if (s.custom) continue
        const recipe = recipes.get(s.recipeId)
        set(s.id, recipe && !isStarterCandidate(recipe) ? courseShares.dishAsStarter : courseShares.starter)
      }
    }
  return shares
}

/** „75 %“ */
export const formatShare = (share: number) => `${Math.round(share * 100)} %`

/**
 * Darf zu dieser Mahlzeit eine Vorspeise dazukommen? Zu jedem noch nicht
 * gekochten Eintrag – mit Rezept, ohne Rezept, Bauküche-Teller oder Baustein.
 */
export function canAddStarter(meal: Pick<PlannedMeal, 'cookedAt' | 'deletedAt'>): boolean {
  return !meal.cookedAt && !meal.deletedAt
}

/** Neue Vorspeise zu einer geplanten Mahlzeit: selber Slot und gleiche Portionen; mit Rezept oder frei (nur Name). */
export function starterMealFor(
  main: Pick<PlannedMeal, 'id' | 'date' | 'slot' | 'servings' | 'onShoppingList'>,
  starter: Pick<Recipe, 'id' | 'usablePrepBases'> | { custom: string },
  id: string,
): Omit<PlannedMeal, 'updatedAt'> {
  const free = 'custom' in starter
  return {
    id,
    date: main.date,
    slot: main.slot,
    recipeId: free ? '' : starter.id,
    ...(free ? { custom: { name: starter.custom.trim(), ingredients: [] } } : {}),
    servings: main.servings,
    addonSelections: [],
    usePrepBase: !free && starter.usablePrepBases.length > 0,
    ...(main.onShoppingList ? { onShoppingList: true } : {}),
    starterForMealId: main.id,
  }
}
