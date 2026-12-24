import {
  BASE_DIETS,
  LANES,
  type Course,
  type RecipePairing,
  SHOPPING_CATEGORIES,
  type Ingredient,
  type Lane,
  type Recipe,
  type RecipeAddon,
  type RecipeStep,
  type ShoppingCategory,
} from '../types'
import { newId } from './ids'
import { isRecipeImageUrl } from './recipeImages'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const optStr = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)

function normalizeIngredient(v: unknown): Ingredient {
  const o = isObj(v) ? v : {}
  const category = (SHOPPING_CATEGORIES as readonly string[]).includes(str(o.category))
    ? (o.category as ShoppingCategory)
    : 'Sonstiges'
  const covered = optStr(o.coveredByPrepBaseId)
  return {
    id: str(o.id) || newId(),
    name: str(o.name).trim(),
    amount: num(o.amount),
    unit: str(o.unit),
    category,
    ...(covered ? { coveredByPrepBaseId: covered } : {}),
  }
}

function normalizeAddon(v: unknown): RecipeAddon {
  const o = isObj(v) ? v : {}
  return { id: str(o.id) || newId(), name: str(o.name).trim(), ingredients: arr(o.ingredients).map(normalizeIngredient) }
}

function normalizeStep(v: unknown): RecipeStep {
  const o = isObj(v) ? v : {}
  const lane = (LANES as readonly string[]).includes(str(o.lane)) ? (o.lane as Lane) : 'prep'
  const skip = optStr(o.skippableWithPrepBaseId)
  const addonId = optStr(o.addonId)
  return {
    id: str(o.id) || newId(),
    lane,
    startMinute: num(o.startMinute),
    durationMinutes: num(o.durationMinutes),
    title: str(o.title).trim(),
    description: str(o.description),
    dependsOn: arr(o.dependsOn).filter((d): d is string => typeof d === 'string'),
    ...(skip ? { skippableWithPrepBaseId: skip } : {}),
    ...(o.isAddonStep === true ? { isAddonStep: true } : {}),
    ...(addonId ? { addonId } : {}),
  }
}

/** Bringt beliebiges (z. B. importiertes) JSON in die Rezeptform; fehlende Felder bekommen Defaults. */
export function normalizeRecipe(v: unknown): Recipe {
  const o = isObj(v) ? v : {}
  return {
    id: str(o.id) || newId(),
    name: str(o.name).trim(),
    description: str(o.description),
    baseDiet: BASE_DIETS.find((d) => d === o.baseDiet) ?? 'vegetarian',
    servings: num(o.servings, 2),
    tags: arr(o.tags).filter((t): t is string => typeof t === 'string'),
    ingredients: arr(o.ingredients).map(normalizeIngredient),
    optionalAddons: arr(o.optionalAddons).map(normalizeAddon),
    usablePrepBases: arr(o.usablePrepBases)
      .filter(isObj)
      .map((b) => ({ prepItemId: str(b.prepItemId), unitsPerServing: num(b.unitsPerServing, 1) }))
      .filter((b) => b.prepItemId !== ''),
    steps: arr(o.steps).map(normalizeStep),
    ...(isRecipeImageUrl(o.imageUrl) ? { imageUrl: o.imageUrl.trim() } : {}),
    ...(optStr(o.tips)?.trim() ? { tips: str(o.tips).trim() } : {}),
    ...(o.favorite === true ? { favorite: true } : {}),
    ...(isObj(o.source) && str(o.source.name).trim()
      ? { source: { name: str(o.source.name).trim(), ...(optStr(o.source.url)?.trim() ? { url: str(o.source.url).trim() } : {}) } }
      : {}),
    ...(o.kind === 'dish' || o.kind === 'component' || o.kind === 'base' || o.kind === 'platter' ? { kind: o.kind } : {}),
    ...(typeof o.alsoBase === 'boolean' ? { alsoBase: o.alsoBase } : {}),
    ...(Array.isArray(o.components)
      ? {
          components: arr(o.components)
            .filter(isObj)
            .map((c) => ({ recipeId: str(c.recipeId), portionsPerServing: num(c.portionsPerServing, 1) }))
            .filter((c) => c.recipeId !== ''),
        }
      : {}),
    ...(o.course === 'starter' || o.course === 'main' ? { course: o.course } : {}),
    ...normalizePairing(o.pairing),
    updatedAt: str(o.updatedAt) || new Date().toISOString(),
  }
}

const isCourse = (v: unknown): v is Course => v === 'starter' || v === 'main'

/** Übernimmt Paarungs-Hinweise nur, wenn sie etwas enthalten. */
function normalizePairing(v: unknown): { pairing?: RecipePairing } {
  if (!isObj(v)) return {}
  const compatibleCourses = arr(v.compatibleCourses).filter(isCourse)
  const recommendedRecipeIds = arr(v.recommendedRecipeIds).filter((id): id is string => typeof id === 'string' && id !== '')
  if (!compatibleCourses.length && !recommendedRecipeIds.length) return {}
  return {
    pairing: {
      ...(compatibleCourses.length ? { compatibleCourses } : {}),
      ...(recommendedRecipeIds.length ? { recommendedRecipeIds } : {}),
    },
  }
}

/** Findet einen Zyklus in den Schritt-Abhängigkeiten (oder `null`). */
export function findDependencyCycle(steps: RecipeStep[]): string[] | null {
  const byId = new Map(steps.map((s) => [s.id, s]))
  const state = new Map<string, 'visiting' | 'done'>()
  const path: string[] = []
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 'done') return null
    if (state.get(id) === 'visiting') return [...path.slice(path.indexOf(id)), id]
    state.set(id, 'visiting')
    path.push(id)
    for (const dep of byId.get(id)?.dependsOn ?? []) {
      if (!byId.has(dep)) continue
      const cycle = visit(dep)
      if (cycle) return cycle
    }
    path.pop()
    state.set(id, 'done')
    return null
  }
  for (const s of steps) {
    const cycle = visit(s.id)
    if (cycle) return cycle
  }
  return null
}

/** Fachliche Prüfung; liefert verständliche Fehlermeldungen (leer = gültig). */
export function validateRecipe(r: Recipe): string[] {
  const errors: string[] = []
  if (!r.name.trim()) errors.push('Rezept braucht einen Namen.')
  if (!(r.servings > 0)) errors.push('Portionen müssen größer als 0 sein.')
  if (r.imageUrl !== undefined && !isRecipeImageUrl(r.imageUrl)) errors.push('Bild-URL ist ungültig (muss mit https:// beginnen).')
  r.ingredients.forEach((i, n) => {
    if (!i.name.trim()) errors.push(`Zutat ${n + 1} hat keinen Namen.`)
    if (i.amount < 0) errors.push(`Zutat „${i.name}“ hat eine negative Menge.`)
  })
  for (const c of r.components ?? []) {
    if (c.recipeId === r.id) errors.push('Eine Tafel kann nicht sich selbst als Baustein enthalten.')
    if (!(c.portionsPerServing > 0)) errors.push('Bausteine einer Tafel brauchen eine Menge > 0 pro Person.')
  }
  r.optionalAddons.forEach((a, n) => {
    if (!a.name.trim()) errors.push(`Add-on ${n + 1} hat keinen Namen.`)
  })
  const stepIds = new Set<string>()
  const addonIds = new Set(r.optionalAddons.map((a) => a.id))
  for (const s of r.steps) {
    const label = s.title || s.id
    if (stepIds.has(s.id)) errors.push(`Schritt-ID „${s.id}“ ist doppelt.`)
    stepIds.add(s.id)
    if (!s.title.trim()) errors.push('Ein Schritt hat keinen Titel.')
    if (!(s.durationMinutes > 0)) errors.push(`Schritt „${label}“ braucht eine Dauer > 0.`)
    if (s.startMinute < 0) errors.push(`Schritt „${label}“ hat einen negativen Start.`)
    if (s.isAddonStep && (!s.addonId || !addonIds.has(s.addonId)))
      errors.push(`Add-on-Schritt „${label}“ verweist auf kein Add-on.`)
  }
  for (const s of r.steps) {
    for (const d of s.dependsOn) {
      if (!stepIds.has(d)) errors.push(`Schritt „${s.title || s.id}“ hängt von unbekanntem Schritt „${d}“ ab.`)
      if (d === s.id) errors.push(`Schritt „${s.title || s.id}“ hängt von sich selbst ab.`)
    }
  }
  const cycle = findDependencyCycle(r.steps)
  if (cycle && cycle.length > 2) errors.push(`Zirkuläre Abhängigkeit: ${cycle.join(' → ')}`)
  return errors
}

export interface RecipeImportResult {
  recipes: Recipe[]
  errors: string[]
  /**
   * Bilder für bereits vorhandene Rezepte (z. B. eingebaute Beispielrezepte),
   * aus `{ images: { [rezeptId]: url } }`. Werden nur gesetzt, wenn das
   * Rezept noch kein Bild hat.
   */
  images: Record<string, string>
}

/**
 * Akzeptiert ein einzelnes Rezept, ein Array, `{ recipes: [...] }` oder einen
 * kompletten Bauküche-Snapshot.
 */
export function parseRecipeImport(text: string): RecipeImportResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { recipes: [], errors: ['Datei ist kein gültiges JSON.'], images: {} }
  }
  const images: Record<string, string> = {}
  if (isObj(data) && isObj(data.images)) {
    for (const [id, url] of Object.entries(data.images)) if (isRecipeImageUrl(url)) images[id] = url.trim()
  }
  const raw = Array.isArray(data)
    ? data
    : isObj(data) && Array.isArray(data.recipes)
      ? data.recipes
      : isObj(data) && isObj(data.images)
        ? []
        : [data]
  if (raw.length === 0 && Object.keys(images).length === 0) return { recipes: [], errors: ['Keine Rezepte gefunden.'], images }
  const recipes: Recipe[] = []
  const errors: string[] = []
  raw.forEach((item, i) => {
    const recipe = normalizeRecipe(item)
    const problems = validateRecipe(recipe)
    if (problems.length) errors.push(`Rezept ${i + 1} (${recipe.name || 'ohne Namen'}): ${problems.join(' ')}`)
    else recipes.push(recipe)
  })
  return { recipes, errors, images }
}

/** Nominale Gesamtdauer (ohne Baukasten-Abkürzungen, ohne Add-ons). */
export function nominalDuration(r: Recipe): number {
  return r.steps.filter((s) => !s.isAddonStep).reduce((max, s) => Math.max(max, s.startMinute + s.durationMinutes), 0)
}
