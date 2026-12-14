import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { LANE_LABELS, LANES, type Lane, type PrepItem, type RecipeAddon, type RecipeStep } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { newId } from '../../lib/ids'
import { move, removeAt, updateAt } from './listUtils'

interface Props {
  value: RecipeStep[]
  onChange: (next: RecipeStep[]) => void
  prepBases: PrepItem[]
  addons: RecipeAddon[]
}

function withOptional(step: RecipeStep, key: 'skippableWithPrepBaseId' | 'addonId', v: string): RecipeStep {
  const { [key]: _old, ...rest } = step
  return v ? { ...rest, [key]: v } : rest
}

export function StepRows({ value, onChange, prepBases, addons }: Props) {
  const replace = (i: number, step: RecipeStep) => onChange(value.map((s, j) => (j === i ? step : s)))

  const addStep = () => {
    const end = value.reduce((m, s) => Math.max(m, s.startMinute + s.durationMinutes), 0)
    onChange([...value, { id: newId(), lane: 'prep', startMinute: end, durationMinutes: 5, title: '', description: '', dependsOn: [] }])
  }

  const removeStep = (i: number) => {
    const removed = value[i]?.id
    onChange(removeAt(value, i).map((s) => ({ ...s, dependsOn: s.dependsOn.filter((d) => d !== removed) })))
  }

  return (
    <div className="space-y-3">
      {value.map((step, i) => (
        <fieldset key={step.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-3">
          <legend className="sr-only">Schritt {i + 1}</legend>
          <div className="flex items-center gap-1">
            <span className="w-6 text-sm font-semibold text-stone-500">{i + 1}.</span>
            <TextInput
              aria-label="Titel"
              placeholder="Titel des Schritts"
              value={step.title}
              onChange={(e) => onChange(updateAt(value, i, { title: e.target.value }))}
              className="flex-1"
            />
            <IconButton label="Nach oben" onClick={() => onChange(move(value, i, -1))} disabled={i === 0}>
              <ArrowUp className="size-4" />
            </IconButton>
            <IconButton label="Nach unten" onClick={() => onChange(move(value, i, 1))} disabled={i === value.length - 1}>
              <ArrowDown className="size-4" />
            </IconButton>
            <IconButton label="Schritt entfernen" onClick={() => removeStep(i)} className="text-red-700">
              <Trash2 className="size-4" />
            </IconButton>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Field label="Spur" className="col-span-2">
              <Select value={step.lane} onChange={(e) => onChange(updateAt(value, i, { lane: e.target.value as Lane }))}>
                {LANES.map((l) => (
                  <option key={l} value={l}>{LANE_LABELS[l]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Start (Min.)">
              <NumberInput min={0} value={step.startMinute} onValueChange={(n) => onChange(updateAt(value, i, { startMinute: n }))} />
            </Field>
            <Field label="Dauer (Min.)">
              <NumberInput min={1} value={step.durationMinutes} onValueChange={(n) => onChange(updateAt(value, i, { durationMinutes: n }))} />
            </Field>
            <Field label="Beschreibung" className="col-span-2 sm:col-span-4">
              <TextArea rows={2} value={step.description} onChange={(e) => onChange(updateAt(value, i, { description: e.target.value }))} />
            </Field>
            {prepBases.length > 0 && (
              <Field label="Entfällt mit Basis" className="col-span-2">
                <Select
                  value={step.skippableWithPrepBaseId ?? ''}
                  onChange={(e) => replace(i, withOptional(step, 'skippableWithPrepBaseId', e.target.value))}
                >
                  <option value="">– immer nötig –</option>
                  {prepBases.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </Field>
            )}
            {addons.length > 0 && (
              <Field label="Gehört zu Add-on" className="col-span-2">
                <Select
                  value={step.isAddonStep ? (step.addonId ?? '') : ''}
                  onChange={(e) => {
                    const { isAddonStep: _a, ...rest } = withOptional(step, 'addonId', e.target.value)
                    replace(i, e.target.value ? { ...rest, isAddonStep: true } : rest)
                  }}
                >
                  <option value="">– Basis-Schritt –</option>
                  {addons.map((a) => (
                    <option key={a.id} value={a.id}>{a.name || 'Add-on ohne Namen'}</option>
                  ))}
                </Select>
              </Field>
            )}
          </div>

          {value.length > 1 && (
            <div className="mt-2">
              <p className="mb-1 text-sm font-medium text-stone-600">Startet nach</p>
              <div className="flex flex-wrap gap-1.5">
                {value
                  .filter((other) => other.id !== step.id)
                  .map((other) => {
                    const active = step.dependsOn.includes(other.id)
                    return (
                      <button
                        key={other.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onChange(
                            updateAt(value, i, {
                              dependsOn: active ? step.dependsOn.filter((d) => d !== other.id) : [...step.dependsOn, other.id],
                            }),
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs ${active ? 'bg-green-800 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-300'}`}
                      >
                        {other.title || 'Ohne Titel'}
                      </button>
                    )
                  })}
              </div>
            </div>
          )}
        </fieldset>
      ))}
      <Button variant="ghost" onClick={addStep}>
        <Plus className="size-4" /> Schritt
      </Button>
    </div>
  )
}
