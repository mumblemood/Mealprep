import { FOCUS_LABELS, SLOTS, type ComboPicks, type Focus, type SpiceLevel } from '../types'
import { catalogIndex, type Catalog } from './combo'

/** Zustand des Baukastens – auch Inhalt eines Teilen-Links. */
export interface ComboState {
  picks: ComboPicks
  servings: number
  spice: SpiceLevel
  focus: Focus
}

/** Kompakter, URL-tauglicher Code: `b-quinoa~p-tofu~v-gurke~s-tahini~~2~1~balanced`. */
export function encodeCombo(s: ComboState): string {
  return [...SLOTS.map((slot) => s.picks[slot] ?? ''), s.servings, s.spice, s.focus].join('~')
}

export function decodeCombo(code: string, catalog: Catalog): ComboState | null {
  const parts = code.split('~')
  if (parts.length !== SLOTS.length + 3) return null
  const index = catalogIndex(catalog)
  const picks: ComboPicks = {}
  for (const [n, slot] of SLOTS.entries()) {
    const id = parts[n]
    if (!id) continue
    if (index.get(id)?.slot !== slot) return null
    picks[slot] = id
  }
  const servings = Number(parts[SLOTS.length])
  const spice = Number(parts[SLOTS.length + 1])
  const focus = parts[SLOTS.length + 2] as Focus
  if (!Number.isInteger(servings) || servings < 1 || servings > 20) return null
  if (![0, 1, 2, 3].includes(spice) || !(focus in FOCUS_LABELS)) return null
  return { picks, servings, spice: spice as SpiceLevel, focus }
}
