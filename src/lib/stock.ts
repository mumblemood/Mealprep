import type {
  BatchConsumption,
  ISODate,
  PrepCategory,
  PrepItem,
  ShelfStatus,
  StockBatch,
  StockMovement,
  StorageLocation,
} from '../types'
import { STORAGE_LOCATIONS } from '../types'
import { addDays, parseISODate, toISODate } from './dates'
import { getExpiryInfo, type ShelfInfo } from './prepStatus'

/**
 * Richtwerte für die Haltbarkeit in Tagen je Kategorie und Lagerort.
 * Bewusst vorsichtig; bei Produkten mit MHD lieber das Datum übernehmen.
 */
const SHELF_LIFE_DEFAULTS: Record<PrepCategory, Record<StorageLocation, number>> = {
  Kochbasen: { freezer: 90, fridge: 4, pantry: 2 },
  'Saucen & Basen': { freezer: 90, fridge: 4, pantry: 2 },
  Proteine: { freezer: 90, fridge: 3, pantry: 1 },
  Gemüse: { freezer: 270, fridge: 7, pantry: 5 },
  'Getreide & Beilagen': { freezer: 90, fridge: 4, pantry: 180 },
  Obst: { freezer: 270, fridge: 7, pantry: 5 },
  'Brot & Backwaren': { freezer: 90, fridge: 7, pantry: 4 },
  'Milchprodukte & Käse': { freezer: 90, fridge: 10, pantry: 1 },
  'Tofu & Fleischersatz': { freezer: 120, fridge: 7, pantry: 1 },
  Fertiggerichte: { freezer: 90, fridge: 3, pantry: 1 },
  Sonstiges: { freezer: 90, fridge: 7, pantry: 30 },
}

export function defaultShelfLifeDays(category: PrepCategory, location: StorageLocation): number {
  return SHELF_LIFE_DEFAULTS[category][location]
}

export function computeExpiry(storedDate: ISODate, shelfLifeDays: number): ISODate {
  return toISODate(addDays(parseISODate(storedDate), shelfLifeDays))
}

/** Ampel einer Einlagerung; Gesamt-Haltbarkeit = Einlagerung bis Ablauf. */
export function getBatchShelfInfo(batch: Pick<StockBatch, 'storedDate' | 'expiresOn'>, today: Date = new Date()): ShelfInfo {
  const total = Math.max(1, Math.round((parseISODate(batch.expiresOn).getTime() - parseISODate(batch.storedDate).getTime()) / 86_400_000))
  return getExpiryInfo(batch.expiresOn, total, today)
}

export const isBatchActive = (b: Pick<StockBatch, 'quantity' | 'deletedAt'>) => !b.deletedAt && b.quantity > 0

/** Verbrauchsreihenfolge: was zuerst abläuft, dann was zuerst eingelagert wurde. */
export function compareBatchesFifo(a: StockBatch, b: StockBatch): number {
  return a.expiresOn.localeCompare(b.expiresOn) || a.storedDate.localeCompare(b.storedDate) || a.id.localeCompare(b.id)
}

const round = (n: number) => Math.round(n * 100) / 100

/**
 * Plant eine Entnahme über mehrere Einlagerungen (älteste zuerst).
 * @returns Entnahmen je Charge und die Menge, die nicht gedeckt werden konnte.
 */
export function planConsumption(batches: StockBatch[], units: number): { takes: BatchConsumption[]; shortfall: number } {
  let rest = units
  const takes: BatchConsumption[] = []
  for (const batch of batches.filter(isBatchActive).sort(compareBatchesFifo)) {
    if (rest <= 0) break
    const take = Math.min(batch.quantity, rest)
    takes.push({ batchId: batch.id, units: round(take) })
    rest = round(rest - take)
  }
  return { takes, shortfall: Math.max(0, rest) }
}

export interface ItemStockSummary {
  total: number
  batchCount: number
  oldestStoredDate?: ISODate
  nextExpiry?: ISODate
  locations: StorageLocation[]
}

/** Kennzahlen eines Lebensmittels aus seinen Einlagerungen. */
export function summarizeBatches(batches: StockBatch[]): ItemStockSummary {
  const active = batches.filter(isBatchActive)
  const sorted = [...active].sort(compareBatchesFifo)
  const stored = active.map((b) => b.storedDate).sort()
  return {
    total: round(active.reduce((s, b) => s + b.quantity, 0)),
    batchCount: active.length,
    oldestStoredDate: stored[0],
    nextExpiry: sorted[0]?.expiresOn,
    locations: STORAGE_LOCATIONS.filter((l) => active.some((b) => b.location === l)),
  }
}

/** Abgeleitete Felder des Lebensmittels; `null`, wenn sich nichts ändert. */
export function deriveItemFields(
  item: Pick<PrepItem, 'portionsAvailable' | 'frozenDate'>,
  batches: StockBatch[],
): Pick<PrepItem, 'portionsAvailable' | 'frozenDate'> | null {
  const s = summarizeBatches(batches)
  const next = { portionsAvailable: s.total, frozenDate: s.oldestStoredDate ?? item.frozenDate }
  return next.portionsAvailable === item.portionsAvailable && next.frozenDate === item.frozenDate ? null : next
}

export interface OverviewEntry {
  batch: StockBatch
  item: PrepItem
  shelf: ShelfInfo
}

export interface OverviewGroup {
  location: StorageLocation
  compartments: { compartment: string; entries: OverviewEntry[] }[]
  total: number
}

const URGENCY: Record<ShelfStatus, number> = { expired: 0, useSoon: 1, fresh: 2 }

export function compareByUrgency(a: { shelf: ShelfInfo }, b: { shelf: ShelfInfo }): number {
  return URGENCY[a.shelf.status] - URGENCY[b.shelf.status] || a.shelf.daysLeft - b.shelf.daysLeft
}

export const NO_COMPARTMENT = 'Ohne Fach'

/**
 * Lagerort-Übersicht: aktive Einlagerungen nach Ort und Fach gruppiert,
 * innerhalb eines Fachs nach Dringlichkeit sortiert.
 */
export function buildStockOverview(
  batches: StockBatch[],
  items: ReadonlyMap<string, PrepItem>,
  today: Date = new Date(),
): OverviewGroup[] {
  const groups: OverviewGroup[] = []
  for (const location of STORAGE_LOCATIONS) {
    const entries: OverviewEntry[] = []
    for (const batch of batches) {
      const item = items.get(batch.itemId)
      if (batch.location !== location || !isBatchActive(batch) || !item || item.deletedAt) continue
      entries.push({ batch, item, shelf: getBatchShelfInfo(batch, today) })
    }
    if (entries.length === 0) continue
    const byCompartment = new Map<string, OverviewEntry[]>()
    for (const e of entries) {
      const key = e.batch.compartment?.trim() || NO_COMPARTMENT
      byCompartment.set(key, [...(byCompartment.get(key) ?? []), e])
    }
    const compartments = [...byCompartment]
      .sort(([a], [b]) => (a === NO_COMPARTMENT ? 1 : b === NO_COMPARTMENT ? -1 : a.localeCompare(b, 'de', { numeric: true })))
      .map(([compartment, list]) => ({ compartment, entries: list.sort(compareByUrgency) }))
    groups.push({ location, compartments, total: entries.length })
  }
  return groups
}

/** Einlagerungen, die bald ablaufen oder abgelaufen sind – dringendste zuerst. */
export function urgentBatches(
  batches: StockBatch[],
  items: ReadonlyMap<string, PrepItem>,
  today: Date = new Date(),
  limit = 5,
): OverviewEntry[] {
  return buildStockOverview(batches, items, today)
    .flatMap((g) => g.compartments.flatMap((c) => c.entries))
    .filter((e) => e.shelf.status !== 'fresh')
    .sort(compareByUrgency)
    .slice(0, limit)
}

/** Kurzer Etiketten-Code zum Beschriften von Dosen/Beuteln, z. B. „K7Q“. */
export function batchLabel(id: string): string {
  const alphabet = 'ACDEFGHJKLMNPQRTUVWXY34679'
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  let code = ''
  for (let i = 0; i < 3; i++) {
    code += alphabet[h % alphabet.length]
    h = Math.floor(h / alphabet.length)
  }
  return code
}

/** Für den Abgleich von Namen bei der Schnellerfassung. */
export function normalizeItemName(name: string): string {
  return name.trim().toLocaleLowerCase('de').replace(/\s+/g, ' ')
}

/** Bestand einer Einlagerung aus Anfangsmenge und Bewegungen, nie unter 0. */
export function batchQuantity(batch: Pick<StockBatch, 'id' | 'initialQuantity'>, movements: StockMovement[]): number {
  const sum = movements.filter((m) => m.batchId === batch.id && !m.deletedAt).reduce((s, m) => s + m.delta, 0)
  return Math.max(0, round(batch.initialQuantity + sum))
}

/** Deterministische ID einer „Gekocht“-Abbuchung: doppeltes Kochen auf zwei Geräten zählt einmal. */
export const cookMovementId = (mealId: string, batchId: string) => `cook-${mealId}-${batchId}`

/** Deterministische ID der Übernahme eines Alt-Bestands (vor dem Bewegungsbuch). */
export const legacyMovementId = (batchId: string) => `mig-${batchId}`

/**
 * Altbestand ohne Bewegungen: Die Differenz zwischen Anfangs- und Restmenge
 * wird als eine Korrektur übernommen (gleiche ID auf allen Geräten).
 */
export function legacyMovementFor(batch: StockBatch): StockMovement | null {
  const delta = round(batch.quantity - batch.initialQuantity)
  if (delta === 0) return null
  return {
    id: legacyMovementId(batch.id),
    batchId: batch.id,
    itemId: batch.itemId,
    delta,
    reason: 'correction',
    updatedAt: batch.updatedAt,
  }
}
