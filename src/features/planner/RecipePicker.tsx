import { useMemo, useState } from 'react'
import { Blocks, Check, Clock, History, Package, Plus, Search, X, PencilLine } from 'lucide-react'
import { DIET_FILTER_LABELS, type DietFilter, type Recipe } from '../../types'
import { onlyDietLabel, recipeFitsDiet } from '../../lib/diet'
import { useMyDiet } from '../settings/useMyDiet'
import { nominalDuration } from '../../lib/recipeValidation'
import { recentlyPlanned, searchRecipes } from '../../lib/recipeSearch'
import { DietBadge } from '../recipes/DietBadge'
import { chipClass } from '../../components/ui/Chip'
import { RecipeImage } from '../recipes/RecipeImage'
import { byCoverage, FROM_STOCK_PERCENT, recipeCoverage, type StockCoverage } from '../../lib/pantry'
import { usePantryIndex } from '../pantry/usePantryIndex'
import { StockPercent } from '../pantry/StockPercent'

interface Props {
  recipes: Recipe[]
  lastPlanned: Map<string, string>
  selectedId: string
  onSelect: (recipe: Recipe) => void
  onCreate: (name: string) => void
  /** Gericht ohne Rezept eintragen. */
  onFreeEntry?: (name: string) => void
  /** Zusätzlicher, abwählbarer Filter (z. B. „Nur Vorspeisen“). */
  filter?: { label: string; test: (recipe: Recipe) => boolean }
}

function RecipeOption({ recipe, selected, coverage, onSelect }: { recipe: Recipe; selected: boolean; coverage?: StockCoverage; onSelect: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${
          selected ? 'border-green-700 bg-green-50' : 'border-stone-200 bg-white hover:border-green-700'
        }`}
      >
        <RecipeImage recipe={recipe} decorative className="size-12 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-snug">{recipe.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <DietBadge diet={recipe.baseDiet} />
            <StockPercent coverage={coverage} />
            {recipe.steps.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden /> {nominalDuration(recipe)} Min.
              </span>
            )}
            {recipe.usablePrepBases.length > 0 && (
              <span className="inline-flex items-center gap-1 text-sky-700">
                <Blocks className="size-3.5" aria-hidden /> Baukasten
              </span>
            )}
          </span>
        </span>
        {selected && <Check className="size-5 shrink-0 text-green-800" aria-hidden />}
      </button>
    </li>
  )
}

/** Durchsuchbare Rezeptauswahl für den Planer, mit „Zuletzt geplant“ und Schnell-Anlage. */
export function RecipePicker({ recipes, lastPlanned, selectedId, onSelect, onCreate, onFreeEntry, filter }: Props) {
  const [query, setQuery] = useState('')
  // Startet mit dem persönlichen Vorfilter, bis hier etwas anderes gewählt wird
  const [pickedDiet, setDiet] = useState<DietFilter>()
  const myDiet = useMyDiet()
  const diet = pickedDiet ?? myDiet ?? 'all'
  const [filterOn, setFilterOn] = useState(true)
  const [fromStock, setFromStock] = useState(false)
  const pantry = usePantryIndex()
  const coverages = useMemo(() => new Map(recipes.map((r) => [r.id, recipeCoverage(r, pantry)])), [recipes, pantry])
  const pool = useMemo(() => {
    const stocked = (r: Recipe) =>
      (coverages.get(r.id)?.percent ?? 0) >= FROM_STOCK_PERCENT || r.usablePrepBases.some((b) => pantry.stockedPrepIds.has(b.prepItemId))
    // Kochbasen isst man nicht allein, sie werden mitgekocht.
    return recipes.filter((r) => r.kind !== 'base' && recipeFitsDiet(r, diet) && (!filter || !filterOn || filter.test(r)) && (!fromStock || stocked(r)))
  }, [recipes, diet, filter, filterOn, fromStock, coverages, pantry])
  const results = useMemo(() => searchRecipes(pool, query, lastPlanned), [pool, query, lastPlanned])
  const searching = query.trim() !== ''
  // Mit „Aus Vorrat“: meiste aus Vorrat zuerst, auch in den Suchtreffern
  const byStock = (list: Recipe[]) => (fromStock ? [...list].sort((a, b) => byCoverage(coverages.get(a.id), coverages.get(b.id))) : list)
  const recent = searching || fromStock ? [] : recentlyPlanned(pool, lastPlanned)
  const rest = byStock(searching ? results : [...pool].sort((a, b) => a.name.localeCompare(b.name, 'de')))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, Zutat oder Tag"
            aria-label="Rezept suchen"
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-9 pr-10 outline-none focus:border-green-700 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Suche leeren"
              onClick={() => setQuery('')}
              className="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-stone-500"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
        <div className="flex rounded-xl bg-stone-200 p-1 text-sm" role="group" aria-label="Basis filtern">
          {(['all', 'vegetarian', 'vegan'] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={diet === d}
              onClick={() => setDiet(d)}
              className={`rounded-lg px-3 py-1.5 font-medium ${diet === d ? 'bg-white shadow-sm' : 'text-stone-600'}`}
            >
              {d === 'all' ? 'Alle' : DIET_FILTER_LABELS[d]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={fromStock} onClick={() => setFromStock((on) => !on)} className={chipClass(fromStock)}>
          {fromStock ? <Check className="size-4" aria-hidden /> : <Package className="size-4" aria-hidden />}
          Aus Vorrat
        </button>
        {filter && (
          <button type="button" aria-pressed={filterOn} onClick={() => setFilterOn((on) => !on)} className={chipClass(filterOn)}>
            {filterOn && <Check className="size-4" aria-hidden />}
            {filter.label}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onCreate(query)}
        className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-dashed border-green-700/50 px-3 text-left text-sm font-medium text-green-800 hover:bg-green-50"
      >
        <Plus className="size-4 shrink-0" />
        {searching ? <span>Neues Rezept „{query.trim()}“ anlegen</span> : <span>Neues Rezept anlegen</span>}
      </button>
      {onFreeEntry && (
        <button
          type="button"
          onClick={() => onFreeEntry(query)}
          className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-50"
        >
          <PencilLine className="size-4 shrink-0" />
          {searching ? <span>„{query.trim()}“ nur eintragen (ohne Rezept)</span> : <span>Gericht ohne Rezept eintragen</span>}
        </button>
      )}

      {recent.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
            <History className="size-3.5" aria-hidden /> Zuletzt geplant
          </p>
          <ul className="space-y-1.5" aria-label="Zuletzt geplant">
            {recent.map((r) => (
              <RecipeOption key={r.id} recipe={r} selected={r.id === selectedId} coverage={coverages.get(r.id)} onSelect={() => onSelect(r)} />
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-1.5">
        {!searching && recent.length > 0 && <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Alle Rezepte</p>}
        {rest.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500">
            {searching ? 'Kein Rezept gefunden.' : (filter && filterOn) || fromStock || diet !== 'all' ? 'Keine passenden Rezepte.' : 'Noch keine Rezepte.'}
            {fromStock && ' Tipp: Im Vorrat unter „Kühlschrank“ antippen, was da ist.'}
            {diet !== 'all' && ` Gerade gefiltert: ${onlyDietLabel(diet).toLowerCase()}. Mit „Alle“ oben siehst du jedes Rezept.`}
            {filter && filterOn && ` Tipp: „${filter.label}“ abwählen, um alle Gerichte zu sehen.`}
          </p>
        ) : (
          <ul className="space-y-1.5" aria-label={searching ? 'Suchergebnisse' : 'Alle Rezepte'}>
            {rest.map((r) => (
              <RecipeOption key={r.id} recipe={r} selected={r.id === selectedId} coverage={coverages.get(r.id)} onSelect={() => onSelect(r)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
