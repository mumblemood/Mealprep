import type { ISODate } from '../types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Lokales Kalenderdatum als `YYYY-MM-DD`. */
export function toISODate(date: Date): ISODate {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Parst `YYYY-MM-DD` als lokales Datum (00:00 Uhr). */
export function parseISODate(value: ISODate): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/** Ganze Kalendertage zwischen zwei Daten (b − a), robust gegenüber Sommerzeit. */
export function daysBetween(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((utcB - utcA) / MS_PER_DAY)
}

export function nowISO(): string {
  return new Date().toISOString()
}
