import { Minus, Plus } from 'lucide-react'
import { IconButton } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { Field, TextArea, TextInput } from '../../components/ui/Field'
import { Switch } from '../../components/ui/Switch'
import type { MenuDraft } from '../../db/menus'
import {
  COURSE_LABELS,
  MENU_DIET_LABELS,
  MENU_TIMING_HINTS,
  MENU_TIMING_LABELS,
  type Course,
  type MenuDietMode,
  type MenuTimingMode,
  type Recipe,
} from '../../types'

interface Props {
  value: MenuDraft
  onChange: (patch: Partial<MenuDraft>) => void
  starter: Recipe
  main: Recipe
}

const DIETS: MenuDietMode[] = ['vegan', 'vegetarian', 'with-addons']
const TIMINGS: MenuTimingMode[] = ['staged', 'parallel', 'sequential']

/** Einstellungen eines Menüs: Name, Portionen, Ernährung, Ablauf, Notizen. */
export function MenuForm({ value, onChange, starter, main }: Props) {
  const addonField = (course: Course) => (course === 'starter' ? 'starterAddonIds' : 'mainAddonIds')
  const toggleAddon = (course: Course, recipe: Recipe, addonId: string) => {
    const current = value[addonField(course)] ?? recipe.optionalAddons.map((a) => a.id)
    const next = current.includes(addonId) ? current.filter((id) => id !== addonId) : [...current, addonId]
    onChange({ [addonField(course)]: next })
  }
  const withAddons = (['starter', 'main'] as const).map((c) => [c, c === 'starter' ? starter : main] as const).filter(([, r]) => r.optionalAddons.length > 0)

  return (
    <div className="space-y-4">
      <Field label="Name des Menüs">
        <TextInput value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>

      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-stone-600">Portionen (beide Gänge)</span>
        <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label="Portionen">
          <IconButton label="Portionen verringern" onClick={() => onChange({ targetServings: Math.max(1, value.targetServings - 1) })} disabled={value.targetServings <= 1} className="bg-white">
            <Minus className="size-4" />
          </IconButton>
          <span className="min-w-8 text-center font-semibold tabular-nums">{value.targetServings}</span>
          <IconButton label="Portionen erhöhen" onClick={() => onChange({ targetServings: Math.min(30, value.targetServings + 1) })} className="bg-white">
            <Plus className="size-4" />
          </IconButton>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-stone-600">Ernährung</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ernährung">
          {DIETS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={value.dietMode === d} onClick={() => onChange({ dietMode: d })} className={chipClass(value.dietMode === d)}>
              {MENU_DIET_LABELS[d]}
            </button>
          ))}
        </div>
        {value.dietMode === 'with-addons' && withAddons.length > 0 && (
          <div className="mt-2 space-y-1 rounded-xl bg-amber-50 p-2 text-sm">
            {withAddons.map(([course, recipe]) =>
              recipe.optionalAddons.map((a) => {
                const picked = value[addonField(course)]
                return (
                  <label key={`${course}-${a.id}`} className="flex min-h-11 items-center gap-2">
                    <input type="checkbox" className="size-5 accent-green-700" checked={!picked || picked.includes(a.id)} onChange={() => toggleAddon(course, recipe, a.id)} />
                    {a.name} <span className="text-xs text-stone-500">({COURSE_LABELS[course]})</span>
                  </label>
                )
              }),
            )}
          </div>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-stone-600">Ablauf beim Kochen</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Ablauf">
          {TIMINGS.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={value.timingMode === t} onClick={() => onChange({ timingMode: t, starterOffsetMinutes: 0 })} className={`${chipClass(value.timingMode === t)} justify-center`}>
              {MENU_TIMING_LABELS[t]}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">{MENU_TIMING_HINTS[value.timingMode]}</p>
        <Switch
          checked={Boolean(value.starterPrepAhead)}
          onChange={(v) => onChange({ starterPrepAhead: v })}
          label="Vorspeise vorab zubereiten"
          hint="Kommt nicht in die gemeinsame Koch-Timeline (z. B. kalte Vorspeisen)."
        />
        {Boolean(value.starterOffsetMinutes) && (
          <p className="text-xs text-stone-600">
            Vorspeise um {Math.abs(value.starterOffsetMinutes ?? 0)} Min. {(value.starterOffsetMinutes ?? 0) < 0 ? 'vorgezogen' : 'verschoben'} ·{' '}
            <button type="button" className="min-h-11 underline underline-offset-2" onClick={() => onChange({ starterOffsetMinutes: 0 })}>
              zurücksetzen
            </button>
          </p>
        )}
      </div>

      <Field label="Notizen (z. B. Getränk, Reihenfolge)">
        <TextArea value={value.notes ?? ''} onChange={(e) => onChange({ notes: e.target.value })} />
      </Field>
    </div>
  )
}
