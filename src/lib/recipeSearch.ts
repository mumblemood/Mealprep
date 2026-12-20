import type { PlannedMeal, Recipe } from '../types'

/** Kleinschreibung, Akzente weg, Umlaute/ß auf Grundform – „kurbis“ findet „Kürbis“. */
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Bewertet, wie gut ein Rezept zur Suche passt (0 = kein Treffer).
 * Jedes Suchwort muss irgendwo vorkommen (Name, Tag, Zutat, Add-on, Beschreibung);
 * Treffer im Namen – besonders am Wortanfang – zählen am meisten.
 */
export function recipeMatchScore(recipe: Recipe, query: string): number {
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  if (words.length === 0) return 1
  const name = normalizeSearch(recipe.name)
  const tags = recipe.tags.map(normalizeSearch)
  const ingredients = [...recipe.ingredients, ...recipe.optionalAddons.flatMap((a) => a.ingredients)].map((i) => normalizeSearch(i.name))
  const addons = recipe.optionalAddons.map((a) => normalizeSearch(a.name))
  const description = normalizeSearch(recipe.description)

  let score = 0
  for (const w of words) {
    const wordStart = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
    if (name.startsWith(w)) score += 100
    else if (wordStart.test(name)) score += 60
    else if (name.includes(w)) score += 40
    else if (tags.some((t) => t.includes(w))) score += 25
    else if (ingredients.some((i) => i.includes(w)) || addons.some((a) => a.includes(w))) score += 15
    else if (description.includes(w)) score += 5
    else return 0
  }
  return score
}

/** Letztes Plan-Datum je Rezept (ISO-Datum, lexikografisch vergleichbar). */
export function lastPlannedDates(meals: Pick<PlannedMeal, 'recipeId' | 'date'>[]): Map<string, string> {
  const last = new Map<string, string>()
  for (const m of meals) {
    const prev = last.get(m.recipeId)
    if (!prev || m.date > prev) last.set(m.recipeId, m.date)
  }
  return last
}

/** Rezepte, die zuletzt eingeplant wurden – neueste zuerst. */
export function recentlyPlanned(recipes: Recipe[], lastPlanned: Map<string, string>, limit = 4): Recipe[] {
  return recipes
    .filter((r) => lastPlanned.has(r.id))
    .sort((a, b) => (lastPlanned.get(b.id) ?? '').localeCompare(lastPlanned.get(a.id) ?? ''))
    .slice(0, limit)
}

/** Filtert und sortiert: beste Treffer zuerst, bei Gleichstand zuletzt geplante, dann alphabetisch. */
export function searchRecipes(recipes: Recipe[], query: string, lastPlanned: Map<string, string> = new Map()): Recipe[] {
  return recipes
    .map((r) => ({ r, score: recipeMatchScore(r, query) }))
    .filter((x) => x.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (lastPlanned.get(b.r.id) ?? '').localeCompare(lastPlanned.get(a.r.id) ?? '') ||
        a.r.name.localeCompare(b.r.name, 'de'),
    )
    .map((x) => x.r)
}
