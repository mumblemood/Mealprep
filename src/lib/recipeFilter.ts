import type { Recipe, RecipeKind } from '../types'
import { matchesKinds, shuffleRank, type SortMode } from './recipeKind'
import { normalizeSearch, recipeMatchScore } from './recipeSearch'
import { recipeSource, sourceAuthorKey } from './recipeSource'
import { FROM_STOCK_PERCENT } from './pantry'
import { nominalDuration } from './recipeValidation'
import { CUISINES, TAG_GROUPS, tagDef, type TagGroupId } from './recipeTags'

/**
 * Facettenfilter der Rezeptbibliothek.
 * Innerhalb einer Gruppe gilt ODER (Indisch oder Thai), zwischen Gruppen UND
 * (… und vegan). Jede Facette zählt, wie viele Treffer übrig blieben, wenn man
 * sie dazunimmt – so sieht man vorher, ob eine Kombination leer ist.
 */

export type FacetGroupId = TagGroupId | 'diaet' | 'zeit' | 'favorit' | 'vorrat' | 'weitere'

export interface Facet {
  /** Stabiler Schlüssel, z. B. `tag:Indisch`, `diaet:vegan`, `zeit:20`. */
  key: string
  group: FacetGroupId
  label: string
  emoji: string
  /** Zusätzliche Suchbegriffe für Vorschläge („ind“ → Indisch, „Indian“). */
  aliases: string[]
}

export interface FilterContext {
  /** Verfügbare Portionen je Baukasten-Basis (PrepItem-ID). */
  stock: ReadonlyMap<string, number>
  /** Anteil „aus Vorrat“ in Prozent je Rezept-ID (siehe `recipeCoverage`). */
  coverage?: ReadonlyMap<string, number>
}

export const GROUP_LABELS: Record<FacetGroupId, string> = {
  kueche: 'Küche',
  art: 'Gerichtart',
  zubereitung: 'Zubereitung',
  eigenschaft: 'Eigenschaften',
  quelle: 'Quelle / Autor',
  diaet: 'Ernährung',
  zeit: 'Zeit',
  favorit: 'Favoriten',
  vorrat: 'Vorrat',
  weitere: 'Weitere Tags',
}

/** Facette für Rezepte ohne Quellenangabe (zum Nachtragen). */
export const NO_SOURCE_KEY = 'quelle:ohne'

const STATIC_FACETS: Facet[] = [
  { key: 'diaet:vegan', group: 'diaet', label: 'Vegan', emoji: '🌱', aliases: ['pflanzlich'] },
  { key: 'diaet:meat', group: 'diaet', label: 'Mit Fleisch', emoji: '🥩', aliases: ['fleisch'] },
  { key: 'diaet:fish', group: 'diaet', label: 'Mit Fisch', emoji: '🐟', aliases: ['fisch', 'meeresfrüchte'] },
  { key: 'zeit:20', group: 'zeit', label: 'Unter 20 Min', emoji: '⏱️', aliases: ['schnell', 'zeit', 'minuten'] },
  { key: 'zeit:45', group: 'zeit', label: 'Unter 45 Min', emoji: '🕒', aliases: ['zeit', 'minuten'] },
  { key: 'vorrat', group: 'vorrat', label: 'Aus Vorrat', emoji: '🧊', aliases: ['baukasten', 'tresor', 'vorrat', 'kühlschrank', 'da'] },
  { key: 'fav', group: 'favorit', label: 'Favoriten', emoji: '❤️', aliases: ['lieblings', 'herz'] },
  { key: NO_SOURCE_KEY, group: 'quelle', label: 'Ohne Quelle', emoji: '❔', aliases: ['quelle fehlt', 'unbekannt'] },
]

/** Schnellfilter oben – die häufigsten Fragen an die Bibliothek. */
export const QUICK_FACET_KEYS = ['tag:Vegetarisch', 'diaet:vegan', 'zeit:20', 'vorrat', 'fav', 'tag:Meal-Prep'] as const

export const tagKey = (tag: string) => `tag:${tag}`

/** Facetten-Schlüssel der Quelle (Autor) eines Rezepts, z. B. `quelle:life by mike g`. */
export function sourceFacetKey(recipe: Pick<Recipe, 'source' | 'description'>): string | undefined {
  const name = recipeSource(recipe)?.name
  const key = name ? sourceAuthorKey(name) : ''
  return key ? `quelle:${key}` : undefined
}

/**
 * Facetten je Quelle/Autor aus den Quellenangaben der Rezepte, meiste Rezepte
 * zuerst. Angezeigt wird die häufigste Schreibweise; die alten Quellen-Tags
 * (Cookwell, Mike G …) der Rezepte dienen als Suchbegriffe und Symbol.
 */
function sourceFacets(recipes: readonly Recipe[]): Facet[] {
  const groups = new Map<string, { n: number; labels: Map<string, number>; tags: Set<string> }>()
  for (const r of recipes) {
    const name = recipeSource(r)?.name
    const key = sourceFacetKey(r)
    if (!name || !key) continue
    const g = groups.get(key) ?? { n: 0, labels: new Map(), tags: new Set() }
    g.n++
    g.labels.set(name, (g.labels.get(name) ?? 0) + 1)
    for (const t of r.tags) if (tagDef(t)?.group === 'quelle') g.tags.add(t)
    groups.set(key, g)
  }
  return [...groups]
    .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0], 'de'))
    .map(([key, g]) => {
      const labels = [...g.labels].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
      const label = labels[0]?.[0] ?? key
      const tags = [...g.tags]
      const emoji = tags.map((t) => tagDef(t)?.emoji).find((e) => e && e !== '▶️') ?? '📖'
      return { key, group: 'quelle' as const, label, emoji, aliases: [...labels.map(([l]) => l).filter((l) => l !== label), ...tags] }
    })
}

/**
 * Alle Facetten für einen Rezeptbestand: feste Facetten, alle bekannten Tags
 * (auch ohne Treffer, damit Küchen-Kacheln stabil stehen) und unbekannte Tags
 * aus den Rezepten unter „Weitere Tags“.
 */
export function buildFacets(recipes: readonly Recipe[]): Facet[] {
  const facets = STATIC_FACETS.filter((f) => f.key !== NO_SOURCE_KEY)
  const known = new Set<string>()
  for (const g of TAG_GROUPS)
    for (const d of g.tags) {
      known.add(d.tag)
      // Quellen kommen aus den Quellenangaben (s. u.), nicht aus den alten Quellen-Tags.
      if (g.id !== 'quelle') facets.push({ key: tagKey(d.tag), group: g.id, label: d.tag, emoji: d.emoji, aliases: d.aliases ?? [] })
    }
  facets.push(...sourceFacets(recipes), ...STATIC_FACETS.filter((f) => f.key === NO_SOURCE_KEY))
  const extra = new Map<string, number>()
  for (const r of recipes) for (const t of r.tags) if (!known.has(t)) extra.set(t, (extra.get(t) ?? 0) + 1)
  for (const [t] of [...extra].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de')))
    facets.push({ key: tagKey(t), group: 'weitere', label: t, emoji: '🏷️', aliases: [] })
  return facets
}

/** Welche Facetten-Schlüssel ein Rezept erfüllt. */
export function recipeFacetKeys(recipe: Recipe, ctx: FilterContext): Set<string> {
  const keys = new Set(recipe.tags.map(tagKey))
  if (recipe.baseDiet !== 'vegetarian') keys.add(`diaet:${recipe.baseDiet}`)
  const minutes = nominalDuration(recipe)
  if (minutes > 0 && minutes <= 20) keys.add('zeit:20')
  if (minutes > 0 && minutes <= 45) keys.add('zeit:45')
  if (recipe.favorite) keys.add('fav')
  const source = sourceFacetKey(recipe)
  keys.add(source ?? NO_SOURCE_KEY)
  // Aus Vorrat: mindestens die Hälfte der Zutaten ist da, oder eine Baukasten-Basis liegt bereit
  if ((ctx.coverage?.get(recipe.id) ?? 0) >= FROM_STOCK_PERCENT || recipe.usablePrepBases.some((b) => (ctx.stock.get(b.prepItemId) ?? 0) >= b.unitsPerServing))
    keys.add('vorrat')
  return keys
}

export interface FilterOptions {
  /** Nur diese Rezepttypen (einer oder mehrere); ohne Angabe alle. */
  kind?: RecipeKind | readonly RecipeKind[]
  /** Reihenfolge ohne Suchtext; mit Suchtext gehen die besten Treffer vor. */
  sort?: SortMode
  /** Mischung für `random` – gleiche Zahl, gleiche Reihenfolge. */
  seed?: number
}

export interface FilterResult {
  recipes: Recipe[]
  /** Treffer, wenn man die Facette (zusätzlich) wählt. */
  counts: Map<string, number>
}

/**
 * Filtert nach Suchtext und aktiven Facetten und zählt für jede Facette die
 * Treffer im Kontext der übrigen Auswahl. Ein Rezept, das genau an einer
 * Gruppe scheitert, zählt für die Facetten dieser Gruppe, die es erfüllt.
 */
export function filterRecipes(
  recipes: readonly Recipe[],
  facets: readonly Facet[],
  active: readonly string[],
  query: string,
  ctx: FilterContext,
  { kind, sort = 'az', seed = 0 }: FilterOptions = {},
): FilterResult {
  const kinds = kind === undefined ? undefined : typeof kind === 'string' ? [kind] : kind
  const groupOf = new Map(facets.map((f) => [f.key, f.group]))
  const activeByGroup = new Map<FacetGroupId, Set<string>>()
  for (const k of active) {
    const g = groupOf.get(k) ?? 'weitere'
    activeByGroup.set(g, (activeByGroup.get(g) ?? new Set()).add(k))
  }

  const scored: { r: Recipe; score: number }[] = []
  const counts = new Map<string, number>()
  const bump = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1)

  for (const r of recipes) {
    if (kinds && !matchesKinds(r, kinds)) continue
    const score = query.trim() ? recipeMatchScore(r, query) : 1
    if (score === 0) continue
    const keys = recipeFacetKeys(r, ctx)
    const failing: FacetGroupId[] = []
    for (const [g, ks] of activeByGroup) {
      if (![...ks].some((k) => keys.has(k))) failing.push(g)
      if (failing.length > 1) break
    }
    if (failing.length === 0) {
      scored.push({ r, score })
      for (const k of keys) bump(k)
    } else if (failing.length === 1) {
      for (const k of keys) if ((groupOf.get(k) ?? 'weitere') === failing[0]) bump(k)
    }
  }

  const byName = (a: Recipe, b: Recipe) => a.name.localeCompare(b.name, 'de')
  const order: (a: Recipe, b: Recipe) => number =
    sort === 'random'
      ? (a, b) => shuffleRank(a.id, seed) - shuffleRank(b.id, seed) || byName(a, b)
      : sort === 'time'
        ? (a, b) => (nominalDuration(a) || Infinity) - (nominalDuration(b) || Infinity) || byName(a, b)
        : sort === 'stock'
          ? (a, b) => (ctx.coverage?.get(b.id) ?? -1) - (ctx.coverage?.get(a.id) ?? -1) || byName(a, b)
          : byName
  scored.sort((a, b) => b.score - a.score || order(a.r, b.r))
  return { recipes: scored.map((s) => s.r), counts }
}

/**
 * Facetten-Vorschläge zum Suchtext: Wortanfang vor Teiltreffer, dann nach
 * Trefferzahl. Facetten ohne Treffer und bereits aktive bleiben weg.
 */
export function suggestFacets(
  query: string,
  facets: readonly Facet[],
  counts: ReadonlyMap<string, number>,
  active: readonly string[],
  limit = 6,
): Facet[] {
  const q = normalizeSearch(query)
  if (q.length < 2) return []
  const ranked: { f: Facet; rank: number; n: number }[] = []
  for (const f of facets) {
    const n = counts.get(f.key) ?? 0
    if (n === 0 || active.includes(f.key)) continue
    const names = [f.label, ...f.aliases].map(normalizeSearch)
    const rank = names.some((s) => s.startsWith(q)) ? 0 : names.some((s) => s.split(/[\s-]+/).some((w) => w.startsWith(q))) ? 1 : names.some((s) => s.includes(q)) ? 2 : -1
    if (rank >= 0) ranked.push({ f, rank, n })
  }
  return ranked.sort((a, b) => a.rank - b.rank || b.n - a.n).slice(0, limit).map((x) => x.f)
}

/** Küchen in Anzeige-Reihenfolge: meiste Rezepte zuerst, leere ans Ende. */
export function rankedCuisines(facets: readonly Facet[], totals: ReadonlyMap<string, number>): Facet[] {
  const order = new Map(CUISINES.map((c, i) => [tagKey(c.tag), i]))
  return facets
    .filter((f) => f.group === 'kueche')
    .sort((a, b) => (totals.get(b.key) ?? 0) - (totals.get(a.key) ?? 0) || (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0))
}

/** Ein Vorschaubild je Küche: das erste Rezept dieser Küche mit eigenem Bild. */
export function cuisinePreviews(recipes: readonly Recipe[]): Map<string, Recipe> {
  const map = new Map<string, Recipe>()
  const sorted = [...recipes].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name, 'de'))
  for (const r of sorted) {
    if (!r.imageUrl) continue
    for (const t of r.tags) if (tagDef(t)?.group === 'kueche' && !map.has(tagKey(t))) map.set(tagKey(t), r)
  }
  return map
}
