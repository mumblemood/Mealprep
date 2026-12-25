import { useId, useMemo, useState } from 'react'
import { Blocks, BookOpen, Minus, Pencil, Plus, Snowflake } from 'lucide-react'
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
import { applyMealDraft } from '../../lib/starters'
import { formatLongDay } from '../../lib/week'
import { DietBadge } from '../recipes/DietBadge'
import { formatAmount } from '../recipes/listUtils'
import { QuickRecipeForm } from './QuickRecipeForm'
import { IngredientRows } from '../recipes/IngredientRows'
import { Field, TextInput } from '../../components/ui/Field'
import { RecipePicker } from './RecipePicker'
import { MealDayField } from './MealDayField'
import { MealShoppingSection } from './MealShoppingSection'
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
  /** Öffnet das Rezept der (gespeicherten) Mahlzeit. */
  onOpenRecipe: (meal: Omit<PlannedMeal, 'updatedAt'>) => void
}

/** Knopf zum Rezept; ungespeicherte Änderungen werden vorher übernommen, damit sie nicht verloren gehen. */
function OpenRecipeButton({ changed, onClick }: { changed: boolean; onClick: () => void }) {
  return (
    <Button variant="secondary" className="w-full" onClick={onClick}>
      <BookOpen className="size-4" aria-hidden /> {changed ? 'Speichern & Rezept öffnen' : 'Rezept öffnen'}
    </Button>
  )
}

export function MealEditor(props: Props) {
  if (props.draft.custom) return <CustomMealEditor draft={props.draft} isNew={props.isNew} allMeals={props.allMeals} onDone={props.onDone} />
  return props.draft.combo ? <ComboMealEditor draft={props.draft} allMeals={props.allMeals} onDone={props.onDone} onOpenRecipe={props.onOpenRecipe} /> : <RecipeMealEditor {...props} />
}

/** Freies Gericht ohne Rezept: Name, Portionen und Zutaten – jederzeit bearbeitbar. */
function CustomMealEditor({ draft, isNew, allMeals, onDone, onCancel }: Pick<Props, 'draft' | 'isNew' | 'allMeals' | 'onDone'> & { onCancel?: () => void }) {
  const [name, setName] = useState(draft.custom?.name ?? '')
  const [day, setDay] = useState({ date: draft.date, slot: draft.slot })
  const [servings, setServings] = useState(draft.servings)
  const [ingredients, setIngredients] = useState<Ingredient[]>(draft.custom?.ingredients ?? [])
  const [toShopping, setToShopping] = useState(Boolean(draft.onShoppingList))
  const formId = useId()
  const meal = {
    ...draft,
    ...day,
    recipeId: '',
    servings,
    custom: { name: name.trim(), ingredients: ingredients.filter((i) => i.name.trim()).map((i) => ({ ...i, name: i.name.trim() })) },
    onShoppingList: toShopping,
  }
  const save = async () => {
    if (!name.trim()) return
    await savePlannedMeal(meal)
    onDone()
  }
  return (
    <div className="space-y-4">
      <form
        id={formId}
        className="space-y-4"
        aria-label="Gericht ohne Rezept"
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          void save()
        }}
      >
        {isNew ? (
          <p className="text-sm text-stone-500">
            {formatLongDay(draft.date)} · {MEAL_SLOT_LABELS[draft.slot]} · ohne Rezept
          </p>
        ) : (
          <MealDayField {...day} saved={draft} allMeals={allMeals} onChange={setDay} />
        )}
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
      </form>
      {/* außerhalb des Formulars, weil die Einträge eigene Formulare haben */}
      <MealShoppingSection meal={meal} isNew={isNew} onToggle={setToShopping} />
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
        <Button type="submit" form={formId} disabled={!name.trim()}>
          {isNew ? 'Einplanen' : 'Speichern'}
        </Button>
      </div>
    </div>
  )
}

/** Eingeplanter Baukasten-Teller: Portionen ändern, im Baukasten öffnen oder entfernen. */
function ComboMealEditor({ draft, allMeals, onDone, onOpenRecipe }: Pick<Props, 'draft' | 'allMeals' | 'onDone' | 'onOpenRecipe'>) {
  const { builder } = useFeatures()
  const [day, setDay] = useState({ date: draft.date, slot: draft.slot })
  const [servings, setServings] = useState(draft.servings)
  const [toShopping, setToShopping] = useState(Boolean(draft.onShoppingList))
  const combo = draft.combo!
  const meal = { ...draft, ...day, servings, onShoppingList: toShopping }
  const changed = servings !== draft.servings || day.date !== draft.date || day.slot !== draft.slot
  const openRecipe = async () => {
    if (changed) await savePlannedMeal(meal)
    onOpenRecipe(meal)
  }
  const catalog = useBlockCatalog()
  const blocks = pickedBlocks(combo.picks, catalog)
  const format = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
  return (
    <div className="space-y-4">
      <MealDayField {...day} saved={draft} allMeals={allMeals} onChange={setDay} />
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
      <OpenRecipeButton changed={changed} onClick={() => void openRecipe()} />
      {builder && (
        <Button variant="secondary" className="w-full" onClick={() => navigate('build', 'c', encodeCombo({ ...combo, servings }))}>
          <Blocks className="size-4" /> Im Baukasten öffnen
        </Button>
      )}
      <MealShoppingSection meal={meal} isNew={false} onToggle={setToShopping} />
      <div className="flex justify-between gap-2 pt-2">
        <Button variant="danger" onClick={() => void deletePlannedMeal(draft.id).then(onDone)}>
          Entfernen
        </Button>
        <Button onClick={() => void savePlannedMeal(meal).then(onDone)}>Speichern</Button>
      </div>
    </div>
  )
}

function RecipeMealEditor({ draft, isNew, recipes, prepItems, allMeals, today, onDone, onOpenRecipe }: Props) {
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
    return allocatePrep(applyMealDraft(allMeals, { ...meal, usePrepBase: true }), recipeMap, prepItems, today, courseShares).get(meal.id) ?? []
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

  // So wird die Mahlzeit gespeichert: Basis nur, wenn das Rezept eine kennt, Add-ons höchstens für alle Portionen
  const normalized = {
    ...meal,
    usePrepBase: meal.usePrepBase && (recipe?.usablePrepBases.length ?? 0) > 0,
    addonSelections: meal.addonSelections.map((s) => ({ ...s, servings: Math.min(s.servings, meal.servings) })),
  }
  const save = async () => {
    if (!recipe) return
    await savePlannedMeal(normalized)
    onDone()
  }
  const changed =
    meal.date !== draft.date ||
    meal.slot !== draft.slot ||
    meal.recipeId !== draft.recipeId ||
    meal.servings !== draft.servings ||
    meal.usePrepBase !== draft.usePrepBase ||
    JSON.stringify(meal.addonSelections) !== JSON.stringify(draft.addonSelections)
  const openRecipe = async () => {
    if (changed) await savePlannedMeal(normalized)
    onOpenRecipe(normalized)
  }

  return (
    <div className="space-y-4">
      {mode === 'details' && !isNew && (
        <MealDayField date={meal.date} slot={meal.slot} saved={draft} allMeals={allMeals} onChange={(to) => setMeal((m) => ({ ...m, ...to }))} />
      )}
      {mode !== 'free' && (mode !== 'details' || isNew) && (
        <p className="text-sm text-stone-500">
          {formatLongDay(meal.date)} · {MEAL_SLOT_LABELS[meal.slot]}
        </p>
      )}
      {mode === 'free' && (
        <CustomMealEditor
          draft={{ ...meal, recipeId: '', addonSelections: [], usePrepBase: false, custom: { name: newName.trim(), ingredients: [] } }}
          isNew
          allMeals={allMeals}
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
      {mode === 'details' && recipe && !isNew && <OpenRecipeButton changed={changed} onClick={() => void openRecipe()} />}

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

          <MealShoppingSection meal={normalized} isNew={isNew} onToggle={(on) => setMeal((m) => ({ ...m, onShoppingList: on }))} />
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
