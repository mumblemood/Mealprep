import {
  CUISINE_LABELS,
  REQUIRED_SLOTS,
  SLOTS,
  type BuildingBlock,
  type ComboPicks,
  type Cuisine,
  type DietFilter,
  type Focus,
  type Nutrition,
  type Slot,
  type SpiceLevel,
  type Taste,
} from '../types'

/** Bauküche-Fachlogik: Match-Score, Konflikte, Nährwerte, 1-Tap-Swap, Kühlschrank-Radar. */

export type Catalog = readonly BuildingBlock[]

export function catalogIndex(catalog: Catalog): Map<string, BuildingBlock> {
  return new Map(catalog.map((b) => [b.id, b]))
}

/** Gewählte Bausteine in Slot-Reihenfolge; unbekannte IDs oder falsche Slots fallen raus. */
export function pickedBlocks(picks: ComboPicks, catalog: Catalog): BuildingBlock[] {
  const index = catalogIndex(catalog)
  return SLOTS.flatMap((slot) => {
    const id = picks[slot]
    const block = id ? index.get(id) : undefined
    return block && block.slot === slot ? [block] : []
  })
}

export const blocksForSlot = (catalog: Catalog, slot: Slot) => catalog.filter((b) => b.slot === slot)

// ---------------------------------------------------------------------------
// Ernährungs-Filter (vegetarisch/vegan)

/** Passt der Baustein zum Filter? „Vegetarisch“ schließt vegane Bausteine ein. */
export function fitsDiet(b: BuildingBlock, diet: DietFilter): boolean {
  if (diet === 'vegan') return b.diet === 'vegan'
  if (diet === 'vegetarian') return b.diet === 'vegan' || b.diet === 'vegetarian'
  return true
}

/** Katalog, eingeschränkt auf den Ernährungs-Filter. */
export const catalogForDiet = (catalog: Catalog, diet: DietFilter): Catalog =>
  diet === 'all' ? catalog : catalog.filter((b) => fitsDiet(b, diet))

/** Strengste Einordnung eines Tellers: vegan, vegetarisch oder keins von beidem. */
export function comboDiet(blocks: readonly BuildingBlock[]): DietFilter {
  if (blocks.every((b) => b.diet === 'vegan')) return 'vegan'
  if (blocks.every((b) => fitsDiet(b, 'vegetarian'))) return 'vegetarian'
  return 'all'
}

/**
 * Passt eine Auswahl an den Filter an: unpassende Bausteine werden durch den
 * passenden Baustein mit dem besten Match-Score ersetzt; ein unpassendes Finish
 * fällt weg (es ist optional). Passende Bausteine bleiben unverändert.
 */
export function adaptPicksToDiet(picks: ComboPicks, catalog: Catalog, diet: DietFilter, spice: SpiceLevel = 1): ComboPicks {
  if (diet === 'all') return picks
  const index = catalogIndex(catalog)
  const allowed = catalogForDiet(catalog, diet)
  let next: ComboPicks = { ...picks }
  for (const slot of SLOTS) {
    const id = next[slot]
    const block = id ? index.get(id) : undefined
    if (!block || fitsDiet(block, diet)) continue
    if (slot === 'finish') {
      delete next[slot]
      continue
    }
    let best: { id: string; score: number } | null = null
    for (const alt of blocksForSlot(allowed, slot)) {
      const score = matchForPicks({ ...next, [slot]: alt.id }, catalog, spice).score
      if (!best || score > best.score) best = { id: alt.id, score }
    }
    if (best) next = { ...next, [slot]: best.id }
    else delete next[slot]
  }
  return next
}

export function isComplete(picks: ComboPicks, catalog: Catalog): boolean {
  const blocks = pickedBlocks(picks, catalog)
  return REQUIRED_SLOTS.every((s) => blocks.some((b) => b.slot === s))
}

// ---------------------------------------------------------------------------
// Flavor-Match-Score

export interface ComboWarning {
  severity: 'conflict' | 'hint'
  text: string
  blockIds: string[]
}

export interface FlavorMatch {
  /** 0–99 %. */
  score: number
  /** z. B. „Mediterran“ oder „Mediterran-Orientalisch-Fusion“. */
  label: string
  cuisine?: Cuisine
  /** Küchen, die das Label prägt: eine, bei „A-B-Fusion“ zwei, bei „Freestyle“ keine. */
  cuisines: Cuisine[]
  warnings: ComboWarning[]
}

const has = (b: BuildingBlock, t: Taste) => b.tastes.includes(t)

interface Rule {
  severity: ComboWarning['severity']
  penalty: number
  check: (blocks: BuildingBlock[], spice: SpiceLevel) => { text: string; blockIds: string[] } | null
}

/** Paar aus zwei verschiedenen Bausteinen mit den jeweiligen Eigenschaften. */
function pair(blocks: BuildingBlock[], a: (b: BuildingBlock) => boolean, b: (b: BuildingBlock) => boolean) {
  for (const x of blocks) for (const y of blocks) if (x !== y && a(x) && b(y)) return [x, y] as const
  return null
}

const RULES: Rule[] = [
  {
    severity: 'conflict',
    penalty: 18,
    check: (blocks) => {
      const p = pair(blocks, (b) => has(b, 'fermented'), (b) => has(b, 'dairy'))
      return p && {
        text: `${p[0].name} + ${p[1].name}: Fermentierte Säure und Milchfett beißen sich. Besser Erdnuss, Sesam oder Kokos.`,
        blockIds: [p[0].id, p[1].id],
      }
    },
  },
  {
    severity: 'conflict',
    penalty: 8,
    check: (blocks) => {
      const p = pair(blocks, (b) => b.diet === 'fish', (b) => has(b, 'dairy'))
      return p && { text: `${p[0].name} + ${p[1].name}: Fisch und Käse/Sahne überdecken sich gegenseitig.`, blockIds: [p[0].id, p[1].id] }
    },
  },
  {
    severity: 'conflict',
    penalty: 10,
    check: (blocks, spice) => {
      const hot = blocks.filter((b) => has(b, 'spicy'))
      if (hot.length < 2 || spice < 2) return null
      return { text: `Sehr scharf: ${hot.map((b) => b.name).join(', ')} plus Schärfegrad ${spice}. Schärfe runterdrehen oder etwas Cremiges dazu.`, blockIds: hot.map((b) => b.id) }
    },
  },
  {
    severity: 'hint',
    penalty: 6,
    check: (blocks) => {
      const creamy = blocks.filter((b) => has(b, 'creamy'))
      if (creamy.length < 3) return null
      return { text: 'Sehr cremig – etwas Frisches oder Knackiges bringt Kontrast.', blockIds: creamy.map((b) => b.id) }
    },
  },
  {
    severity: 'hint',
    penalty: 5,
    check: (blocks) => {
      const sweet = blocks.filter((b) => has(b, 'sweet'))
      if (sweet.length < 3) return null
      return { text: 'Viel Süße – ein Spritzer Säure oder Chili gleicht aus.', blockIds: sweet.map((b) => b.id) }
    },
  },
  {
    severity: 'hint',
    penalty: 3,
    check: (blocks) => {
      if (blocks.length < 3 || blocks.some((b) => has(b, 'acidic'))) return null
      return { text: 'Keine Säure dabei – Limette, Pickles oder Tomaten heben die Kombi.', blockIds: [] }
    },
  },
  {
    severity: 'hint',
    penalty: 3,
    check: (blocks) => {
      if (blocks.length < 3 || blocks.some((b) => has(b, 'crunchy'))) return null
      return { text: 'Kein Crunch – ein Finish wie Sesam, Kerne oder Röstzwiebeln bringt Textur.', blockIds: [] }
    },
  },
]

export function flavorMatch(blocks: readonly BuildingBlock[], spice: SpiceLevel = 1): FlavorMatch {
  if (blocks.length < 2) return { score: 0, label: 'Noch offen', cuisines: [], warnings: [] }
  const list = [...blocks]
  const counts = new Map<Cuisine, number>()
  for (const b of list) for (const c of b.cuisines) counts.set(c, (counts.get(c) ?? 0) + 1)
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const [first, second] = ranked
  const n = list.length
  const share1 = first ? first[1] / n : 0
  const covered = list.filter((b) => b.cuisines.some((c) => c === first?.[0] || c === second?.[0])).length / n

  let score = 30 + 42 * share1 + 14 * covered
  const tastes = new Set(list.flatMap((b) => b.tastes))
  const bonus = (['acidic', 'crunchy', 'umami', 'fresh', 'creamy'] as Taste[]).filter((t) => tastes.has(t)).length
  score += Math.min(10, bonus * 2)

  const warnings: ComboWarning[] = []
  for (const rule of RULES) {
    const hit = rule.check(list, spice)
    if (!hit) continue
    score -= rule.penalty
    warnings.push({ severity: rule.severity, ...hit })
  }
  // Stilbruch: Baustein teilt keine Küche mit irgendeinem anderen
  for (const b of list) {
    if (b.cuisines.length && !list.some((o) => o !== b && o.cuisines.some((c) => b.cuisines.includes(c)))) {
      score -= 6
      warnings.push({ severity: 'hint', text: `${b.name} passt stilistisch kaum zu den anderen Bausteinen.`, blockIds: [b.id] })
    }
  }

  let label = 'Freestyle'
  let cuisines: Cuisine[] = []
  if (first) {
    const a = CUISINE_LABELS[first[0]]
    if (share1 === 1) [label, cuisines] = [a, [first[0]]]
    else if (second && covered === 1 && second[1] / n >= 0.5) [label, cuisines] = [`${a}-${CUISINE_LABELS[second[0]]}-Fusion`, [first[0], second[0]]]
    else if (share1 >= 0.6) [label, cuisines] = [`${a}-Fusion`, [first[0]]]
  }
  return {
    score: Math.max(5, Math.min(99, Math.round(score))),
    label,
    cuisines,
    ...(first ? { cuisine: first[0] } : {}),
    warnings: warnings.sort((x, y) => (x.severity === y.severity ? 0 : x.severity === 'conflict' ? -1 : 1)),
  }
}

export function matchForPicks(picks: ComboPicks, catalog: Catalog, spice: SpiceLevel = 1): FlavorMatch {
  return flavorMatch(pickedBlocks(picks, catalog), spice)
}

// ---------------------------------------------------------------------------
// Nährwerte & Nutrition-Slider

/** Mengenfaktor je Slot für den gewählten Fokus. */
export function focusFactor(focus: Focus, slot: Slot): number {
  if (focus === 'protein') return slot === 'protein' ? 1.35 : slot === 'base' ? 0.85 : 1
  if (focus === 'fiber') return slot === 'veg' ? 1.4 : 1
  return 1
}

const round1 = (x: number) => Math.round(x * 10) / 10

/** Nährwerte pro Portion. */
export function comboNutrition(blocks: readonly BuildingBlock[], focus: Focus = 'balanced'): Nutrition {
  const sum: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  for (const b of blocks) {
    const f = focusFactor(focus, b.slot)
    for (const k of Object.keys(sum) as (keyof Nutrition)[]) sum[k] += b.nutrition[k] * f
  }
  return { kcal: Math.round(sum.kcal), protein: round1(sum.protein), carbs: round1(sum.carbs), fat: round1(sum.fat), fiber: round1(sum.fiber) }
}

/** Kosten pro Portion in Euro. */
export function comboCost(blocks: readonly BuildingBlock[], focus: Focus = 'balanced'): number {
  return Math.round(blocks.reduce((s, b) => s + b.costPerPortion * focusFactor(focus, b.slot), 0) * 100) / 100
}

/** Je höher, desto besser passt der Baustein zum Fokus (für die Sortierung der Karussells). */
export function focusScore(b: BuildingBlock, focus: Focus): number {
  switch (focus) {
    case 'protein':
      return b.nutrition.protein + (b.nutrition.protein * 100) / Math.max(30, b.nutrition.kcal)
    case 'fiber':
      return b.nutrition.fiber
    case 'budget':
      return -b.costPerPortion
    default:
      return 0
  }
}

/** Stabil sortiert: bei „Ausgewogen“ bleibt die Katalog-Reihenfolge. */
export function rankForFocus(blocks: readonly BuildingBlock[], focus: Focus): BuildingBlock[] {
  if (focus === 'balanced') return [...blocks]
  return blocks.map((b, i) => ({ b, i, s: focusScore(b, focus) })).sort((x, y) => y.s - x.s || x.i - y.i).map((x) => x.b)
}

/** Portionsmenge eines Bausteins für n Portionen inkl. Fokus-Faktor, z. B. „210 g roh“. */
export function scaledPortion(b: BuildingBlock, servings: number, focus: Focus = 'balanced'): string {
  const amount = b.portion.amount * servings * focusFactor(focus, b.slot)
  const pretty = amount >= 20 ? Math.round(amount / 5) * 5 : Math.round(amount * 10) / 10
  return `${pretty.toLocaleString('de-DE')} ${b.portion.unit}`
}

// ---------------------------------------------------------------------------
// 1-Tap-Swap

export type SwapCriterion = 'match' | 'vegan' | 'allergenFree' | 'cheaper'

export const SWAP_LABELS: Record<SwapCriterion, string> = {
  match: 'Passender',
  vegan: 'Vegan',
  allergenFree: 'Allergenfrei',
  cheaper: 'Günstiger',
}

export interface SwapOption {
  block: BuildingBlock
  score: number
  /** Veränderung des Match-Scores gegenüber jetzt. */
  delta: number
  costDelta: number
}

export function swapOptions(
  picks: ComboPicks,
  slot: Slot,
  criterion: SwapCriterion,
  catalog: Catalog,
  spice: SpiceLevel = 1,
): SwapOption[] {
  const index = catalogIndex(catalog)
  const current = picks[slot] ? index.get(picks[slot]) : undefined
  const base = matchForPicks(picks, catalog, spice).score
  const accepts = (b: BuildingBlock) => {
    if (b.id === current?.id) return false
    if (criterion === 'vegan') return b.diet === 'vegan'
    if (criterion === 'allergenFree') return b.allergens.length === 0
    if (criterion === 'cheaper') return current ? b.costPerPortion < current.costPerPortion : true
    return true
  }
  return blocksForSlot(catalog, slot)
    .filter(accepts)
    .map((block) => {
      const score = matchForPicks({ ...picks, [slot]: block.id }, catalog, spice).score
      return { block, score, delta: score - base, costDelta: Math.round((block.costPerPortion - (current?.costPerPortion ?? 0)) * 100) / 100 }
    })
    .sort((a, b) => (criterion === 'cheaper' ? a.costDelta - b.costDelta : 0) || b.score - a.score)
}

// ---------------------------------------------------------------------------
// Kühlschrank-Radar

export const normalizeTag = (t: string) => t.trim().toLowerCase()

export function matchesFridge(b: BuildingBlock, tags: readonly string[]): boolean {
  return tags.some((raw) => {
    const t = normalizeTag(raw)
    return t.length > 1 && b.fridgeTags.some((f) => f === t || f.includes(t) || t.includes(f))
  })
}

/** Alle Radar-Stichworte des Katalogs (erstes Stichwort je Baustein), alphabetisch. */
export function fridgeTagOptions(catalog: Catalog): string[] {
  const set = new Set(catalog.map((b) => b.fridgeTags[0] ?? normalizeTag(b.name)))
  return [...set].sort((a, b) => a.localeCompare(b, 'de'))
}

/** Grobe Grundform für Singular/Plural: „Tomaten“ ≈ „Tomate“, „Nudeln“ ≈ „Nudel“. */
const stem = (word: string) => word.replace(/(en|n|e|s)$/, '')

/**
 * Radar-Stichworte zu einem freien Produktnamen aus dem Vorrat, z. B.
 * „Bio-Rispentomaten 500 g“ → „tomaten“. Ganze Wörter und Grundformen gehen
 * vor Teilwörtern, damit „Blumenkohl“ nicht auch „Rotkohl“ (Stichwort „kohl“) trifft.
 */
export function stockNameTags(stockName: string, catalog: Catalog): string[] {
  const name = normalizeTag(stockName)
  const words = name.split(/[^a-zäöüß’]+/).filter((w) => w.length > 1)
  const found = new Set<string>()
  const primary = (b: BuildingBlock) => b.fridgeTags[0] ?? normalizeTag(b.name)
  for (const word of words) {
    const exact = catalog.filter((b) => b.fridgeTags.some((f) => f === word || (stem(f).length >= 3 && stem(f) === stem(word))))
    const hits = exact.length ? exact : catalog.filter((b) => b.fridgeTags.some((f) => f.length >= 4 && word.includes(f)))
    for (const b of hits) found.add(primary(b))
  }
  // Mehrwort-Stichworte wie „schwarze bohnen“
  for (const b of catalog) if (b.fridgeTags.some((f) => f.includes(' ') && name.includes(f))) found.add(primary(b))
  return [...found].sort((a, b) => a.localeCompare(b, 'de'))
}

/** Stichworte, die zu Namen im Vorrat passen (zum Vorbelegen des Radars). */
export function tagsFromStock(stockNames: readonly string[], catalog: Catalog): string[] {
  return [...new Set(stockNames.flatMap((n) => stockNameTags(n, catalog)))].sort((a, b) => a.localeCompare(b, 'de'))
}

export interface RadarSuggestion {
  picks: ComboPicks
  match: FlavorMatch
  /** Bausteine, die schon da sind. */
  used: BuildingBlock[]
  /** Fehlende Ergänzungen. */
  missing: BuildingBlock[]
}

/**
 * Schlägt Kombinationen vor, die möglichst viel Vorhandenes verbrauchen und
 * dabei harmonisch bleiben. Slots mit Treffern werden auf die Treffer beschränkt.
 */
export function fridgeSuggestions(tags: readonly string[], catalog: Catalog, spice: SpiceLevel = 1, limit = 3): RadarSuggestion[] {
  if (tags.length === 0) return []
  const candidates = (slot: Slot) => {
    const all = blocksForSlot(catalog, slot)
    const hits = all.filter((b) => matchesFridge(b, tags))
    return hits.length ? hits : all
  }
  const [bases, proteins, vegs, sauces] = REQUIRED_SLOTS.map(candidates) as [BuildingBlock[], BuildingBlock[], BuildingBlock[], BuildingBlock[]]
  const finishes = candidates('finish')

  const value = (blocks: BuildingBlock[], m: FlavorMatch) => {
    const used = blocks.filter((b) => matchesFridge(b, tags)).length
    const missing = blocks.filter((b) => b.slot !== 'finish' && !matchesFridge(b, tags)).length
    return m.score + 14 * used - 5 * missing
  }

  const scored: { blocks: BuildingBlock[]; v: number }[] = []
  for (const b of bases)
    for (const p of proteins)
      for (const v of vegs)
        for (const s of sauces) {
          const blocks = [b, p, v, s]
          scored.push({ blocks, v: value(blocks, flavorMatch(blocks, spice)) })
        }
  scored.sort((x, y) => y.v - x.v)

  const result: RadarSuggestion[] = []
  const seen = new Set<string>()
  for (const { blocks } of scored) {
    const key = `${blocks[0]?.id}|${blocks[1]?.id}`
    if (seen.has(key)) continue
    seen.add(key)
    // bestes Finish (oder keins) dazu
    let best = { blocks, v: value(blocks, flavorMatch(blocks, spice)) }
    for (const f of finishes) {
      const withF = [...blocks, f]
      const v = value(withF, flavorMatch(withF, spice))
      if (v > best.v) best = { blocks: withF, v }
    }
    const picks: ComboPicks = Object.fromEntries(best.blocks.map((x) => [x.slot, x.id]))
    result.push({
      picks,
      match: flavorMatch(best.blocks, spice),
      used: best.blocks.filter((x) => matchesFridge(x, tags)),
      missing: best.blocks.filter((x) => !matchesFridge(x, tags)),
    })
    if (result.length >= limit) break
  }
  return result
}

// ---------------------------------------------------------------------------
// Batch-Cooking-Split

export interface BatchDay {
  day: number
  title: string
  picks: ComboPicks
  note: string
}

/**
 * Einmal kochen, drei Tage unterschiedlich servieren: Protein und Sauce werden
 * für drei Tage gekocht, Basis und Darreichung wechseln (Bowl → Wrap → Salat).
 */
export function batchSplit(picks: ComboPicks, catalog: Catalog): BatchDay[] {
  const index = catalogIndex(catalog)
  const base = picks.base ? index.get(picks.base) : undefined
  const sauce = picks.sauce ? index.get(picks.sauce) : undefined
  const day1Format = base?.format ?? 'bowl'
  const wrapBase = day1Format === 'wrap' ? 'b-jasminreis' : 'b-wrap'
  const freshVeg = picks.veg === 'v-rotkohl' ? 'v-gurke' : 'v-rotkohl'
  return [
    { day: 1, title: day1Format === 'wrap' ? 'Wrap' : 'Bowl', picks, note: 'Alles frisch gekocht – Protein und Sauce gleich für drei Tage.' },
    {
      day: 2,
      title: day1Format === 'wrap' ? 'Bowl' : 'Wrap',
      picks: { ...picks, base: wrapBase },
      note: day1Format === 'wrap' ? 'Reste mit frischem Reis als Bowl.' : 'Reste aufwärmen, mit Sauce in Wraps rollen.',
    },
    {
      day: 3,
      title: 'Salat',
      picks: { ...picks, base: 'b-blattsalat', veg: freshVeg },
      note: `Protein kalt oder kurz angebraten auf Blattsalat${sauce ? `, ${sauce.name} mit Zitrone und Wasser zum Dressing verdünnen` : ''}.`,
    },
  ]
}

// ---------------------------------------------------------------------------
// Zufalls-Kombi

/**
 * Würfelt eine vollständige Kombi. Es werden `tries` zufällige Kombis gezogen
 * und die mit dem besten Match genommen – so bleibt es überraschend, ohne
 * dass Unpassendes (z. B. Joghurt-Dip auf Curry) herauskommt. Der Finish-Slot
 * bleibt in etwa jedem fünften Fall leer. Optional wird eine Wiederholung der
 * aktuellen Kombi vermieden – außer der Katalog gibt keine andere her.
 */
export function randomPicks(
  catalog: Catalog,
  spice: SpiceLevel = 1,
  { random = Math.random, tries = 8, avoid }: { random?: () => number; tries?: number; avoid?: ComboPicks } = {},
): ComboPicks {
  const pick = <T,>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)]
  const sameAs = (a: ComboPicks, b: ComboPicks | undefined) => !!b && SLOTS.every((s) => a[s] === b[s])
  let best: { picks: ComboPicks; score: number } | null = null
  for (let i = 0; i < Math.max(1, tries); i++) {
    const picks: ComboPicks = {}
    for (const slot of SLOTS) {
      if (slot === 'finish' && random() < 0.2) continue
      const block = pick(blocksForSlot(catalog, slot))
      if (block) picks[slot] = block.id
    }
    if (sameAs(picks, avoid)) continue
    const score = matchForPicks(picks, catalog, spice).score
    if (!best || score > best.score) best = { picks, score }
  }
  return best?.picks ?? avoid ?? {}
}
