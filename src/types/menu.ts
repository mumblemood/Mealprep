import type { ID, SyncMeta } from './common'

/**
 * Gang eines Rezepts. Fehlt `Recipe.course`, schätzt die App den Gang aus Typ
 * und Tags (`classifyCourse` in `src/lib/starters.ts`) – für den Filter
 * „Nur Vorspeisen“, wenn im Planer eine Vorspeise dazukommt.
 */
export type Course = 'starter' | 'main'

export const COURSE_LABELS: Record<Course, string> = {
  starter: 'Vorspeise',
  main: 'Hauptspeise',
}

/** Optionale Paarungs-Hinweise direkt am Rezept (z. B. aus Importdateien). */
export interface RecipePairing {
  /** Gänge, mit denen das Rezept kombiniert werden kann. */
  compatibleCourses?: Course[]
  /** Ausdrücklich empfohlene Partner-Rezepte. */
  recommendedRecipeIds?: ID[]
}

/** Ernährung des ganzen Menüs: steuert, ob Add-ons (meist Fleisch/Fisch) aktiv sind. */
export type MenuDietMode = 'vegan' | 'vegetarian' | 'with-addons'

export const MENU_DIET_LABELS: Record<MenuDietMode, string> = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarisch',
  'with-addons': 'Mit Add-ons',
}

/**
 * Wie die Schritte beider Gänge im Kochmodus verzahnt werden:
 * - `parallel`: beide gleichzeitig, fertig zur selben Zeit,
 * - `sequential`: erst die Vorspeise komplett, dann die Hauptspeise,
 * - `staged`: Vorspeise wird serviert, während die Hauptspeise zu Ende gart.
 */
export type MenuTimingMode = 'parallel' | 'sequential' | 'staged'

export const MENU_TIMING_LABELS: Record<MenuTimingMode, string> = {
  parallel: 'Parallel',
  sequential: 'Nacheinander',
  staged: 'Gestaffelt',
}

export const MENU_TIMING_HINTS: Record<MenuTimingMode, string> = {
  parallel: 'Beide Gänge werden gleichzeitig fertig.',
  sequential: 'Erst die Vorspeise kochen, dann die Hauptspeise.',
  staged: 'Vorspeise kommt auf den Tisch, während die Hauptspeise zu Ende gart.',
}

/**
 * Menü = feste Verknüpfung von Vorspeise und Hauptspeise (2026-12-21 kurz
 * eingeführt, nicht mehr in der Oberfläche). Tabelle und Sync bleiben, damit
 * vorhandene Daten und Sicherungen erhalten bleiben.
 */
export interface Menu extends SyncMeta {
  id: ID
  name: string
  starterRecipeId: ID
  mainRecipeId: ID
  /** Zielportionen für beide Gänge. */
  targetServings: number
  dietMode: MenuDietMode
  timingMode: MenuTimingMode
  /** Bei `with-addons`: aktive Add-ons der Vorspeise (fehlt = alle). */
  starterAddonIds?: ID[]
  /** Bei `with-addons`: aktive Add-ons der Hauptspeise (fehlt = alle). */
  mainAddonIds?: ID[]
  /** Zusätzlicher Versatz der Vorspeise in Minuten (z. B. gegen Ofen-Konflikte), auch negativ. */
  starterOffsetMinutes?: number
  /** Vorspeise wird vorab zubereitet und erscheint nicht in der gemeinsamen Timeline. */
  starterPrepAhead?: boolean
  notes?: string
  createdAt: string
}
