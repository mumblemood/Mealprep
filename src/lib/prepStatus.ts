import type { PrepItem, ShelfStatus } from '../types'
import { addDays, daysBetween, parseISODate, toISODate } from './dates'

export interface ShelfInfo {
  status: ShelfStatus
  /** Verbleibende Tage (negativ = seit X Tagen abgelaufen). */
  daysLeft: number
  expiresOn: string
}

/** Ab wie vielen Resttagen eine Basis als "bald verbrauchen" gilt. */
export function useSoonThreshold(shelfLifeDays: number): number {
  return Math.max(7, Math.round(shelfLifeDays * 0.2))
}

export function getShelfInfo(
  item: Pick<PrepItem, 'frozenDate' | 'shelfLifeDays'>,
  today: Date = new Date(),
): ShelfInfo {
  const expires = addDays(parseISODate(item.frozenDate), item.shelfLifeDays)
  return getExpiryInfo(toISODate(expires), item.shelfLifeDays, today)
}

/** Ampel anhand eines festen Ablaufdatums; `shelfLifeDays` steuert die Schwelle „bald verbrauchen“. */
export function getExpiryInfo(expiresOn: string, shelfLifeDays: number, today: Date = new Date()): ShelfInfo {
  const daysLeft = daysBetween(today, parseISODate(expiresOn))
  let status: ShelfStatus = 'fresh'
  if (daysLeft < 0) status = 'expired'
  else if (daysLeft <= useSoonThreshold(shelfLifeDays)) status = 'useSoon'
  return { status, daysLeft, expiresOn }
}

export const SHELF_STATUS_LABELS: Record<ShelfStatus, string> = {
  fresh: 'frisch',
  useSoon: 'bald verbrauchen',
  expired: 'abgelaufen',
}
