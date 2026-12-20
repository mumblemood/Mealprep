import { useCallback, useEffect, useState } from 'react'

const KEY = 'mealmatrix.recipeLibraryFilter'

interface Stored {
  query: string
  active: string[]
}

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(KEY)
    const v = raw ? (JSON.parse(raw) as Partial<Stored>) : {}
    return {
      query: typeof v.query === 'string' ? v.query : '',
      active: Array.isArray(v.active) ? v.active.filter((k): k is string => typeof k === 'string') : [],
    }
  } catch {
    return { query: '', active: [] }
  }
}

/**
 * Suchtext und aktive Filter der Rezeptbibliothek. Bleiben für die Sitzung
 * erhalten, damit „Rezept öffnen → zurück“ die Auswahl nicht verliert.
 */
export function useLibraryFilter() {
  const [state, setState] = useState<Stored>(load)

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // Privater Modus o. Ä. – Filter gelten dann nur bis zum Verlassen.
    }
  }, [state])

  const setQuery = useCallback((query: string) => setState((s) => ({ ...s, query })), [])
  const toggle = useCallback(
    (key: string) => setState((s) => ({ ...s, active: s.active.includes(key) ? s.active.filter((k) => k !== key) : [...s.active, key] })),
    [],
  )
  /** Facette aus der Suche übernehmen: aktivieren und Suchtext leeren. */
  const pick = useCallback((key: string) => setState((s) => ({ query: '', active: s.active.includes(key) ? s.active : [...s.active, key] })), [])
  const clear = useCallback(() => setState({ query: '', active: [] }), [])

  return { ...state, setQuery, toggle, pick, clear }
}
