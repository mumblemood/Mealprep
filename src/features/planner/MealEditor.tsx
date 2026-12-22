import { useMemo, useState } from 'react'
import { Blocks, Minus, Pencil, Plus, Snowflake } from 'lucide-react'
import { MEAL_SLOT_LABELS, type Ingredient, type PlannedMeal, type PrepItem, type Recipe } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Switch } from '../../components/ui/Switch'
import { deletePlannedMeal, savePlannedMeal } from '../../db/repositories'
import { allocatePrep } from '../../lib/planning'
import { pickedBlocks } from '../../lib/combo'
import { encodeCombo } from '../../lib/comboShare'
import { navigate } from '../../lib/useHashRoute'
import { useBlockCatalog } from '../builder/useBlockCatalog'
import { PlatePreview } from '../builder/PlatePreview'
import { lastPlannedDates } from '../../lib/recipeSearch'
import { minutesSavedWithPrepBases } from '../../lib/schedule'
import { formatLongDay } from '../../lib/week'
import { DietBadge } from '../recipes/DietBadge'
import { formatAmount } from '../recipes/listUtils'
import { QuickRecipeForm } from './QuickRecipeForm'
import { IngredientRows } from '../recipes/IngredientRows'
import { Field, TextInput } from '../../components/ui/Field'
import { RecipePicker } from './RecipePicker'
import { useCourseShares } from '../settings/useCourseShares'
import { useFeatures } from '../settings/useFeatures'

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label={label}>
      <IconButton label={`${label} verringern`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="size-9 bg-white">
        <Minus className="size-4" />
      </IconButton>
      <span className="min-w-8 text-center font-semibold tabular-nums">{value}</span>
      <IconButton label={`${label} erhöhen`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="size-9 bg-white">
        <Plus className="size-4" />
      </IconButton>
    </div>
  )
}

interface Props {
  draft: Omit<PlannedMeal, 'updatedAt'>
  isNew: boolean
  recipes: Recipe[]
  prepItems: Map<string, PrepItem>
  allMeals: PlannedMeal[]
  today: string
  onDone: () => void
}

export function MealEditor(props: Props) {
  if (props.draft.custom) return <CustomMealEditor draft={props.draft} isNew={props.isNew} onDone={props.onDone} />
  return props.draft.combo ? <ComboMealEditor draft={props.draft} onDone={props.onDone} /> : <RecipeMealEditor {...props} />
}

/** Freies Gericht ohne Rezept: Name, Portionen und Zutaten – jederzeit bearbeitbar. */
function CustomMealEditor({ draft, isNew, onDone, onCancel }: Pick<Props, 'draft' | 'isNew' | 'onDone'> & { onCancel?: () => void }) {
  const [name, setName] = useState(draft.custom?.name ?? '')
  const [servings, setServings] = useState(draft.servings)
  const [ingredients, setIngredients] = useState<Ingredient[]>(draft.custom?.ingredients ?? [])
  const [toShopping, setToShopping] = useState(Boolean(draft.onShoppingList))
  const save = async () => {
    if (!name.trim()) return
    await savePlannedMeal({
      ...draft,
      recipeId: '',
      servings,
      custom: { name: name.trim(), ingredients: ingredients.filter((i) => i.name.trim()).map((i) => ({ ...i, name: i.name.trim() })) },
      onShoppingList: toShopping,
    })
    onDone()
  }
  return (
    <form
      className="space-y-4"
      aria-label="Gericht ohne Rezept"
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void save()
      }}
    >
      <p className="text-sm text-stone-500">
        {formatLongDay(draft.date)} · {MEAL_SLOT_LABELS[draft.slot]} · ohne Rezept
      </p>
      <Field label="Gericht">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Reste-Pfanne, Pizza bei Oma" autoFocus={isNew} />
      </Field>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-stone-600">Portionen</span>
        <Stepper label="Portionen" value={servings} min={1} max={20} onChange={setServings} />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-stone-600">Zutaten (optional, Mengen für die ganze Mahlzeit)</p>
        <IngredientRows value={ingredients} onChange={setIngredients} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-green-700" checked={toShopping} onChange={(e) => setToShopping(e.target.checked)} />
        Zutaten auf die Einkaufsliste
      </label>
      <div className="flex justify-between gap-2 pt-2">
        {isNew ? (
          onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Zurück
            </Button>
          ) : (
            <span />
          )
        ) : (
          <Button variant="danger" onClick={() => void deletePlannedMeal(draft.id).then(onDone)}>
            Entfernen
          </Button>
        )}
        <Button type="submit" disabled={!name.trim()}>
          {isNew ? 'Einplanen' : 'Speichern'}
        </Button>
      </div>
    </form>
  )
}

/** Eingeplanter Baukasten-Teller: Portionen ändern, im Baukasten öffnen oder entfernen. */
function ComboMealEditor({ draft, onDone }: Pick<Props, 'draft' | 'onDone'>) {
  const { builder } = useFeatures()
  const [servings, setServings] = useState(draft.servings)
  const combo = draft.combo!
  const catalog = useBlockCatalog()
  const blocks = pickedBlocks(combo.picks, catalog)
  const format = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500">
        {formatLongDay(draft.date)} · {MEAL_SLOT_LABELS[draft.slot]}
      </p>
      <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
        <PlatePreview blocks={blocks} format={format} className="size-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-stone-500">Baukasten-Teller</p>
          <p className="font-semibold leading-snug">{combo.name}</p>
          <p className="truncate text-xs text-stone-500">{blocks.map((b) => b.name).join(' · ')}</p>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-stone-600">Portionen</span>
        <Stepper label="Portionen" value={servings} min={1} max={20} onChange={setServings} />
      </div>
      {builder && (
        <Button variant="secondary" className="w-full" onClick={() => navigate('build', 'c', encodeCombo({ ...combo, servings }))}>
          <Blocks className="size-4" /> Im Baukasten öffnen
        </Button>
      )}
      <div className="flex justify-between gap-2 pt-2">
        <Button variant="danger" onClick={() => void deletePlannedMeal(draft.id).then(onDone)}>
          Entfernen
        </Button>
        <Button onClick={() => void savePlannedMeal({ ...draft, servings }).then(onDone)}>Speichern</Button>
      </div>
    </div>
  )
}

function RecipeMealEditor({ draft, isNew, recipes, prepItems, allMeals, today, onDone }: Props) {
  const [meal, setMeal] = useState(draft)
  // Frisch angelegtes Rezept, bis die Live-Query es nachliefert
  const [created, setCreated] = useState<Recipe | null>(null)
  const knownRecipes = useMemo(
    () => (created && !recipes.some((r) => r.id === created.id) ? [...recipes, created] : recipes),
    [recipes, created],
  )
  const recipe = knownRecipes.find((r) => r.id === meal.recipeId)
  const [mode, setMode] = useState<'pick' | 'create' | 'free' | 'details'>(recipe ? 'details' : 'pick')
  const [newName, setNewName] = useState('')
  const recipeMap = useMemo(() => new Map(knownRecipes.map((r) => [r.id, r])), [knownRecipes])
  const lastPlanned = useMemo(() => lastPlannedDates(allMeals.filter((m) => m.id !== meal.id)), [allMeals, meal.id])

  const courseShares = useCourseShares()
  // Bestand prüfen, als ob diese Mahlzeit die Basis verwenden würde
  const allocation = useMemo(() => {
    if (!recipe || recipe.usablePrepBases.length === 0) return []
    const probe = { ...meal, usePrepBase: true, updatedAt: '' }
    const others = allMeals.filter((m) => m.id !== meal.id)
    return allocatePrep([...others, probe], recipeMap, prepItems, today, courseShares).get(meal.id) ?? []
  }, [recipe, meal, allMeals, recipeMap, prepItems, today, courseShares])
  const available = allocation.length > 0 && allocation.every((a) => a.covered)
  const saved = recipe ? minutesSavedWithPrepBases(recipe, recipe.usablePrepBases.map((b) => b.prepItemId)) : 0

  const chooseRecipe = (next: Recipe) => {
    if (next.id !== meal.recipeId) {
      setMeal((m) => ({ ...m, recipeId: next.id, addonSelections: [], usePrepBase: false }))
    }
    setMode('details')
  }

  const setAddon = (addonId: string, servings: number) =>
    setMeal((m) => ({
      ...m,
      addonSelections: [...m.addonSelections.filter((s) => s.addonId !== addonId), ...(servings > 0 ? [{ addonId, servings }] : [])],
    }))

  const save = async () => {
    if (!recipe) return
    await savePlannedMeal({
      ...meal,
      usePrepBase: meal.usePrepBase && recipe.usablePrepBases.length > 0,
      addonSelections: meal.addonSelections.map((s) => ({ ...s, servings: Math.min(s.servings, meal.servings) })),
    })
    onDone()
  }

  return (
    <div className="space-y-4">
      {mode !== 'free' && (
        <p className="text-sm text-stone-500">
          {formatLongDay(meal.date)} · {MEAL_SLOT_LABELS[meal.slot]}
        </p>
      )}
      {mode === 'free' && (
        <CustomMealEditor
          draft={{ ...meal, recipeId: '', addonSelections: [], usePrepBase: false, custom: { name: newName.trim(), ingredients: [] } }}
          isNew
          onDone={onDone}
          onCancel={() => setMode('pick')}
        />
      )}
      {mode === 'create' && (
        <QuickRecipeForm
          initialName={newName}
          onCancel={() => setMode('pick')}
          onCreated={(r) => {
            setCreated(r)
            chooseRecipe(r)
          }}
        />
      )}

      {mode === 'pick' && (
        <>
          <RecipePicker
            recipes={knownRecipes}
            lastPlanned={lastPlanned}
            selectedId={meal.recipeId}
            onSelect={chooseRecipe}
            onCreate={(name) => {
              setNewName(name)
              setMode('create')
            }}
            onFreeEntry={(name) => {
              setNewName(name)
              setMode('free')
            }}
          />
          {recipe && (
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => setMode('details')}>
                Auswahl behalten
              </Button>
            </div>
          )}
        </>
      )}

      {mode === 'details' && recipe && (
        <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-stone-500">Rezept</p>
            <p className="font-semibold leading-snug">{recipe.name}</p>
            <div className="mt-1">
              <DietBadge diet={recipe.baseDiet} />
            </div>
          </div>
          <Button variant="secondary" onClick={() => setMode('pick')}>
            <Pencil className="size-4" /> Ändern
          </Button>
        </div>
      )}

      {mode === 'details' && recipe && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-600">Portionen</span>
            <Stepper label="Portionen" value={meal.servings} min={1} max={20} onChange={(n) => setMeal((m) => ({ ...m, servings: n }))} />
          </div>

          {recipe.usablePrepBases.length > 0 && (
            <div className={`rounded-xl p-2 ${available ? 'bg-sky-50' : 'bg-stone-100'}`}>
              <Switch
                checked={meal.usePrepBase}
                onChange={(v) => setMeal((m) => ({ ...m, usePrepBase: v }))}
                label={`Vorhandene Baukasten-Basis verwenden${saved ? ` (spart ${saved} Min.)` : ''}`}
                hint={allocation
                  .map((a) => {
                    const item = prepItems.get(a.prepItemId)
                    const name = item?.name ?? 'Basis'
                    return a.covered
                      ? `${name}: ${formatAmount(a.need)} von ${formatAmount(a.availableBefore)} ${item?.unit ?? ''} frei`
                      : `${name}: ${formatAmount(a.need)} nötig, nur ${formatAmount(a.availableBefore)} frei – wird eingekauft`
                  })
                  .join(' · ')}
              />
              {!available && meal.usePrepBase && (
                <p className="mt-1 flex items-center gap-1 px-1 text-xs text-amber-800">
                  <Snowflake className="size-3.5" aria-hidden /> Nicht genug im Vorrat – die Zutaten landen auf der Einkaufsliste.
                </p>
              )}
            </div>
          )}

          {recipe.optionalAddons.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-stone-600">Add-ons (für wie viele Portionen?)</p>
              {recipe.optionalAddons.map((addon) => {
                const sel = meal.addonSelections.find((s) => s.addonId === addon.id)?.servings ?? 0
                return (
                  <div key={addon.id} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-1.5">
                    <span className="font-medium">{addon.name}</span>
                    <Stepper label={addon.name} value={Math.min(sel, meal.servings)} min={0} max={meal.servings} onChange={(n) => setAddon(addon.id, n)} />
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {(mode === 'details' || (!isNew && mode === 'pick')) && (
        <div className="flex justify-between gap-2 pt-2">
          {!isNew ? (
            <Button
              variant="danger"
              onClick={() => {
                void deletePlannedMeal(meal.id).then(onDone)
              }}
            >
              Entfernen
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={() => void save()} disabled={!recipe || mode !== 'details'}>
            {isNew ? 'Einplanen' : 'Speichern'}
          </Button>
        </div>
      )}
    </div>
  )
}
