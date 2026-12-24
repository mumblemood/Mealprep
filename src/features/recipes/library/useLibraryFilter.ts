import { useCallback, useEffect, useState } from 'react'
import type { DietFilter, RecipeKind } from '../../../types'
import type { SortMode } from '../../../lib/recipeKind'

const KEY = 'mealmatrix.recipeLibraryFilter'

interface Stored {
  query: string
  active: string[]
  kind: RecipeKind
  sort: SortMode
  /** Aktuelle Mischung für die zufällige Reihenfolge. */
  seed: number
  /** Abgewählter Ernährungs-Vorfilter; ändert die Person ihn in den Optionen, greift er wieder. */
  dietOff?: DietFilter
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function load(): Stored {
  const fallback: Stored = { query: '', active: [], kind: 'dish', sort: 'random', seed: newSeed() }
  try {
    const raw = sessionStorage.getItem(KEY)
    const v = raw ? (JSON.parse(raw) as Partial<Stored>) : {}
    return {
      query: typeof v.query === 'string' ? v.query : '',
      active: Array.isArray(v.active) ? v.active.filter((k): k is string => typeof k === 'string') : [],
      kind: v.kind === 'component' || v.kind === 'base' || v.kind === 'platter' ? v.kind : 'dish',
      sort: v.sort === 'az' || v.sort === 'time' || v.sort === 'stock' ? v.sort : 'random',
      seed: typeof v.seed === 'number' ? v.seed : fallback.seed,
      ...(v.dietOff === 'vegetarian' || v.dietOff === 'vegan' ? { dietOff: v.dietOff } : {}),
    }
  } catch {
    return fallback
  }
}

/**
 * Suchtext, Filter, Typ und Sortierung der Rezeptbibliothek. Bleiben für die
 * Sitzung erhalten, damit „Rezept öffnen → zurück“ nichts verliert; jede neue
 * Sitzung startet mit einer neuen zufälligen Reihenfolge.
 */
export function useLibraryFilter() {
  const [state, setState] = useState<Stored>(load)

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // Privater Modus o. Ä. – Auswahl gilt dann nur bis zum Verlassen.
    }
  }, [state])

  const setQuery = useCallback((query: string) => setState((s) => ({ ...s, query })), [])
  // „Aus Vorrat“ einschalten sortiert gleich nach Vorrat-Anteil
  const toggle = useCallback(
    (key: string) =>
      setState((s) => {
        const on = !s.active.includes(key)
        const active = on ? [...s.active, key] : s.active.filter((k) => k !== key)
        return { ...s, active, ...(key === 'vorrat' && on ? { sort: 'stock' as const } : {}) }
      }),
    [],
  )
  /** Facette aus der Suche übernehmen: aktivieren und Suchtext leeren. */
  const pick = useCallback(
    (key: string) =>
      setState((s) => ({ ...s, query: '', active: s.active.includes(key) ? s.active : [...s.active, key], ...(key === 'vorrat' ? { sort: 'stock' as const } : {}) })),
    [],
  )
  const clear = useCallback(() => setState((s) => ({ ...s, query: '', active: [] })), [])
  const setKind = useCallback((kind: RecipeKind) => setState((s) => ({ ...s, kind })), [])
  const setSort = useCallback((sort: SortMode) => setState((s) => ({ ...s, sort, seed: sort === 'random' ? newSeed() : s.seed })), [])
  const reshuffle = useCallback(() => setState((s) => ({ ...s, sort: 'random', seed: newSeed() })), [])
  const toggleDiet = useCallback((diet: DietFilter) => setState((s) => ({ ...s, dietOff: s.dietOff === diet ? undefined : diet })), [])

  return { ...state, toggleDiet, setQuery, toggle, pick, clear, setKind, setSort, reshuffle }
}
