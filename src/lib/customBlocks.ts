import {
  CUSTOM_BLOCK_PREFIX,
  type BlockArtChoice,
  type BuildingBlock,
  type CookMethod,
  type CustomBlock,
  type ModuleDiet,
  type Recipe,
  type ShoppingCategory,
  type Slot,
} from '../types'

/**
 * Eigene Bausteine der Bauküche: Vorgaben fürs Formular, Übernahme aus einem
 * Rezept („als Baustein markieren“), Prüfung und Zusammenführung mit dem
 * statischen Grund-Katalog.
 */

/** Formularinhalt: ein Baustein ohne ID. */
export type BlockDraft = Omit<BuildingBlock, 'id'>

export const isCustomBlockId = (id: string) => id.startsWith(CUSTOM_BLOCK_PREFIX)

/** Leitfarben zur Auswahl (Teller-Vorschau und Kartenbild). */
export const BLOCK_COLORS = [
  '#F1EADB', '#E8CC85', '#D9BE86', '#E89B5C', '#C9A27E', '#9C8468',
  '#9CC27A', '#5E8C4A', '#3F6B3A', '#B5CF4A', '#E6C84B', '#E07A3A',
  '#D2452F', '#B8321E', '#8E3B5A', '#6F4A8E', '#F3E9D2', '#7D8A4A',
] as const

interface SlotDefaults {
  color: string
  art: BlockArtChoice
  method: CookMethod
  portion: { amount: number; unit: string }
  category: ShoppingCategory
}

const SLOT_DEFAULTS: Record<Slot, SlotDefaults> = {
  base: { color: '#E8CC85', art: { piece: 'grain' }, method: 'boil', portion: { amount: 80, unit: 'g roh' }, category: 'Trockenvorrat' },
  protein: { color: '#D9BE86', art: { piece: 'bean' }, method: 'pan', portion: { amount: 120, unit: 'g' }, category: 'Kühlregal' },
  veg: { color: '#9CC27A', art: { piece: 'broccoli' }, method: 'pan', portion: { amount: 120, unit: 'g' }, category: 'Gemüse' },
  sauce: { color: '#E6C84B', art: { sauce: 'creamy' }, method: 'raw', portion: { amount: 40, unit: 'g' }, category: 'Sonstiges' },
  finish: { color: '#7D8A4A', art: { piece: 'herb' }, method: 'raw', portion: { amount: 10, unit: 'g' }, category: 'Sonstiges' },
}

export const defaultCategoryForSlot = (slot: Slot): ShoppingCategory => SLOT_DEFAULTS[slot].category

/** Leerer Baustein für einen Slot mit sinnvollen Vorgaben. */
export function emptyBlockDraft(slot: Slot): BlockDraft {
  const d = SLOT_DEFAULTS[slot]
  return {
    slot,
    name: '',
    tagline: '',
    color: d.color,
    art: { ...d.art },
    portion: { ...d.portion },
    method: d.method,
    prepMinutes: d.method === 'raw' ? 2 : 5,
    cookMinutes: d.method === 'raw' ? 0 : 15,
    prepText: '',
    cuisines: [],
    tastes: [],
    diet: 'vegan',
    allergens: [],
    nutrition: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    costPerPortion: 0,
    ingredients: [],
    fridgeTags: [],
    ...(slot === 'base' ? { satiety: 2 as const, format: 'bowl' as const } : {}),
  }
}

/** Grafik passend zum Slot: Saucen sind Pfützen, alles andere Stücke. */
export function artForSlot(slot: Slot, art: BlockArtChoice | undefined): BlockArtChoice {
  const fallback = SLOT_DEFAULTS[slot].art
  if (slot === 'sauce') return { sauce: art?.sauce ?? fallback.sauce }
  return { piece: art?.piece ?? fallback.piece }
}

const has = (text: string, words: readonly string[]) => words.some((w) => text.includes(w))

/** Rät den Slot aus Rezeptname und Tags. */
export function guessSlot(recipe: Pick<Recipe, 'name' | 'tags'>): Slot {
  const text = `${recipe.name} ${recipe.tags.join(' ')}`.toLowerCase()
  if (has(text, ['sauce', 'soße', 'dip', 'dressing', 'pesto', 'salsa', 'chimichurri', 'aioli', 'mayo', 'creme', 'joghurt', 'hummus', 'vinaigrette', 'marinade'])) return 'sauce'
  if (has(text, ['topping', 'crunch', 'streusel', 'gewürzmischung', 'chili-öl', 'chiliöl', 'pickles', 'eingelegt', 'röst'])) return 'finish'
  if (has(text, ['reis', 'nudel', 'pasta', 'kartoffel', 'brot', 'quinoa', 'bulgur', 'couscous', 'wrap', 'tortilla', 'fladen', 'polenta', 'gnocchi'])) return 'base'
  if (has(text, ['tofu', 'tempeh', 'hähnchen', 'huhn', 'chicken', 'lachs', 'fisch', 'bohnen', 'linsen', 'kichererbsen', 'fleisch', 'rind', 'schwein', 'hack', 'falafel', 'ei ', 'eier', 'seitan'])) return 'protein'
  return 'veg'
}

/** Erster Satz der Beschreibung (ohne „Quelle: …“), höchstens 80 Zeichen. */
function taglineFrom(description: string): string {
  const text = description.replace(/\s*Quelle:.*$/s, '').trim()
  const first = text.split(/(?<=[.!?])\s/)[0] ?? ''
  return first.length > 80 ? `${first.slice(0, 77).trimEnd()} …` : first
}

const round = (x: number) => Math.round(x * 100) / 100

/**
 * Baustein-Vorschlag aus einem Rezept: Name, Ernährung, Zutaten pro Portion,
 * Zeiten aus den Schritten und Verweis aufs Rezept.
 */
export function blockDraftFromRecipe(recipe: Recipe, slot: Slot = guessSlot(recipe)): BlockDraft {
  const draft = emptyBlockDraft(slot)
  const servings = recipe.servings > 0 ? recipe.servings : 1
  const end = Math.max(0, ...recipe.steps.map((s) => s.startMinute + s.durationMinutes))
  const active = recipe.steps.filter((s) => s.lane === 'prep').reduce((sum, s) => sum + s.durationMinutes, 0)
  const prepMinutes = Math.min(active || Math.min(end, 5), end || active)
  const cookMinutes = Math.max(0, end - prepMinutes)
  const diet: ModuleDiet = recipe.baseDiet === 'vegan' ? 'vegan' : 'vegetarian'
  return {
    ...draft,
    name: recipe.name,
    tagline: taglineFrom(recipe.description),
    diet,
    method: cookMinutes === 0 ? 'raw' : draft.method === 'raw' ? 'pan' : draft.method,
    prepMinutes,
    cookMinutes,
    prepText: recipe.steps.length ? `Nach Rezept „${recipe.name}“ zubereiten.` : '',
    portion: { amount: 1, unit: 'Portion' },
    ingredients: recipe.ingredients.map((i) => ({ name: i.name, amount: round(i.amount / servings), unit: i.unit, category: i.category })),
    recipeId: recipe.id,
  }
}

/** Fehlermeldungen fürs Formular; leer, wenn der Baustein gespeichert werden kann. */
export function validateBlockDraft(d: BlockDraft): string[] {
  const errors: string[] = []
  if (!d.name.trim()) errors.push('Bitte einen Namen eingeben.')
  if (!(d.portion.amount > 0) || !d.portion.unit.trim()) errors.push('Bitte eine Portionsgröße angeben.')
  const numbers = [d.prepMinutes, d.cookMinutes, d.costPerPortion, ...Object.values(d.nutrition)]
  if (numbers.some((n) => !Number.isFinite(n) || n < 0)) errors.push('Zeiten, Nährwerte und Kosten dürfen nicht negativ sein.')
  return errors
}

/**
 * Bereinigt den Entwurf fürs Speichern: Texte getrimmt, Grafik passend zum Slot,
 * ohne Zutaten wird der Baustein selbst zur Einkaufszeile, Radar-Stichwort = Name.
 */
export function normalizeBlockDraft(d: BlockDraft): BlockDraft {
  const name = d.name.trim()
  const ingredients = d.ingredients
    .map((i) => ({ ...i, name: i.name.trim(), unit: i.unit.trim() }))
    .filter((i) => i.name && i.amount > 0)
  const base = d.slot === 'base'
  const { satiety, format, ...rest } = d
  return {
    ...rest,
    name,
    tagline: d.tagline.trim(),
    prepText: d.prepText.trim() || `${name} vorbereiten.`,
    cookText: d.cookText?.trim() || undefined,
    art: artForSlot(d.slot, d.art),
    cookMinutes: d.method === 'raw' ? 0 : d.cookMinutes,
    ingredients: ingredients.length
      ? ingredients
      : [{ name, amount: d.portion.amount, unit: d.portion.unit.replace(/\s*roh$/, ''), category: defaultCategoryForSlot(d.slot) }],
    fridgeTags: d.fridgeTags.length ? d.fridgeTags : [name.toLowerCase()],
    ...(base ? { satiety: satiety ?? 2, format: format ?? 'bowl' } : {}),
  }
}

/** Grund-Katalog plus aktive eigene Bausteine. */
export function mergeCatalog(base: readonly BuildingBlock[], custom: readonly CustomBlock[]): BuildingBlock[] {
  return [...base, ...custom.filter((b) => !b.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'de'))]
}

/** Aktiver eigener Baustein, der aus diesem Rezept entstanden ist. */
export function blockForRecipe(custom: readonly CustomBlock[], recipeId: string): CustomBlock | undefined {
  return custom.find((b) => !b.deletedAt && b.recipeId === recipeId)
}
