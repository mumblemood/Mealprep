import { FEATURE_KEYS, FEATURES, type FeatureFlags, type FeatureKey, type RecipeKind } from '../types'

/** Anfangs ist alles an – es verschwindet nichts, bis jemand etwas ausschaltet. */
export const DEFAULT_FEATURES: FeatureFlags = Object.fromEntries(FEATURE_KEYS.map((k) => [k, true])) as FeatureFlags

const PARENT = new Map(FEATURES.flatMap((f) => (f.parent ? [[f.key, f.parent] as const] : [])))

/** Gespeicherte Schalter einlesen: Unbekanntes ignorieren, Fehlendes auf „an“. */
export function normalizeFeatures(raw: unknown): FeatureFlags {
  const out = { ...DEFAULT_FEATURES }
  if (raw && typeof raw === 'object') {
    for (const k of FEATURE_KEYS) {
      const v = (raw as Record<string, unknown>)[k]
      if (typeof v === 'boolean') out[k] = v
    }
  }
  return out
}

/** Wirksame Schalter: ein Unterschalter ist aus, solange sein Hauptschalter aus ist. */
export function effectiveFeatures(flags: FeatureFlags): FeatureFlags {
  const out = { ...flags }
  for (const [child, parent] of PARENT) if (!flags[parent]) out[child] = false
  return out
}

export function featureParent(key: FeatureKey): FeatureKey | undefined {
  return PARENT.get(key)
}

/** Rezepttypen, die als eigener Umschalter in der Rezeptliste erscheinen. */
export function visibleRecipeKinds(f: Pick<FeatureFlags, 'componentRecipes' | 'platters'>): RecipeKind[] {
  return ['dish', ...(f.componentRecipes ? (['component', 'base'] as const) : []), ...(f.platters ? (['platter'] as const) : [])]
}

/**
 * Rezepttypen, die unter einem Umschalter gelistet werden. Ausgeblendete Typen
 * landen bei den Gerichten, damit vorhandene Rezepte nicht verschwinden.
 */
export function listedKinds(kind: RecipeKind, f: Pick<FeatureFlags, 'componentRecipes' | 'platters'>): RecipeKind[] {
  const visible = visibleRecipeKinds(f)
  if (!visible.includes(kind)) kind = 'dish'
  if (kind !== 'dish') return [kind]
  return ['dish', ...(['component', 'base', 'platter'] as const).filter((k) => !visible.includes(k))]
}

/** Startseite: die Bauküche, wenn sie an ist, sonst der Planer. */
export function startRoute(f: Pick<FeatureFlags, 'builder'>): 'build' | 'planner' {
  return f.builder ? 'build' : 'planner'
}

/**
 * Ob eine Route mit den Schaltern erreichbar ist. Der Koch-Modus einer Kombi
 * (`#/build/cook/…`) bleibt immer offen, damit eingeplante Teller kochbar bleiben.
 */
export function routeAllowed(route: string, params: readonly string[], f: Pick<FeatureFlags, 'builder' | 'vault' | 'fridgeRadar' | 'comboBook'>): boolean {
  const [view] = params
  if (route === 'vault') return f.vault
  if (route !== 'build') return true
  if (view === 'cook') return true
  // Alter Link auf den Kühlschrank → leitet in den Vorrat weiter
  if (view === 'radar') return f.vault
  if (!f.builder) return false
  if (view === 'book') return f.comboBook
  return true
}
