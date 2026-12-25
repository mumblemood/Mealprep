import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, BellOff, Clock, ListChecks, Pause, Play, RotateCcw, Snowflake, Zap } from 'lucide-react'
import type { AddonSelection, Recipe } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { Switch } from '../../components/ui/Switch'
import { db } from '../../db'
import { getMealWithShare } from '../../db/starters'
import { cookIngredients } from '../../lib/cookIngredients'
import { computeSchedule } from '../../lib/schedule'
import { formatClock } from '../../lib/timers'
import { formatShare } from '../../lib/starters'
import { navigateBack } from '../../lib/useHashRoute'
import { formatAmount } from '../recipes/listUtils'
import { IngredientChecklist, IngredientSection } from './IngredientChecklist'
import { StepCard } from './StepCard'
import { SwimlaneTimeline } from './SwimlaneTimeline'
import { useFeatures } from '../settings/useFeatures'
import { useCookSession } from './useCookSession'

export interface CookPresets {
  usePrepBase?: boolean
  showAddons?: boolean
  /** In der Rezeptansicht gewählte Portionen. */
  servings?: number
}

/** `#/recipes/:id/cook/p1-a0-s4` → Voreinstellungen: Basen, Add-ons, Portionen. */
export function parseCookPresets(token: string | undefined): CookPresets {
  const presets: CookPresets = {}
  const p = token?.match(/p([01])/)
  const a = token?.match(/a([01])/)
  if (p) presets.usePrepBase = p[1] === '1'
  if (a) presets.showAddons = a[1] === '1'
  const s = Number(token?.match(/s(\d+)/)?.[1])
  if (s > 0) presets.servings = s
  return presets
}

export function SwimlaneRecipePage({ recipeId, presets, mealId }: { recipeId: string; presets: CookPresets; mealId?: string }) {
  const planned = useLiveQuery(async () => (mealId ? await getMealWithShare(mealId) : null), [mealId])
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [recipeId])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [])
  // Tafel: Namen der Bausteine für die Zutatenliste
  const partIds = (recipe?.components ?? []).map((c) => c.recipeId)
  const parts = useLiveQuery(() => db.recipes.bulkGet(partIds), [partIds.join()])
  if (recipe === undefined || prepItems === undefined || planned === undefined) return <p className="text-stone-500">Lade …</p>
  if (!recipe || recipe.deletedAt) return <p>Rezept nicht gefunden.</p>
  const share = planned?.share ?? 1
  return (
    <SwimlaneRecipeView
      recipe={recipe}
      stock={new Map(prepItems.filter((p) => !p.deletedAt).map((p) => [p.id, p]))}
      presets={presets}
      mealId={mealId}
      servings={(presets.servings ?? planned?.meal.servings ?? recipe.servings) * share}
      share={share}
      addonSelections={planned?.meal.addonSelections}
      partNames={new Map((parts ?? []).flatMap((p) => (p && !p.deletedAt ? [[p.id, p.name] as const] : [])))}
    />
  )
}

interface ViewProps {
  recipe: Recipe
  stock: Map<string, { name: string; unit: string; portionsAvailable: number }>
  presets: CookPresets
  /** Aus dem Planer: geplante Mahlzeit und ihre (ggf. verkleinerten) Portionen. */
  mealId?: string
  servings?: number
  /** Mengen-Anteil bei Vor- und Hauptspeise; steckt in `servings` schon drin. */
  share?: number
  addonSelections?: AddonSelection[]
  /** Namen der Bausteine einer Tafel. */
  partNames?: ReadonlyMap<string, string>
}

export function SwimlaneRecipeView({ recipe, stock, presets, mealId, servings = recipe.servings, share = 1, addonSelections, partNames }: ViewProps) {
  const bases = recipe.usablePrepBases.map((b) => {
    const item = stock.get(b.prepItemId)
    const need = b.unitsPerServing * servings
    return { ...b, item, need, enough: !!item && item.portionsAvailable >= need }
  })
  const allAvailable = bases.length > 0 && bases.every((b) => b.enough)
  const [usePrep, setUsePrep] = useState(presets.usePrepBase ?? allAvailable)
  const [showAddons, setShowAddons] = useState(presets.showAddons ?? addonSelections?.some((a) => a.servings > 0) ?? false)
  const [showIngredients, setShowIngredients] = useState(false)
  const session = useCookSession()
  const { cookTimeline } = useFeatures()

  const schedule = useMemo(
    () =>
      computeSchedule(recipe, {
        activePrepBaseIds: new Set(usePrep ? bases.map((b) => b.prepItemId) : []),
        showAddons,
      }),
    [recipe, usePrep, showAddons],
  )
  const ingredients = cookIngredients(recipe, {
    servings,
    share,
    showAddons,
    activePrepBaseIds: new Set(usePrep ? bases.map((b) => b.prepItemId) : []),
    prepItems: stock,
    addonSelections,
    partNames,
  })
  const ingredientItems = ingredients.flatMap((g) => g.items)
  const gatheredCount = ingredientItems.filter((i) => session.gathered.has(i.key)).length
  const fullServings = Math.round((servings / share) * 100) / 100
  const portionText = `für ${formatAmount(fullServings)} ${recipe.kind === 'platter' ? (fullServings === 1 ? 'Person' : 'Personen') : fullServings === 1 ? 'Portion' : 'Portionen'}${share !== 1 ? ` · ${formatShare(share)} Menge` : ''}`
  // Mengen in den Schritt-Texten sind fest geschrieben und werden nicht umgerechnet
  const stepNote = Math.abs(servings - recipe.servings) > 0.001 ? `Mengen in den Schritten gelten für ${formatAmount(recipe.servings)} ${recipe.servings === 1 ? 'Portion' : 'Portionen'}.` : undefined
  const addonName = (id?: string) => recipe.optionalAddons.find((a) => a.id === id)?.name
  const active = schedule.steps.filter((s) => s.state === 'active')
  const skipped = schedule.steps.filter((s) => s.state === 'skipped')
  const doneCount = active.filter((s) => session.done.has(s.step.id)).length

  // Fokus: laufende/überfällige offene Schritte, sonst der nächste offene
  const open = active.filter((s) => !session.done.has(s.step.id))
  const due = open.filter((s) => s.start <= session.elapsedMinutes)
  // Einfacher Koch-Modus: immer genau ein Schritt nach dem anderen
  const focus = cookTimeline && due.length ? due : open.slice(0, 1)
  const focusIds = new Set(focus.map((s) => s.step.id))

  const savedWithPrep = usePrep
    ? schedule.savedMinutes
    : computeSchedule(recipe, { activePrepBaseIds: new Set(bases.map((b) => b.prepItemId)), showAddons }).savedMinutes

  const stepNumber = (id: string) => (cookTimeline ? undefined : active.findIndex((s) => s.step.id === id) + 1)
  const scrollTo = (id: string) => document.getElementById(`step-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })

  return (
    <article className="space-y-4">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('recipes', recipe.id, ...(mealId ? ['meal', mealId] : []))} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-green-800">Kochmodus</p>
          <h2 className="truncate text-xl font-semibold leading-tight">{recipe.name}</h2>
        </div>
      </div>

      {(bases.length > 0 || recipe.optionalAddons.length > 0) && (
      <section className="space-y-1 rounded-2xl border border-stone-200 bg-white p-3">
        {bases.length > 0 && (
          <Switch
            checked={usePrep}
            onChange={setUsePrep}
            label={`Baukasten-Basen aktiv${savedWithPrep ? ` (spart ${savedWithPrep} Min.)` : ''}`}
            hint={bases
              .map((b) =>
                b.item
                  ? `${b.item.name}: ${formatAmount(b.need)} von ${formatAmount(b.item.portionsAvailable)} ${b.item.unit}${b.enough ? '' : ' – zu wenig!'}`
                  : 'Basis nicht im Vorrat',
              )
              .join(' · ')}
          />
        )}
        {recipe.optionalAddons.length > 0 && (
          <Switch checked={showAddons} onChange={setShowAddons} label="Add-ons anzeigen" hint={recipe.optionalAddons.map((a) => a.name).join(', ')} />
        )}
      </section>
      )}

      <div className="sticky top-14 z-10 -mx-4 border-b border-stone-200 bg-stone-50/95 px-4 py-2 backdrop-blur">
      <section className="flex items-center gap-3">
        <div className="flex-1">
          <p className="flex items-center gap-1.5 text-sm text-stone-600">
            <Clock className="size-4" aria-hidden /> {schedule.totalMinutes} Min. gesamt
            {schedule.savedMinutes > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 text-xs font-medium text-sky-800">
                <Zap className="size-3" aria-hidden /> −{schedule.savedMinutes}
              </span>
            )}
          </p>
          <p className="text-xs text-stone-500">
            {doneCount}/{active.length} Schritte erledigt
          </p>
        </div>
        <p className="font-mono text-2xl font-semibold tabular-nums" aria-label="Verstrichene Kochzeit">
          {formatClock(session.elapsedMinutes * 60_000)}
        </p>
        {session.clockRunning ? (
          <IconButton label="Kochuhr pausieren" onClick={session.pauseClock} className="bg-white ring-1 ring-stone-300">
            <Pause className="size-5" />
          </IconButton>
        ) : (
          <Button onClick={session.startClock}>
            <Play className="size-4" /> {session.started ? 'Weiter' : 'Start'}
          </Button>
        )}
        {session.started && (
          <IconButton
            label="Sitzung zurücksetzen"
            onClick={() => window.confirm('Kochuhr, Timer und Häkchen zurücksetzen?') && session.resetSession()}
          >
            <RotateCcw className="size-5" />
          </IconButton>
        )}
      </section>
        {ingredientItems.length > 0 && (
          <button
            type="button"
            aria-label={`Zutaten ansehen, ${gatheredCount} von ${ingredientItems.length} abgehakt`}
            onClick={() => setShowIngredients(true)}
            className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-xl bg-white px-3 text-sm font-medium ring-1 ring-inset ring-stone-300"
          >
            <ListChecks className="size-5 text-green-800" aria-hidden /> Zutaten
            <span className="ml-auto tabular-nums text-stone-500">{gatheredCount}/{ingredientItems.length}</span>
          </button>
        )}
        {session.ringing.length > 0 && (
          <div className="mt-2 space-y-1 rounded-2xl bg-red-600 p-3 text-white shadow-lg" role="alert">
            {session.ringing.map((id) => (
              <div key={id} className="flex items-center justify-between gap-2">
                <p className="font-semibold">⏰ {recipe.steps.find((s) => s.id === id)?.title} ist fertig!</p>
                <button type="button" onClick={() => session.acknowledgeTimer(id)} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-white px-3 text-sm font-semibold text-red-700">
                  <BellOff className="size-4" /> Stopp
                </button>
              </div>
            ))}
          </div>
        )}

      </div>

      {ingredientItems.length > 0 && (
        <IngredientSection groups={ingredients} portionText={portionText} note={stepNote} gathered={session.gathered} onToggle={session.toggleGathered} />
      )}

      {cookTimeline && <SwimlaneTimeline steps={schedule.steps} totalMinutes={schedule.totalMinutes} session={session} onSelect={scrollTo} />}

      {focus.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-green-800">{session.started ? 'Jetzt dran' : 'Los geht’s mit'}</h3>
          {focus.map((s) => (
            <StepCard key={s.step.id} item={s} session={session} addonName={addonName(s.step.addonId)} number={stepNumber(s.step.id)} focus />
          ))}
        </section>
      )}
      {open.length === 0 && active.length > 0 && (
        <p className="rounded-2xl bg-green-50 p-4 text-center font-medium text-green-800">Alles erledigt – guten Appetit! 🍽️</p>
      )}

      <section className="space-y-2">
        <h3 className="text-lg font-semibold">Alle Schritte</h3>
        {active
          .filter((s) => !focusIds.has(s.step.id))
          .map((s) => (
            <StepCard key={s.step.id} item={s} session={session} addonName={addonName(s.step.addonId)} number={stepNumber(s.step.id)} />
          ))}
      </section>

      {skipped.length > 0 && (
        <section className="rounded-2xl border border-dashed border-sky-300 bg-sky-50/60 p-3">
          <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-sky-900">
            <Snowflake className="size-4" aria-hidden /> Entfällt dank Baukasten
          </h3>
          <ul className="space-y-0.5 text-sm text-stone-500">
            {skipped.map((s) => (
              <li key={s.step.id} className="line-through">
                {s.step.title} ({s.step.durationMinutes} Min.)
              </li>
            ))}
          </ul>
        </section>
      )}

      {showIngredients && (
        <Sheet title="Zutaten" onClose={() => setShowIngredients(false)}>
          <p className="-mt-2 mb-2 text-sm text-stone-600">{portionText}</p>
          {stepNote && <p className="mb-2 text-sm text-stone-500">{stepNote}</p>}
          <IngredientChecklist groups={ingredients} gathered={session.gathered} onToggle={session.toggleGathered} />
        </Sheet>
      )}
    </article>
  )
}
