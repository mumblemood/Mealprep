import { SlidersHorizontal } from 'lucide-react'
import { Switch } from '../../components/ui/Switch'
import { setFeature } from '../../db'
import { DEFAULT_FEATURES, featureParent } from '../../lib/features'
import { FEATURE_GROUP_LABELS, FEATURES, type FeatureGroup } from '../../types'
import { useStoredFeatures } from './useFeatures'

const GROUPS = Object.keys(FEATURE_GROUP_LABELS) as FeatureGroup[]

/** Funktionen einzeln ein- und ausblenden – nur für dieses Gerät. */
export function FeaturesCard() {
  const flags = useStoredFeatures() ?? DEFAULT_FEATURES
  return (
    <section aria-label="Funktionen" className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <p className="flex gap-2 text-sm text-stone-500">
        <SlidersHorizontal className="mt-0.5 size-4 shrink-0" aria-hidden />
        Blende aus, was du nicht brauchst. Ausschalten versteckt nur – deine Daten bleiben erhalten und werden weiter abgeglichen.
      </p>
      {GROUPS.map((group) => (
        <fieldset key={group} className="space-y-1 border-t border-stone-100 pt-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-olive-500">{FEATURE_GROUP_LABELS[group]}</legend>
          {FEATURES.filter((f) => f.group === group).map((f) => {
            const parent = featureParent(f.key)
            const parentOff = parent !== undefined && !flags[parent]
            return (
              <div key={f.key} className={parent ? 'pl-6' : undefined}>
                <Switch
                  checked={flags[f.key] && !parentOff}
                  disabled={parentOff}
                  onChange={(on) => void setFeature(f.key, on)}
                  label={f.label}
                  hint={parentOff ? `Nur mit „${FEATURES.find((p) => p.key === parent)?.label}“` : f.hint}
                />
              </div>
            )
          })}
        </fieldset>
      ))}
    </section>
  )
}
