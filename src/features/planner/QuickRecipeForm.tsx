import { useState, type FormEvent } from 'react'
import { BASE_DIET_LABELS, BASE_DIETS, type BaseDiet, type Recipe } from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextInput } from '../../components/ui/Field'
import { saveRecipe } from '../../db/repositories'
import { validateRecipe } from '../../lib/recipeValidation'
import { emptyRecipe } from '../recipes/RecipeEditor'
import { IngredientRows } from '../recipes/IngredientRows'
import { useDefaultServingsOr } from '../settings/useDefaultServings'

interface Props {
  initialName: string
  onCreated: (recipe: Recipe) => void
  onCancel: () => void
}

/** Schnell-Anlage direkt im Planer: Name, Basis, Portionen und optional Zutaten. Schritte folgen später im Rezept-Editor. */
export function QuickRecipeForm({ initialName, onCreated, onCancel }: Props) {
  const defaultServings = useDefaultServingsOr()
  const [recipe, setRecipe] = useState<Recipe>(() => ({ ...emptyRecipe(defaultServings), name: initialName.trim() }))
  const [showErrors, setShowErrors] = useState(false)
  const update = (patch: Partial<Recipe>) => setRecipe((r) => ({ ...r, ...patch }))

  // Leere Zutatenzeilen ignorieren statt zu blockieren
  const cleaned = { ...recipe, name: recipe.name.trim(), ingredients: recipe.ingredients.filter((i) => i.name.trim()) }
  const errors = validateRecipe(cleaned)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setShowErrors(true)
    if (errors.length) return
    const saved = { ...cleaned, updatedAt: new Date().toISOString() }
    await saveRecipe(saved)
    onCreated(saved)
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 rounded-2xl border border-green-700/30 bg-green-50/50 p-3" aria-label="Neues Rezept anlegen">
      <p className="font-semibold">Neues Rezept</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" className="col-span-2">
          <TextInput value={recipe.name} onChange={(e) => update({ name: e.target.value })} placeholder="z. B. Linsen-Dal" autoFocus />
        </Field>
        <Field label="Basis">
          <Select value={recipe.baseDiet} onChange={(e) => update({ baseDiet: e.target.value as BaseDiet })}>
            {BASE_DIETS.map((d) => (
              <option key={d} value={d}>{BASE_DIET_LABELS[d]}</option>
            ))}
          </Select>
        </Field>
        <Field label="Portionen">
          <NumberInput min={1} value={recipe.servings} onValueChange={(n) => update({ servings: n })} />
        </Field>
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-stone-600">Zutaten (optional, für die Einkaufsliste)</p>
        <IngredientRows value={recipe.ingredients} onChange={(ingredients) => update({ ingredients })} />
      </div>
      <p className="text-xs text-stone-500">Arbeitsschritte, Add-ons und Baukasten-Basen kannst du später unter „Rezepte“ ergänzen.</p>
      {showErrors && errors.length > 0 && (
        <ul role="alert" className="list-inside list-disc rounded-xl bg-red-50 p-2 text-sm text-red-800">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Abbrechen
        </Button>
        <Button type="submit">Anlegen & auswählen</Button>
      </div>
    </form>
  )
}
