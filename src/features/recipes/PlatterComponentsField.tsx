import { Trash2 } from 'lucide-react'
import type { PlatterComponent, Recipe } from '../../types'
import { IconButton } from '../../components/ui/Button'
import { Field, NumberInput, Select } from '../../components/ui/Field'
import { recipeKind } from '../../lib/recipeKind'
import { removeAt, updateAt } from './listUtils'

/**
 * Bausteine einer Tafel: verknüpfte Rezepte mit Portionen pro Person.
 * Zur Auswahl stehen Bausteine zuerst, dann Gerichte – keine Tafeln (keine Verschachtelung).
 */
export function PlatterComponentsField({
  selfId,
  value,
  recipes,
  onChange,
}: {
  selfId: string
  value: PlatterComponent[]
  recipes: Recipe[]
  onChange: (next: PlatterComponent[]) => void
}) {
  const byId = new Map(recipes.map((r) => [r.id, r]))
  const candidates = recipes.filter((r) => r.id !== selfId && recipeKind(r) !== 'platter' && recipeKind(r) !== 'base' && !value.some((c) => c.recipeId === r.id))
  const components = candidates.filter((r) => recipeKind(r) === 'component')
  const dishes = candidates.filter((r) => recipeKind(r) === 'dish')

  return (
    <div className="space-y-2">
      {value.map((c, i) => {
        const r = byId.get(c.recipeId)
        return (
          <div key={c.recipeId} className="flex items-end gap-2 rounded-xl bg-citrus-50 p-2 ring-1 ring-inset ring-citrus">
            <p className="flex-1 pb-2.5 font-medium">
              🧱 {r?.name ?? 'Unbekanntes Rezept'}
              {r && <span className="block text-xs font-normal text-olive-700">Rezept ergibt {r.servings} Portionen</span>}
            </p>
            <Field label="Portionen / Person" className="w-36">
              <NumberInput min={0} step="any" value={c.portionsPerServing} onValueChange={(n) => onChange(updateAt(value, i, { portionsPerServing: n }))} />
            </Field>
            <IconButton label="Baustein entfernen" className="text-red-700" onClick={() => onChange(removeAt(value, i))}>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        )
      })}
      <Select aria-label="Baustein hinzufügen" value="" onChange={(e) => e.target.value && onChange([...value, { recipeId: e.target.value, portionsPerServing: 1 }])}>
        <option value="">+ Baustein hinzufügen …</option>
        {components.length > 0 && (
          <optgroup label="Bausteine">
            {components.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </optgroup>
        )}
        {dishes.length > 0 && (
          <optgroup label="Gerichte">
            {dishes.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </optgroup>
        )}
      </Select>
    </div>
  )
}
