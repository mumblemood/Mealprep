import type { PrepItem, StockBatch } from '../types'
import { computeExpiry } from '../lib/stock'

/** Deterministische ID der Start-Charge eines Lebensmittels (Migration & Seed). */
export const initialBatchId = (itemId: string) => `batch-${itemId}`

/** Überführt den bisherigen Einzelbestand in eine Einlagerung im Gefrierschrank. */
export function initialBatchFor(item: PrepItem): StockBatch {
  return {
    id: initialBatchId(item.id),
    itemId: item.id,
    quantity: item.portionsAvailable,
    initialQuantity: item.portionsAvailable,
    storedDate: item.frozenDate,
    expiresOn: computeExpiry(item.frozenDate, item.shelfLifeDays),
    location: 'freezer',
    source: 'selfmade',
    updatedAt: item.updatedAt,
  }
}
