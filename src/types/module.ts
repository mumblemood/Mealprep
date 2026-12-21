import type { ID, ShoppingCategory, SyncMeta } from './common'

/**
 * Bauküche: Gerichte entstehen aus austauschbaren Bausteinen in festen Slots.
 * Der Grund-Katalog ist statisch (`src/seed/modules.ts`); eigene Bausteine
 * (`CustomBlock`) und Kombinationen (`SavedCombo`) werden gespeichert und synchronisiert.
 */
export const SLOTS = ['base', 'protein', 'veg', 'sauce', 'finish'] as const
export type Slot = (typeof SLOTS)[number]

export const SLOT_LABELS: Record<Slot, string> = {
  base: 'Basis',
  protein: 'Protein',
  veg: 'Gemüse',
  sauce: 'Sauce',
  finish: 'Finish',
}

/** Slots, die für ein vollständiges Gericht belegt sein müssen. */
export const REQUIRED_SLOTS: readonly Slot[] = ['base', 'protein', 'veg', 'sauce']

export const CUISINES = ['mediterran', 'asiatisch', 'mexikanisch', 'indisch', 'orientalisch', 'heimisch'] as const
export type Cuisine = (typeof CUISINES)[number]

export const CUISINE_LABELS: Record<Cuisine, string> = {
  mediterran: 'Mediterran',
  asiatisch: 'Asiatisch',
  mexikanisch: 'Mexikanisch',
  indisch: 'Indisch',
  orientalisch: 'Orientalisch',
  heimisch: 'Heimisch',
}

/** Geschmack und Textur – Grundlage für Match-Score und Konflikt-Warnungen. */
export type Taste =
  | 'creamy'
  | 'acidic'
  | 'spicy'
  | 'fermented'
  | 'fresh'
  | 'nutty'
  | 'sweet'
  | 'umami'
  | 'smoky'
  | 'crunchy'
  | 'dairy'

export const TASTE_LABELS: Record<Taste, string> = {
  creamy: 'cremig',
  acidic: 'säuerlich',
  spicy: 'scharf',
  fermented: 'fermentiert',
  fresh: 'frisch',
  nutty: 'nussig',
  sweet: 'süß',
  umami: 'umami',
  smoky: 'rauchig',
  crunchy: 'knusprig',
  dairy: 'Milchprodukt',
}

export type ModuleDiet = 'vegan' | 'vegetarian' | 'fish' | 'meat'

export const MODULE_DIET_LABELS: Record<ModuleDiet, string> = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarisch',
  fish: 'Fisch',
  meat: 'Fleisch',
}

/** Schnellfilter der Bauküche: alles, nur vegetarisch (inkl. vegan) oder nur vegan. */
export type DietFilter = 'all' | 'vegetarian' | 'vegan'

export const DIET_FILTER_LABELS: Record<DietFilter, string> = {
  all: 'Alles',
  vegetarian: 'Vegetarisch',
  vegan: 'Vegan',
}

export type Allergen = 'gluten' | 'lactose' | 'nuts' | 'peanut' | 'sesame' | 'soy' | 'fish' | 'egg'

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: 'Gluten',
  lactose: 'Laktose',
  nuts: 'Nüsse',
  peanut: 'Erdnuss',
  sesame: 'Sesam',
  soy: 'Soja',
  fish: 'Fisch',
  egg: 'Ei',
}

/** raw = roh/angerührt, steep = quellen lassen. */
export type CookMethod = 'raw' | 'boil' | 'steep' | 'pan' | 'oven'

export const COOK_METHOD_LABELS: Record<CookMethod, string> = {
  raw: 'Roh / angerührt',
  boil: 'Kochen',
  steep: 'Quellen lassen',
  pan: 'Pfanne',
  oven: 'Ofen',
}

/** Darreichung, abgeleitet aus der Basis. */
export type DishFormat = 'bowl' | 'wrap' | 'pan' | 'salad'

export const FORMAT_LABELS: Record<DishFormat, string> = {
  bowl: 'Bowl',
  wrap: 'Wrap',
  pan: 'Pfanne',
  salad: 'Salat',
}

export interface Nutrition {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
}

export interface ModuleIngredient {
  name: string
  /** Menge pro Portion. */
  amount: number
  unit: string
  category: ShoppingCategory
}

/** Grafik-Stücke der Baustein-Illustrationen (`features/builder/blockArt.tsx`). */
export const PIECE_KINDS = [
  'grain', 'quinoa', 'bulgur', 'chickpea', 'bean', 'lentil', 'pea', 'kernel', 'aril',
  'tofu', 'tempeh', 'feta', 'egg', 'salmon', 'chicken',
  'wedge', 'potato', 'noodle', 'soba', 'wrap',
  'leaf', 'spinach', 'broccoli', 'cauliflower', 'cucumber', 'zucchini', 'tomato', 'avocado',
  'pepper', 'cabbage', 'carrot', 'kimchi',
  'sesame', 'walnut', 'pumpkinseed', 'onion', 'zaatar', 'chili', 'herb', 'lime',
] as const
export type PieceKind = (typeof PIECE_KINDS)[number]

export const SAUCE_KINDS = ['smooth', 'creamy', 'herby', 'chunky', 'glaze'] as const
export type SauceKind = (typeof SAUCE_KINDS)[number]

export const PIECE_LABELS: Record<PieceKind, string> = {
  grain: 'Reis', quinoa: 'Quinoa', bulgur: 'Bulgur', chickpea: 'Kichererbsen', bean: 'Bohnen', lentil: 'Linsen',
  pea: 'Erbsen', kernel: 'Mais', aril: 'Granatapfelkerne', tofu: 'Tofu', tempeh: 'Tempeh', feta: 'Feta', egg: 'Ei',
  salmon: 'Lachs', chicken: 'Hähnchen', wedge: 'Spalten', potato: 'Kartoffeln', noodle: 'Nudeln', soba: 'Soba',
  wrap: 'Wrap', leaf: 'Salatblätter', spinach: 'Spinat', broccoli: 'Brokkoli', cauliflower: 'Blumenkohl',
  cucumber: 'Gurke', zucchini: 'Zucchini', tomato: 'Tomaten', avocado: 'Avocado', pepper: 'Paprika', cabbage: 'Kohl',
  carrot: 'Möhren', kimchi: 'Kimchi', sesame: 'Sesam', walnut: 'Walnüsse', pumpkinseed: 'Kerne', onion: 'Röstzwiebeln',
  zaatar: 'Gewürz', chili: 'Chili', herb: 'Kräuter', lime: 'Limette',
}

export const SAUCE_LABELS: Record<SauceKind, string> = {
  smooth: 'glatt',
  creamy: 'cremig',
  herby: 'mit Kräutern',
  chunky: 'stückig',
  glaze: 'Glasur',
}

/** Gewählte Grafik eines Bausteins: Saucen als Pfütze, alles andere als Stücke. */
export interface BlockArtChoice {
  piece?: PieceKind
  sauce?: SauceKind
}

export interface BuildingBlock {
  id: ID
  slot: Slot
  name: string
  /** Kurzbeschreibung für die Karte. */
  tagline: string
  /** Leitfarbe für Teller-Vorschau und Karte. */
  color: string
  /** Portionsgröße fürs Anrichten, z. B. 150 g. */
  portion: { amount: number; unit: string }
  method: CookMethod
  /** Aktive Arbeit (Schneiden, Anrühren) in Minuten. */
  prepMinutes: number
  /** Passive Garzeit in Minuten (0 bei roh). */
  cookMinutes: number
  prepText: string
  cookText?: string
  /** Für „Während … : …“, z. B. „der Reis quillt“. */
  whileText?: string
  cuisines: Cuisine[]
  tastes: Taste[]
  diet: ModuleDiet
  allergens: Allergen[]
  /** Pro Portion. */
  nutrition: Nutrition
  /** Geschätzte Kosten pro Portion in Euro. */
  costPerPortion: number
  /** Einkaufszutaten pro Portion. */
  ingredients: ModuleIngredient[]
  /** Stichworte für den Kühlschrank-Radar (Kleinbuchstaben). */
  fridgeTags: string[]
  /** Nur Basis: Sättigungsfaktor 1–3 und Darreichung. */
  satiety?: 1 | 2 | 3
  format?: DishFormat
  /** Optionaler Verweis auf einen vorgekochten Baustein im Vorrat. */
  prepItemId?: ID
  /** Rezept, das zeigt, wie der Baustein von Grund auf zubereitet wird. */
  recipeId?: ID
  /** Grafik; fehlt sie, gilt die Vorgabe des Katalogs bzw. des Slots. */
  art?: BlockArtChoice
}

/** Präfix der IDs eigener Bausteine (unterscheidet sie vom Grund-Katalog). */
export const CUSTOM_BLOCK_PREFIX = 'cb-'

/** Selbst angelegter Baustein der Bauküche – gespeichert und synchronisiert. */
export interface CustomBlock extends BuildingBlock, SyncMeta {
  createdAt: string
}

export type ComboPicks = Partial<Record<Slot, ID>>

/** Ziel-Fokus des Nutrition-Sliders. */
export type Focus = 'balanced' | 'protein' | 'fiber' | 'budget'

export const FOCUS_LABELS: Record<Focus, string> = {
  balanced: 'Ausgewogen',
  protein: 'High Protein',
  fiber: 'Ballaststoffe',
  budget: 'Budget',
}

/** Schärfegrad 0–3. */
export type SpiceLevel = 0 | 1 | 2 | 3

/** Gespeicherte Lieblingskombination („Dienstags-Bowl“). */
export interface SavedCombo extends SyncMeta {
  id: ID
  name: string
  picks: ComboPicks
  servings: number
  spice: SpiceLevel
  focus: Focus
}
