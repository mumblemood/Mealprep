import type { ShoppingCategory, ShoppingCheck, ShoppingListItem } from '../types'

/** Häufige Einheiten für Vorschläge im Eingabefeld und zum Erkennen in Freitext. */
export const SHOPPING_UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'Stk',
  'Pck',
  'Dose',
  'Glas',
  'Flasche',
  'Bund',
  'Becher',
  'Beutel',
  'Netz',
  'Kopf',
  'Tube',
  'Rolle',
  'EL',
  'TL',
  'Prise',
] as const

const UNIT_LOOKUP = new Map<string, string>([
  ...SHOPPING_UNITS.map((u) => [u.toLowerCase(), u] as const),
  ['gramm', 'g'],
  ['kilo', 'kg'],
  ['liter', 'l'],
  ['stück', 'Stk'],
  ['st', 'Stk'],
  ['x', 'Stk'],
  ['päckchen', 'Pck'],
  ['packung', 'Pck'],
  ['pkg', 'Pck'],
  ['dosen', 'Dose'],
  ['gläser', 'Glas'],
  ['flaschen', 'Flasche'],
])

/** Zahl mit Komma oder Punkt („1,5“) oder als Bruch („1/2“). */
export function parseAmount(raw: string): number | undefined {
  const t = raw.trim().replace(',', '.')
  if (!t) return undefined
  const frac = /^(\d+)\/(\d+)$/.exec(t)
  const n = frac ? Number(frac[1]) / Number(frac[2]) : Number(t)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export interface ParsedQuantity {
  name: string
  amount?: number
  unit?: string
}

/**
 * Erkennt eine vorangestellte Menge in Freitext:
 * „2 Zitronen“ → 2 × Zitronen, „500 g Hack“ → 500 g Hack, „1,5l Milch“ → 1,5 l Milch,
 * „Milch 2 l“ → 2 l Milch. Ohne Zahl bleibt der Text unverändert.
 */
export function parseQuantity(text: string): ParsedQuantity {
  const t = text.trim().replace(/\s+/g, ' ')
  const lead = /^(\d+(?:[.,]\d+)?|\d+\/\d+)\s*([^\d\s]+\.?)?\s+(.+)$/.exec(t)
  if (lead) {
    const amount = parseAmount(lead[1]!)
    const unitRaw = lead[2]?.replace(/\.$/, '')
    const unit = unitRaw ? UNIT_LOOKUP.get(unitRaw.toLowerCase()) : undefined
    if (amount !== undefined) {
      // Unbekanntes Wort hinter der Zahl gehört zum Namen („2 Zitronen“)
      if (unitRaw && !unit) return { name: `${lead[2]} ${lead[3]}`.trim(), amount }
      return { name: lead[3]!.trim(), amount, ...(unit ? { unit } : {}) }
    }
  }
  const trail = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*([^\d\s]+)?$/.exec(t)
  if (trail) {
    const amount = parseAmount(trail[2]!)
    const unit = trail[3] ? UNIT_LOOKUP.get(trail[3].replace(/\.$/, '').toLowerCase()) : undefined
    if (amount !== undefined && (!trail[3] || unit)) return { name: trail[1]!.trim(), amount, ...(unit ? { unit } : {}) }
  }
  return { name: t }
}

/** Normalisiert eine eingegebene Einheit („stück“ → „Stk“), unbekannte bleiben wie eingegeben. */
export function normalizeShoppingUnit(unit: string): string {
  const t = unit.trim().replace(/\.$/, '')
  return UNIT_LOOKUP.get(t.toLowerCase()) ?? t
}

export interface EditedShoppingList {
  items: ShoppingListItem[]
  byCategory: { category: ShoppingCategory; items: ShoppingListItem[] }[]
  /** Von Hand von der Liste genommene Einträge (zum Wiederherstellen). */
  removed: ShoppingListItem[]
}

/**
 * Wendet Bearbeitungen von Hand auf die berechnete Liste an:
 * Name/Menge/Einheit werden überschrieben (Original bleibt in `original`),
 * entfernte Einträge landen in `removed`.
 */
export function applyShoppingEdits(
  byCategory: { category: ShoppingCategory; items: ShoppingListItem[] }[],
  checks: readonly ShoppingCheck[],
): EditedShoppingList {
  const edits = new Map(checks.map((c) => [c.id, c]))
  const removed: ShoppingListItem[] = []
  const groups = byCategory
    .map((g) => ({
      category: g.category,
      items: g.items.flatMap((item) => {
        const e = edits.get(item.key)
        if (!e) return [item]
        const edited = hasEdit(e) ? applyEdit(item, e) : item
        if (e.removed) {
          removed.push(edited)
          return []
        }
        return [edited]
      }),
    }))
    .filter((g) => g.items.length > 0)
  return { items: groups.flatMap((g) => g.items), byCategory: groups, removed }
}

function hasEdit(e: ShoppingCheck): boolean {
  return e.name !== undefined || e.amount !== undefined || e.unit !== undefined
}

function applyEdit(item: ShoppingListItem, e: ShoppingCheck): ShoppingListItem {
  return {
    ...item,
    name: e.name?.trim() || item.name,
    amount: e.amount ?? item.amount,
    unit: e.amount !== undefined || e.unit !== undefined ? (e.unit ?? '') : item.unit,
    original: { name: item.name, amount: item.amount, unit: item.unit },
  }
}
