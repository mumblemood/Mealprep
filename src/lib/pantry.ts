import { REQUIRED_SLOTS, type BuildingBlock, type DietFilter, type Ingredient, type Recipe, type Slot } from '../types'
import { catalogForDiet } from './combo'
import { COMMON_SPICES, spiceKey } from './spices'

/**
 * „Aus Vorrat“: Was ist da, und wie viel eines Rezepts lässt sich damit kochen?
 *
 * Vorhanden ist, was in der „Ist da“-Liste angetippt wurde, was als Einlagerung
 * im Vorrat liegt und jede Baukasten-Basis mit Bestand. Gezählt wird nach
 * Zutaten; Selbstverständliches (Salz, Pfeffer, Öl, Wasser, Gewürze) zählt nicht
 * mit, sonst läge fast jedes Rezept bei 80 %.
 */

/** Schlüssel eines Lebensmittelnamens: klein, ohne Umlaute/Akzente, Leerraum vereinheitlicht. */
export const pantryKey = spiceKey

export const pantryId = (name: string): string => `have:${pantryKey(name)}`

/** Ab diesem Anteil gilt ein Rezept als „aus Vorrat“ kochbar. */
export const FROM_STOCK_PERCENT = 50

/** Schreibweise beim Anlegen: Leerraum bereinigt, erster Buchstabe groß. */
export function tidyPantryName(name: string): string {
  const t = name.trim().replace(/\s+/g, ' ')
  return t ? t.charAt(0).toLocaleUpperCase('de') + t.slice(1) : t
}

/** Grobe Grundform für Singular/Plural: „Tomaten“ ≈ „Tomate“, „Eier“ ≈ „Ei“, „Nudeln“ ≈ „Nudel“. */
const stem = (word: string) => (word.length > 3 ? word.replace(/(en|er|n|e|s)$/, '') : word.replace(/(er|s)$/, '') || word)

/** Wörter ohne Mengenangaben, Einheiten und Zusätze in Klammern bzw. nach dem Komma. */
function words(name: string): string[] {
  const core = name.replace(/\([^)]*\)/g, ' ').split(/[,;]/)[0] ?? ''
  return pantryKey(core)
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !NOISE.has(w))
}

/** Wörter, die nichts über das Lebensmittel sagen. */
const NOISE = new Set([
  'bio', 'tk', 'dose', 'glas', 'pck', 'packung', 'stk', 'stuck', 'ml', 'kg', 'gramm', 'liter', 'frisch', 'frische', 'frischer', 'frisches',
  'gross', 'grosse', 'klein', 'kleine', 'gehackt', 'gehackte', 'gewurfelt', 'gewurfelte', 'gerieben', 'geriebener', 'geriebene',
  'getrocknet', 'getrocknete', 'gekocht', 'gekochte', 'abgetropft', 'optional', 'nach', 'geschmack', 'etwas', 'und', 'oder', 'zum', 'fur', 'mit', 'von', 'der', 'die', 'das',
])

/** Rest eines zusammengesetzten Worts, der nur das Stück benennt („Hähnchen|brust“). */
const CUTS = new Set(['brust', 'brustfilet', 'filet', 'filets', 'schenkel', 'keule', 'keulen', 'fleisch', 'stucke', 'wurfel', 'streifen', 'flocken'])

/** Wörter, die nur die Form nennen: „Curry-Würfel“ ist kein beliebiger Würfel. */
const FORMS = new Set(['wurfel', 'paste', 'gewurzpaste', 'mischung', 'gewurzmischung'])

/** Bezeichnung plus Form („curry wurfel“), wenn ein Name aus getrennten Wörtern auf eine Form endet. */
function formPhrase(name: string): { qualifier: string; form: string } | undefined {
  const all = words(name)
  const form = all.at(-1)
  const qualifier = all.at(-2)
  return form && qualifier && FORMS.has(form) ? { qualifier, form } : undefined
}

/** Passt ein Wort aus dem Vorrat zu einem Wort der Zutat (in beide Richtungen, auch als Wortende)? */
function wordMatches(have: string, need: string): boolean {
  const h = stem(have)
  const n = stem(need)
  if (h === n) return true
  // Zusammengesetzte Wörter: Kopf steht hinten („Kirschtomaten“ ist eine Tomate)
  if (h.length >= 4 && n.endsWith(h)) return true
  if (n.length >= 4 && h.endsWith(n)) return true
  // „Hähnchenbrust“ braucht „Hähnchen“
  if (have.length >= 4 && need.startsWith(have) && CUTS.has(need.slice(have.length))) return true
  if (h.length >= 4 && need.startsWith(h) && CUTS.has(need.slice(h.length))) return true
  return false
}

/** Zusätze, die ein eigenes Produkt benennen: Saure Sahne ist keine Sahne. */
const DISTINCT = /^(sauer|saure|eingelegt|gerostet|gerauchert|fermentiert|vegan)/

const distinctPart = (all: readonly string[]) => all.filter((w) => DISTINCT.test(w)).map(stem).sort().join(' ')

/**
 * Ist das vorhandene Lebensmittel dasselbe wie das gebrauchte? Strenger als
 * `inPantry`, weil ein Irrtum hier heißt, dass etwas nicht gekauft wird:
 * „Milch“ deckt keine „Kokosmilch“ ab, „Zwiebeln“ aber eine „Rote Zwiebel“.
 */
export function isSameFood(have: string, need: string): boolean {
  const h = words(have)
  const n = words(need)
  const hHead = h.at(-1)
  const nHead = n.at(-1)
  if (!hHead || !nHead || distinctPart(h) !== distinctPart(n)) return false
  if (formPhrase(have) || formPhrase(need)) return h.map(stem).join(' ') === n.map(stem).join(' ')
  if (stem(hHead) === stem(nHead)) return true
  return hHead.length >= 4 && nHead.startsWith(hHead) && CUTS.has(nHead.slice(hHead.length))
}

/** Dasselbe Gewürz? Reihenfolge, „gemahlen“/„getrocknet“ und „-pulver“ sind egal („Pfeffer schwarz“ = „Schwarzer Pfeffer“). */
export function isSameSpice(have: string, need: string): boolean {
  const parts = (name: string) =>
    words(name)
      .filter((w) => !/^(gemahlen|getrocknet)/.test(w))
      .map((w) => stem(w.replace(/(.{3,})pulver$/, '$1')))
  const h = parts(have)
  const n = parts(need)
  if (h.length === 0 || n.length === 0 || distinctPart(words(have)) !== distinctPart(words(need))) return false
  return h.every((w) => n.includes(w)) || n.every((w) => h.includes(w))
}

/** Was im Haushalt da ist: Kopfwörter der vorhandenen Lebensmittel. */
export interface PantryIndex {
  /** Je vorhandenem Lebensmittel sein Kopfwort (letztes aussagekräftiges Wort). */
  heads: string[]
  /** Lebensmittel, deren Name auf eine Form endet, als „bezeichnung form“ („mirepoix wurfel“). */
  phrases: ReadonlySet<string>
  /** Baukasten-Basen mit Bestand (PrepItem-IDs). */
  stockedPrepIds: ReadonlySet<string>
  /** Schlüssel der Gewürze im Regal (zählen nie mit). */
  spiceKeys: ReadonlySet<string>
}

/** Kopfwort eines Namens: im Deutschen steht das Hauptwort hinten („Rote Linsen“ → „linsen“). */
export function headWord(name: string): string | undefined {
  return words(name).at(-1)
}

/** Vergleichsschlüssel für Vorschläge: „Kartoffel“ und „Kartoffeln“ sind dasselbe. */
export function pantryMatchKey(name: string): string {
  const all = words(name)
  return all.length ? [...all.slice(0, -1), stem(all.at(-1)!)].join(' ') : pantryKey(name)
}

export function buildPantryIndex({
  names,
  stockedPrepIds = [],
  spices = [],
}: {
  /** Angetippte Lebensmittel und Namen der Lebensmittel mit Bestand. */
  names: readonly string[]
  stockedPrepIds?: Iterable<string>
  /** Namen im Gewürzregal. */
  spices?: readonly string[]
}): PantryIndex {
  const heads = new Set<string>()
  const phrases = new Set<string>()
  for (const n of names) {
    const p = formPhrase(n)
    if (p) {
      phrases.add(`${p.qualifier} ${p.form}`)
      continue
    }
    const h = headWord(n)
    if (h) heads.add(h)
  }
  return {
    heads: [...heads],
    phrases,
    stockedPrepIds: new Set(stockedPrepIds),
    spiceKeys: new Set([...COMMON_SPICES, ...spices].map(spiceKey)),
  }
}

/** Ist ein Name (Zutat, Baustein-Stichwort) im Vorrat? */
export function inPantry(name: string, index: PantryIndex): boolean {
  const phrase = formPhrase(name)
  if (phrase) {
    if (index.phrases.has(`${phrase.qualifier} ${phrase.form}`)) return true
    // „Miso“ im Vorrat reicht für „Miso-Paste“, ein Kürbis aber nicht für „Kürbis-Würfel“.
    return phrase.form !== 'wurfel' && index.heads.some((h) => wordMatches(h, phrase.qualifier))
  }
  const need = words(name)
  return need.some((w) => index.heads.some((h) => wordMatches(h, w)))
}

const STAPLE_WORDS = new Set(['salz', 'pfeffer', 'wasser', 'eiswasser', 'ol', 'meersalz', 'prise'])

/**
 * Selbstverständliches, das nicht mitzählt: Salz, Pfeffer, Wasser, jedes Öl,
 * alles aus der Kategorie Gewürze und alles, was im Gewürzregal steht.
 */
export function isStaple(ing: Pick<Ingredient, 'name' | 'category'>, index: Pick<PantryIndex, 'spiceKeys'>): boolean {
  if (ing.category === 'Gewürze') return true
  const ws = words(ing.name)
  if (ws.length === 0) return true
  if (ws.some((w) => STAPLE_WORDS.has(w) || isOilWord(w))) return true
  if (ws.some((w) => w.endsWith('pulver'))) return true
  const key = pantryKey(ing.name.replace(/\([^)]*\)/g, ' ').split(/[,;]/)[0] ?? '').trim()
  return index.spiceKeys.has(key)
}

/** „Olivenöl“, „Rapsöl“, „Sesamöl“ – nach dem Entfernen der Umlaute endet es auf „ol“. */
const isOilWord = (w: string): boolean => /^(oliven|raps|sonnenblumen|pflanzen|sesam|erdnuss|kokos|lein|walnuss|kurbiskern|trauben|chili|brat|speise|neutral)?ol$/.test(w)

/** Anteil „aus Vorrat“ eines Rezepts. */
export interface StockCoverage {
  /** Zählende Zutaten, die da sind. */
  have: number
  /** Zählende Zutaten (ohne Selbstverständliches). */
  total: number
  /** 0–100, gerundet. */
  percent: number
}

function coverage(have: number, total: number): StockCoverage | undefined {
  return total === 0 ? undefined : { have, total, percent: Math.round((have / total) * 100) }
}

/**
 * Anteil der Zutaten eines Rezepts, die da sind. Zutaten, die eine Baukasten-Basis
 * mit Bestand abdeckt, zählen als vorhanden. Ohne zählende Zutaten: `undefined`.
 */
export function recipeCoverage(recipe: Pick<Recipe, 'ingredients'>, index: PantryIndex): StockCoverage | undefined {
  let have = 0
  let total = 0
  for (const ing of recipe.ingredients) {
    if (isStaple(ing, index)) continue
    total++
    if (ing.coveredByPrepBaseId && index.stockedPrepIds.has(ing.coveredByPrepBaseId)) have++
    // Verknüpfte Würfel und Pasten zählen nur über ihren eigenen Vorratseintrag.
    else if (!(ing.coveredByPrepBaseId && formPhrase(ing.name)) && inPantry(ing.name, index)) have++
  }
  return coverage(have, total)
}

/** Liegt ein Bauküche-Baustein im Vorrat (vorgekocht, angetippt oder eingelagert)? */
export function blockInPantry(block: Pick<BuildingBlock, 'prepItemId' | 'fridgeTags' | 'name'>, index: PantryIndex): boolean {
  if (block.prepItemId && index.stockedPrepIds.has(block.prepItemId)) return true
  return [block.name, ...block.fridgeTags].some((t) => inPantry(t, index))
}

/**
 * Bauküche-Filter „aus Vorrat“: je Slot nur Bausteine im Vorrat. Slots ohne
 * einen einzigen Treffer bleiben vollständig, damit immer ein Teller entsteht.
 */
export function catalogFromStock<B extends Pick<BuildingBlock, 'slot' | 'prepItemId' | 'fridgeTags' | 'name'>>(catalog: readonly B[], index: PantryIndex): B[] {
  const inStock = new Set(catalog.filter((b) => blockInPantry(b, index)))
  const slotsWithStock = new Set([...inStock].map((b) => b.slot))
  return catalog.filter((b) => inStock.has(b) || !slotsWithStock.has(b.slot))
}

/**
 * Woraus der Zufallsteller würfelt – nach den Schaltern über dem Baukasten.
 * Erst die Ernährung, dann der Vorrat: sonst bliebe ein Slot leer, wenn im
 * Vorrat nur Unpassendes liegt. Ohne Treffer in einem Pflicht-Slot kommen die
 * Bausteine dran, für die wenigstens ein Teil der Zutaten da ist, sonst alle.
 * Ein Finish, das nicht da ist, fällt weg. `missingSlots`: Pflicht-Slots ohne Treffer.
 */
export function rollPool(catalog: readonly BuildingBlock[], { diet, stock }: { diet: DietFilter; stock?: PantryIndex }): { catalog: readonly BuildingBlock[]; missingSlots: Slot[] } {
  const allowed = catalogForDiet(catalog, diet)
  if (!stock) return { catalog: allowed, missingSlots: [] }
  const inStock = new Set(allowed.filter((b) => blockInPantry(b, stock)))
  const missingSlots = REQUIRED_SLOTS.filter((slot) => ![...inStock].some((b) => b.slot === slot))
  const fallback = missingSlots.flatMap((slot) => {
    const all = allowed.filter((b) => b.slot === slot)
    const partly = all.filter((b) => (comboCoverage([b], stock)?.have ?? 0) > 0)
    return partly.length ? partly : all
  })
  const pool = new Set([...inStock, ...fallback])
  return { catalog: allowed.filter((b) => pool.has(b)), missingSlots }
}

/**
 * Anteil „aus Vorrat“ eines Tellers nach Zutaten: Ein Baustein im Vorrat bringt
 * alle seine Zutaten mit, sonst zählt jede Zutat einzeln.
 */
export function comboCoverage(blocks: readonly BuildingBlock[], index: PantryIndex): StockCoverage | undefined {
  let have = 0
  let total = 0
  for (const b of blocks) {
    const whole = blockInPantry(b, index)
    const counted = b.ingredients.filter((i) => !isStaple(i, index))
    if (counted.length === 0) {
      // Baustein ohne Einkaufszeilen zählt als eine Zutat
      total++
      if (whole) have++
      continue
    }
    total += counted.length
    have += whole ? counted.length : counted.filter((i) => inPantry(i.name, index)).length
  }
  return coverage(have, total)
}

/** Sortierung „meiste aus Vorrat zuerst“; ohne Wert ans Ende. */
export const byCoverage = (a: StockCoverage | undefined, b: StockCoverage | undefined): number => (b?.percent ?? -1) - (a?.percent ?? -1)

/** Häufige Lebensmittel als Vorschläge zum Antippen (ergänzt die Bauküche-Stichworte). */
export const COMMON_PANTRY = [
  'Butter', 'Eier', 'Milch', 'Joghurt', 'Sahne', 'Käse', 'Parmesan', 'Mozzarella', 'Feta',
  'Zwiebeln', 'Knoblauch', 'Ingwer', 'Kartoffeln', 'Möhren', 'Paprika', 'Tomaten', 'Zucchini', 'Spinat', 'Brokkoli', 'Pilze', 'Lauch', 'Gurke', 'Salat', 'Zitrone', 'Limette', 'Avocado',
  'Reis', 'Nudeln', 'Mehl', 'Haferflocken', 'Brot', 'Linsen', 'Kichererbsen', 'Bohnen', 'Dosentomaten', 'Tomatenmark', 'Kokosmilch', 'Sojasauce', 'Tofu', 'Hähnchen', 'Hackfleisch',
] as const
