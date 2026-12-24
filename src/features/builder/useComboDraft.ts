import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_PICKS } from '../../seed/modules'
import type { ComboState } from '../../lib/comboShare'
import type { DietFilter } from '../../types'

/** Aktuelle Baukasten-Auswahl; überlebt Neuladen (lokal, nicht synchronisiert). */
export interface ComboDraft extends ComboState {
  /** Gesetzt, wenn die Auswahl aus dem Rezeptbuch geöffnet wurde. */
  savedId?: string
  savedName?: string
  /** Standard-Portionen aus den Einstellungen, auf die `servings` zuletzt gesetzt wurde. */
  baseServings?: number
  /** Schnellfilter vegetarisch/vegan für Karussells, Zufallsteller und Radar (nur lokal). */
  diet?: DietFilter
  /** Persönlicher Ernährungs-Vorfilter, auf den `diet` zuletzt gesetzt wurde. */
  baseDiet?: DietFilter
  /** Schnellfilter „aus Vorrat“: Karussells und Zufallsteller nur mit Vorhandenem (nur lokal). */
  fromStock?: boolean
}

const KEY = 'baukueche.draft'

export const defaultDraft = (): ComboDraft => ({ picks: { ...DEFAULT_PICKS }, servings: 2, spice: 1, focus: 'balanced' })

function load(): ComboDraft {
  try {
    const raw = localStorage.getItem(KEY)
    // Schärfe ist nicht mehr einstellbar: alte Werte auf den Standard zurücksetzen.
    if (raw) return { ...defaultDraft(), ...(JSON.parse(raw) as Partial<ComboDraft>), spice: 1 }
  } catch {
    // kaputter Eintrag → Standard
  }
  return defaultDraft()
}

export function useComboDraft() {
  const [draft, setDraftState] = useState<ComboDraft>(load)
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(draft))
  }, [draft])
  const setDraft = useCallback((update: Partial<ComboDraft> | ((d: ComboDraft) => ComboDraft)) => {
    setDraftState((d) => (typeof update === 'function' ? update(d) : { ...d, ...update }))
  }, [])
  return [draft, setDraft] as const
}
