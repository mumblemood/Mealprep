import { useLiveQuery } from 'dexie-react-hooks'
import { getFeatures } from '../../db'
import { DEFAULT_FEATURES, effectiveFeatures } from '../../lib/features'
import type { FeatureFlags } from '../../types'

/** Gespeicherte Schalter (reaktiv), wie sie in den Optionen stehen. */
export function useStoredFeatures(): FeatureFlags | undefined {
  return useLiveQuery(() => getFeatures().catch(() => DEFAULT_FEATURES), [])
}

/** Wirksame Schalter (Unterschalter folgen ihrem Hauptschalter). Bis geladen: alles an. */
export function useFeatures(): FeatureFlags {
  return effectiveFeatures(useStoredFeatures() ?? DEFAULT_FEATURES)
}
