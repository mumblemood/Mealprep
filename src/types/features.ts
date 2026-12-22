/**
 * Funktionsschalter: einzelne Bereiche der App ein- und ausblenden.
 * Gelten nur für dieses Gerät (lokale `meta`-Tabelle, nicht synchronisiert).
 * Ausschalten blendet nur aus – Daten bleiben erhalten und werden weiter abgeglichen.
 */
export const FEATURE_KEYS = [
  'builder',
  'fridgeRadar',
  'comboBook',
  'effects',
  'componentRecipes',
  'platters',
  'cookTimeline',
  'vault',
  'useSoonHints',
  'locations',
  'batchDetails',
  'bulkIntake',
  'household',
  'syncSetup',
] as const

export type FeatureKey = (typeof FEATURE_KEYS)[number]
export type FeatureFlags = Record<FeatureKey, boolean>

export type FeatureGroup = 'builder' | 'recipes' | 'cooking' | 'vault' | 'household'

export interface FeatureDef {
  key: FeatureKey
  group: FeatureGroup
  label: string
  hint: string
  /** Hauptschalter, ohne den dieser Schalter nichts bewirkt. */
  parent?: FeatureKey
}

export const FEATURE_GROUP_LABELS: Record<FeatureGroup, string> = {
  builder: 'Bauküche',
  recipes: 'Rezepte',
  cooking: 'Kochen',
  vault: 'Vorrat',
  household: 'Haushalt',
}

export const FEATURES: readonly FeatureDef[] = [
  { key: 'builder', group: 'builder', label: 'Bauküche', hint: 'Teller aus Bausteinen zusammenstellen. Aus: Start im Planer' },
  { key: 'fridgeRadar', group: 'builder', parent: 'builder', label: 'Kühlschrank-Radar', hint: 'Im Vorrat unter „Kühlschrank“: Teller aus dem, was da ist' },
  { key: 'comboBook', group: 'builder', parent: 'builder', label: 'Rezeptbuch', hint: 'Reiter „Rezeptbuch“ und Kombis speichern' },
  { key: 'effects', group: 'builder', parent: 'builder', label: 'Verspielte Effekte', hint: 'Konfetti und Match-Anzeige' },
  { key: 'componentRecipes', group: 'recipes', label: 'Bausteine und Kochbasen', hint: 'Eigene Listen für Bausteine und Kochbasen. Aus: alles in einer Liste' },
  { key: 'platters', group: 'recipes', label: 'Tafeln', hint: 'Raclette, Fondue, Tapas als eigener Rezepttyp' },
  { key: 'cookTimeline', group: 'cooking', label: 'Koch-Modus mit Zeitstrahl', hint: 'Parallele Spuren und Zeitleiste. Aus: Schritte nacheinander' },
  { key: 'vault', group: 'vault', label: 'Vorrat', hint: 'Vorrat-Tab und Abgleich mit der Einkaufsliste' },
  { key: 'useSoonHints', group: 'vault', parent: 'vault', label: 'Bald-verbrauchen-Hinweise', hint: 'Hinweis oben im Vorrat' },
  { key: 'locations', group: 'vault', parent: 'vault', label: 'Lagerorte', hint: 'Kühlschrank, Gefrierfach & Co. Aus: alles liegt „im Vorrat“' },
  { key: 'batchDetails', group: 'vault', parent: 'vault', label: 'Chargen-Details', hint: 'Fach und Herkunft je Charge' },
  { key: 'bulkIntake', group: 'vault', parent: 'vault', label: 'Mehrere einlagern', hint: 'Viele Lebensmittel auf einmal erfassen' },
  { key: 'household', group: 'household', label: 'Haushalt & Personen', hint: 'Namensfrage und wer im Haushalt angemeldet ist' },
  { key: 'syncSetup', group: 'household', label: 'Geräte verbinden', hint: 'Sync einrichten und Zugang teilen' },
]
