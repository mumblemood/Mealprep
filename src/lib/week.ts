import type { ISODate } from '../types'
import { addDays, parseISODate, toISODate } from './dates'

/** Montag der Woche, in der `date` liegt. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const weekday = (d.getDay() + 6) % 7 // Mo = 0
  return addDays(d, -weekday)
}

export function weekDates(monday: Date): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(monday, i)))
}

/** ISO-8601-Kalenderwoche. */
export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
}

const dayFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' })
const weekdayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })
const longFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

export const formatDay = (iso: ISODate) => dayFmt.format(parseISODate(iso))
export const formatWeekday = (iso: ISODate) => weekdayFmt.format(parseISODate(iso))
export const formatLongDay = (iso: ISODate) => longFmt.format(parseISODate(iso))

export function formatRange(from: ISODate, to: ISODate): string {
  return `${formatDay(from)} – ${formatDay(to)}`
}
