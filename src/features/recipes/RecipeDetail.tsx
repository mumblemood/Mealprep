import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, BookOpen, CalendarPlus, ChefHat, Clock, Copy, Download, Blocks, ExternalLink, Minus, Pencil, Plus, Snowflake } from 'lucide-react'
import { LANE_LABELS, MEAL_SLOT_LABELS, type MealSlot, type Recipe } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { db } from '../../db'
import { getMealWithShare } from '../../db/starters'
import { formatShare } from '../../lib/starters'
import { getRecipe, listRecipes, saveRecipe } from '../../db/repositories'
import { recipesByPrepItem, sharedBaseRecipes } from '../../lib/baukasten'
import { downloadJson, slugify } from '../../lib/download'
import { newId } from '../../lib/ids'
import { nominalDuration } from '../../lib/recipeValidation'
import { descriptionWithoutSource, recipeSource } from '../../lib/recipeSource'
import { navigate, navigateBack } from '../../lib/useHashRoute'
import { DietBadge } from './DietBadge'
import { recipesForDiet } from '../../lib/diet'
import { useMyDiet } from '../settings/useMyDiet'
import { RecipeImage } from './RecipeImage'
import { LinkifiedText } from '../../components/ui/LinkifiedText'
import { formatAmount, formatQuantity } from './listUtils'
import { StepTimelinePreview } from './StepTimelinePreview'
import { useFeatures } from '../settings/useFeatures'
import { FavoriteButton } from './library/FavoriteButton'
import { tagDef } from '../../lib/recipeTags'
import { useDefaultServings } from '../settings/useDefaultServings'
import { isCookingBase, recipeKind } from '../../lib/recipeKind'
import { prepItemRecipeId } from '../../lib/blockRecipes'
import { DEFAULT_PREP_RECIPES } from '../../seed/prepRecipes'
import { RecipeBlockMarker } from '../builder/RecipeBlockMarker'
import { PlanRecipeSheet } from '../planner/PlanRecipeSheet'
import { formatLongDay } from '../../lib/week'

/** Mit `mealId` (aus dem Planer geöffnet) gelten Portionen und Mengen-Anteil der geplanten Mahlzeit. */
export function RecipeDetail({ recipeId, mealId }: { recipeId: string; mealId?: string }) {
  const mealPortion = useLiveQuery(async () => (mealId ? await getMealWithShare(mealId) : null), [mealId])
  const recipe = useLiveQuery(() => getRecipe(recipeId), [recipeId])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [])
  const allRecipes = useLiveQuery(() => listRecipes(), [])
  const myDiet = useMyDiet() ?? 'all'
  const [servings, setServings] = useState<number | null>(null)
  const [planning, setPlanning] = useState(false)
  const { cookTimeline } = useFeatures()
  const [planned, setPlanned] = useState<{ date: string; slot: MealSlot } | null>(null)
  const defaultServings = useDefaultServings()

  if (recipe === undefined) return <p className="text-stone-500">Lade …</p>
  if (!recipe || recipe.deletedAt)
    return (
      <div className="space-y-3">
        <p>Rezept nicht gefunden.</p>
        <Button variant="secondary" onClick={() => navigate('recipes')}>Zur Übersicht</Button>
      </div>
    )

  const plannedMeal = mealPortion?.meal.recipeId === recipe.id ? mealPortion.meal : undefined
  // Gerichte und Tafeln starten mit der Standard-Portionszahl; Bausteine und Kochbasen mit ihrer Rezeptmenge.
  const isPart = ['component', 'base'].includes(recipeKind(recipe))
  const current = servings ?? plannedMeal?.servings ?? (!isPart && defaultServings ? defaultServings : recipe.servings)
  const share = plannedMeal ? (mealPortion?.share ?? 1) : 1
  const factor = (current * share) / recipe.servings
  const prepById = new Map((prepItems ?? []).map((p) => [p.id, p]))
  const stepTitle = new Map(recipe.steps.map((s) => [s.id, s.title]))
  // Verweise auf andere Gerichte folgen dem persönlichen Vorfilter
  const suggestable = recipesForDiet(allRecipes ?? [], myDiet)
  const shared = sharedBaseRecipes(recipe, suggestable)
  const unitLabel = recipe.kind === 'platter' ? (current === 1 ? 'Person' : 'Personen') : 'Portionen'
  const recipeById = new Map((allRecipes ?? []).map((r) => [r.id, r]))
  const platterParts = (recipe.components ?? []).flatMap((c) => {
    const part = recipeById.get(c.recipeId)
    return part ? [{ part, portions: c.portionsPerServing * current * share }] : []
  })

  /** Rezept zum Selbermachen eines Vorratseintrags – macht Basen im Rezept antippbar. */
  const baseRecipeId = (prepItemId: string) => {
    const item = prepById.get(prepItemId)
    const id = item && !item.deletedAt ? prepItemRecipeId(item, allRecipes ?? [], DEFAULT_PREP_RECIPES) : undefined
    return id === recipe.id ? undefined : id
  }
  // Kochbasis: eigener Vorrat und alle Gerichte, die sie mitkochen
  const ownItems = isCookingBase(recipe) ? (prepItems ?? []).filter((p) => !p.deletedAt && prepItemRecipeId(p, allRecipes ?? [], DEFAULT_PREP_RECIPES) === recipe.id) : []
  const byPrep = recipesByPrepItem(ownItems.length ? suggestable : [])
  const cooksWith = [...new Map(ownItems.flatMap((p) => byPrep.get(p.id) ?? []).map((r) => [r.id, r])).values()].filter((r) => r.id !== recipe.id)

  const duplicate = async () => {
    const copy: Recipe = { ...structuredClone(recipe), id: newId(), name: `${recipe.name} (Kopie)` }
    await saveRecipe(copy)
    navigate('recipes', copy.id, 'edit')
  }

  return (
    <article className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('recipes')} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <div className="flex gap-1">
          <FavoriteButton recipe={recipe} />
          <IconButton label="Als JSON exportieren" onClick={() => downloadJson(`rezept-${slugify(recipe.name)}.json`, recipe)}>
            <Download className="size-5" />
          </IconButton>
          <IconButton label="Duplizieren" onClick={() => void duplicate()}>
            <Copy className="size-5" />
          </IconButton>
          <Button variant="secondary" onClick={() => navigate('recipes', recipe.id, 'edit')}>
            <Pencil className="size-4" /> Bearbeiten
          </Button>
        </div>
      </div>

      <header>
        <RecipeImage recipe={recipe} className="mb-4 aspect-video w-full rounded-2xl" />
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">{recipe.name}</h2>
        <p className="mt-1 text-stone-600"><LinkifiedText text={descriptionWithoutSource(recipe)} /></p>
        <SourceLine recipe={recipe} />
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone-600">
          <DietBadge diet={recipe.baseDiet} tags={recipe.tags} hideVegetarianTag />
          {recipe.kind === 'component' && <span className="rounded-full bg-citrus-50 px-2 py-0.5 text-xs font-medium text-olive">🧱 Baustein</span>}
          {isCookingBase(recipe) && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900">🫙 {recipe.kind === 'base' ? 'Kochbasis' : 'auch Kochbasis'}</span>}
          {recipe.kind === 'platter' && <span className="rounded-full bg-terra-50 px-2 py-0.5 text-xs font-medium text-terra-600">🫕 Tafel</span>}
          <span className="inline-flex items-center gap-1"><Clock className="size-4" aria-hidden /> {nominalDuration(recipe)} Min.</span>
          {recipe.tags.map((t) => (
            <span key={t} className="rounded-full bg-chalk-200 px-2 py-0.5 text-xs text-olive">
              {tagDef(t) && <span aria-hidden>{tagDef(t)?.emoji} </span>}
              {t}
            </span>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {recipe.steps.length > 0 && (
            <Button className="w-full sm:w-auto" onClick={() => (plannedMeal ? navigate('recipes', recipe.id, 'cook', servings === null ? '-' : `s${servings}`, plannedMeal.id) : navigate('recipes', recipe.id, 'cook', `s${current}`))}>
              <ChefHat className="size-5" /> Kochmodus starten
            </Button>
          )}
          {recipe.kind !== 'base' && (
            <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setPlanning(true)}>
              <CalendarPlus className="size-5" /> Einplanen
            </Button>
          )}
        </div>
        {planned && (
          <p role="status" className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900">
            Eingeplant für {formatLongDay(planned.date)}, {MEAL_SLOT_LABELS[planned.slot]}.{' '}
            <button type="button" className="min-h-11 font-semibold underline underline-offset-2" onClick={() => navigate('planner', planned.date)}>
              Zum Wochenplan
            </button>
          </p>
        )}
        {planning && (
          <PlanRecipeSheet
            recipe={recipe}
            servings={current}
            onClose={() => setPlanning(false)}
            onPlanned={(date, slot) => {
              setPlanning(false)
              setPlanned({ date, slot })
            }}
          />
        )}
      </header>

      {recipe.kind !== 'platter' && recipe.kind !== 'base' && <RecipeBlockMarker recipe={recipe} />}

      {(recipe.kind === 'base' || cooksWith.length > 0) && (
        <section aria-label="Kochbasis" className="rounded-2xl bg-sky-50 p-4 text-sm text-sky-950">
          <h3 className="flex items-center gap-1.5 font-semibold"><Snowflake className="size-4" aria-hidden /> Damit kochst du</h3>
          {cooksWith.length > 0 ? (
            <ul>
              {cooksWith.map((r) => (
                <li key={r.id}>
                  <button type="button" className="min-h-11 text-left font-medium underline underline-offset-2" onClick={() => navigate('recipes', r.id)}>
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1">Noch kein Gericht verknüpft. Kommt mit in den Topf und wird nicht allein gegessen.</p>
          )}
          {ownItems.map((p) => (
            <p key={p.id} className="mt-1">Im Vorrat: {formatAmount(p.portionsAvailable)} {p.unit}</p>
          ))}
        </section>
      )}

      {recipe.usablePrepBases.length > 0 && (
        <section className="rounded-2xl bg-sky-50 p-4 text-sm text-sky-950">
          <h3 className="mb-1 flex items-center gap-1.5 font-semibold"><Snowflake className="size-4" aria-hidden /> Baukasten-Basen</h3>
          <ul className="space-y-0.5">
            {recipe.usablePrepBases.map((b) => {
              const item = prepById.get(b.prepItemId)
              const need = b.unitsPerServing * current * share
              return (
                <li key={b.prepItemId}>
                  {baseRecipeId(b.prepItemId) ? (
                    <button type="button" className="min-h-11 font-medium underline underline-offset-2" onClick={() => navigate('recipes', baseRecipeId(b.prepItemId)!)}>
                      {item?.name}
                    </button>
                  ) : (
                    (item?.name ?? 'Unbekannte Basis')
                  )}
                  : {formatAmount(need)} {item?.unit ?? ''} benötigt ·{' '}
                  {item && !item.deletedAt ? `${item.portionsAvailable} im Vorrat` : 'nicht im Vorrat'}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {shared.length > 0 && (
        <section className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950" aria-label="Passt auch zu">
          <h3 className="mb-1 flex items-center gap-1.5 font-semibold"><Blocks className="size-4" aria-hidden /> Passt auch zu</h3>
          <p className="mb-2 text-amber-900/80">Dieselben Bausteine ergeben auch diese Gerichte:</p>
          <ul className="space-y-1.5">
            {shared.map((s) => (
              <li key={s.prepItemId}>
                <span className="font-medium">{prepById.get(s.prepItemId)?.name ?? 'Baustein'}:</span>{' '}
                {s.recipes.map((r, n) => (
                  <span key={r.id}>
                    {n > 0 && ', '}
                    <button type="button" className="underline decoration-amber-400 underline-offset-2 hover:text-amber-700" onClick={() => navigate('recipes', r.id)}>
                      {r.name}
                    </button>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {platterParts.length > 0 && (
        <section aria-label="Bausteine der Tafel">
          <h3 className="mb-1 text-lg font-semibold">Bausteine für {current} {unitLabel}</h3>
          <p className="mb-2 text-sm text-olive-700">Vorab zubereiten – ihre Zutaten stehen mit auf der Einkaufsliste, wenn du die Tafel planst.</p>
          <ul className="divide-y divide-chalk-300 rounded-2xl bg-white ring-1 ring-inset ring-chalk-300">
            {platterParts.map(({ part, portions }) => (
              <li key={part.id}>
                <button type="button" onClick={() => navigate('recipes', part.id)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-chalk-200">
                  <span>
                    <span className="font-medium">🧱 {part.name}</span>
                    <span className="block text-xs text-olive-700">{part.ingredients.slice(0, 4).map((i) => i.name).join(', ')}{part.ingredients.length > 4 ? ' …' : ''}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-olive-700">{formatAmount(portions)} Port.</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{recipe.kind === 'platter' ? 'Dazu auf den Tisch' : 'Zutaten'}</h3>
          <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
            <IconButton label="Weniger Portionen" onClick={() => setServings(Math.max(1, current - 1))} className="size-9">
              <Minus className="size-4" />
            </IconButton>
            <span className="min-w-24 text-center text-sm font-medium">{current} {unitLabel}</span>
            <IconButton label="Mehr Portionen" onClick={() => setServings(current + 1)} className="size-9">
              <Plus className="size-4" />
            </IconButton>
          </div>
        </div>
        {share !== 1 && (
          <p role="note" className="mb-2 rounded-xl bg-terra-50 px-3 py-2 text-sm text-terra-600">
            Menü aus Vor- und Hauptspeise: Die Mengen sind auf {formatShare(share)} angepasst. Mengen in den Schritten gelten für das volle Rezept.
          </p>
        )}
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {recipe.ingredients.map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
              <span>
                {i.coveredByPrepBaseId && prepById.get(i.coveredByPrepBaseId)?.name === i.name && baseRecipeId(i.coveredByPrepBaseId) ? (
                  <button type="button" className="-my-2.5 min-h-11 text-left font-medium text-green-800 underline underline-offset-2" onClick={() => navigate('recipes', baseRecipeId(i.coveredByPrepBaseId!)!)}>
                    {i.name}
                  </button>
                ) : (
                  i.name
                )}
                {i.coveredByPrepBaseId && prepById.get(i.coveredByPrepBaseId)?.name !== i.name && (
                  <span className="ml-2 text-xs text-sky-700">in {prepById.get(i.coveredByPrepBaseId)?.name ?? 'Basis'}</span>
                )}
              </span>
              <span className="shrink-0 tabular-nums text-stone-600">{formatQuantity(i.amount * factor, i.unit)}</span>
            </li>
          ))}
        </ul>
        {recipe.optionalAddons.length > 0 && (
          <div className="mt-3 rounded-2xl border border-dashed border-stone-300 p-3 text-sm">
            <p className="mb-1 font-medium">Optionale Add-ons (pro Portion)</p>
            {recipe.optionalAddons.map((a) => (
              <p key={a.id} className="text-stone-600">
                <span className="font-medium text-stone-800">{a.name}:</span>{' '}
                {a.ingredients.map((i) => (i.amount === 0 ? i.name : `${formatQuantity(i.amount * share, i.unit)} ${i.name}`)).join(', ')}
              </p>
            ))}
          </div>
        )}
      </section>

      {recipe.steps.length > 0 && (
        <section>
          <h3 className="mb-2 text-lg font-semibold">Ablauf (ohne Abkürzungen)</h3>
          {cookTimeline && <StepTimelinePreview steps={recipe.steps} />}
          <ol className="mt-4 space-y-2">
            {[...recipe.steps]
              .sort((a, b) => a.startMinute - b.startMinute)
              .map((s) => (
                <li key={s.id} className="rounded-xl border border-stone-200 bg-white p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-xs text-stone-500">
                      {LANE_LABELS[s.lane]} · Min. {s.startMinute}–{s.startMinute + s.durationMinutes}
                    </p>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-stone-600"><LinkifiedText text={s.description} /></p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    {s.skippableWithPrepBaseId && (
                      <span className="text-sky-700">entfällt mit {prepById.get(s.skippableWithPrepBaseId)?.name ?? 'Basis'}</span>
                    )}
                    {s.isAddonStep && (
                      <span className="text-amber-700">
                        Add-on: {recipe.optionalAddons.find((a) => a.id === s.addonId)?.name ?? '?'}
                      </span>
                    )}
                    {s.dependsOn.length > 0 && (
                      <span className="text-stone-500">nach: {s.dependsOn.map((d) => stepTitle.get(d) ?? d).join(', ')}</span>
                    )}
                  </div>
                </li>
              ))}
          </ol>
        </section>
      )}

      {recipe.tips && (
        <section>
          <h3 className="mb-2 text-lg font-semibold">Tipps & Tricks</h3>
          <ul className="list-disc space-y-2 rounded-2xl border border-stone-200 bg-white py-3 pl-8 pr-4 text-sm text-stone-600">
            {recipe.tips.split('\n').filter((t) => t.trim()).map((tip, n) => {
              // „Warum Keule? …“ / „Vortag: …“: Stichwort am Anfang hervorheben
              const lead = /^[^.:?!]{2,60}[:?](?=\s)/.exec(tip)?.[0] ?? ''
              return (
                <li key={n}>
                  {lead && <span className="font-medium text-stone-800">{lead}</span>}
                  <LinkifiedText text={tip.slice(lead.length)} />
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </article>
  )
}

function SourceLine({ recipe }: { recipe: Recipe }) {
  const source = recipeSource(recipe)
  if (!source)
    return (
      <p className="mt-1 text-sm text-stone-500">
        <BookOpen className="mr-1 inline size-4 align-[-3px]" aria-hidden />
        Quelle unbekannt –{' '}
        <button type="button" className="underline underline-offset-2" onClick={() => navigate('recipes', recipe.id, 'edit')}>
          nachtragen
        </button>
      </p>
    )
  return (
    <p className="mt-1 text-sm text-stone-600">
      <BookOpen className="mr-1 inline size-4 align-[-3px]" aria-hidden />
      Quelle:{' '}
      {source.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
          {source.name}
          <ExternalLink className="ml-0.5 inline size-3.5 align-[-2px]" aria-hidden />
        </a>
      ) : (
        <span className="font-medium">{source.name}</span>
      )}
    </p>
  )
}
