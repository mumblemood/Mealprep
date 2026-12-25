import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Blocks, Clock, Copy, Plus, Shuffle, SlidersHorizontal, AlertTriangle, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { deleteRecipe, importRecipes, listPrepItems, listRecipes } from '../../db/repositories'
import { nominalDuration, parseRecipeImport } from '../../lib/recipeValidation'
import { RECIPE_FILE_ACCEPT, isRecipeTextFile } from '../../lib/recipeLinkImport'
import { navigate } from '../../lib/useHashRoute'
import { findDuplicateRecipes, preferredDuplicate } from '../../lib/recipeDuplicates'
import { descriptionWithoutSource, recipeSource } from '../../lib/recipeSource'
import {
  QUICK_FACET_KEYS,
  buildFacets,
  cuisinePreviews,
  filterRecipes,
  rankedCuisines,
  suggestFacets,
  type FilterContext,
  type Facet,
} from '../../lib/recipeFilter'
import { cuisinesOf, tagDef } from '../../lib/recipeTags'
import { SORT_LABELS, matchesKinds, type SortMode } from '../../lib/recipeKind'
import type { RecipeKind } from '../../types'
import { useEntryState } from '../../lib/useEntryState'
import { AddRecipeSheet } from './AddRecipeSheet'
import { DietBadge } from './DietBadge'
import { SHARED_TEXT_KEY } from './RecipeLinkImport'
import { RecipeImage } from './RecipeImage'
import { ActiveFilters } from './library/ActiveFilters'
import { CuisineRail } from './library/CuisineRail'
import { FacetChip } from './library/FacetChip'
import { FavoriteButton } from './library/FavoriteButton'
import { FilterPanel } from './library/FilterPanel'
import { LibrarySearch } from './library/LibrarySearch'
import { useLibraryFilter } from './library/useLibraryFilter'
import { recipeCoverage } from '../../lib/pantry'
import { usePantryIndex } from '../pantry/usePantryIndex'
import { StockPercent } from '../pantry/StockPercent'
import { SCROLL_ROW, useDragScroll } from '../../components/ui/useDragScroll'
import { listedKinds, visibleRecipeKinds } from '../../lib/features'
import { useFeatures } from '../settings/useFeatures'
import { useMyDiet } from '../settings/useMyDiet'
import { DietPrefilterChip } from '../../components/DietPrefilterChip'
import { onlyDietLabel, recipesForDiet } from '../../lib/diet'

const PAGE = 60

const KIND_NOUNS: Record<RecipeKind, [string, string]> = {
  dish: ['Gericht', 'Gerichte'],
  component: ['Baustein', 'Bausteine'],
  base: ['Kochbasis', 'Kochbasen'],
  platter: ['Tafel', 'Tafeln'],
}

/** Vier Typen passen am Handy nicht nebeneinander. */
const KIND_GRID: Record<number, string> = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }

export function RecipeList() {
  const quickRow = useDragScroll<HTMLDivElement>()
  const recipes = useLiveQuery(() => listRecipes(), [])
  const prepItems = useLiveQuery(() => listPrepItems(), [])
  const { query, active, kind: storedKind, sort, seed, setQuery, toggle, pick, clear, setKind, setSort, reshuffle, dietOff, toggleDiet } = useLibraryFilter()
  const { componentRecipes, platters } = useFeatures()
  const kindOptions = visibleRecipeKinds({ componentRecipes, platters })
  // Ausgeblendete Rezepttypen stehen bei den Gerichten
  const kind = kindOptions.includes(storedKind) ? storedKind : 'dish'
  const kinds = useMemo(() => listedKinds(kind, { componentRecipes, platters }), [kind, componentRecipes, platters])
  const [panelOpen, setPanelOpen] = useState(false)
  // Beim Zurück aus einem Rezept wieder so wie verlassen
  const [dupOpen, setDupOpen] = useEntryState('dup', false)
  const [addOpen, setAddOpen] = useState(false)
  const [shown, setShown] = useEntryState('shown', PAGE)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  // Persönlicher Vorfilter: alles Weitere (Zähler, Küchen, Vorschläge) rechnet nur mit passenden Rezepten
  const myDiet = useMyDiet()
  const diet = myDiet === undefined || myDiet === dietOff ? 'all' : myDiet
  const all = useMemo(() => recipesForDiet(recipes ?? [], diet), [recipes, diet])
  const pantry = usePantryIndex()
  const coverages = useMemo(() => new Map(all.map((r) => [r.id, recipeCoverage(r, pantry)])), [all, pantry])
  const ctx = useMemo<FilterContext>(
    () => ({
      stock: new Map((prepItems ?? []).map((p) => [p.id, p.portionsAvailable])),
      coverage: new Map([...coverages].flatMap(([id, c]) => (c ? [[id, c.percent] as const] : []))),
    }),
    [prepItems, coverages],
  )
  const facets = useMemo(() => buildFacets(all), [all])
  const kindTotals = useMemo(() => {
    const n: Record<RecipeKind, number> = { dish: 0, component: 0, base: 0, platter: 0 }
    for (const k of Object.keys(n) as RecipeKind[]) {
      const listed = listedKinds(k, { componentRecipes, platters })
      n[k] = all.filter((r) => matchesKinds(r, listed)).length
    }
    return n
  }, [all, componentRecipes, platters])
  const totals = useMemo(() => filterRecipes(all, facets, [], '', ctx, { kind: kinds }).counts, [all, facets, ctx, kinds])
  const { recipes: visible, counts } = useMemo(
    () => filterRecipes(all, facets, active, query, ctx, { kind: kinds, sort, seed }),
    [all, facets, active, query, ctx, kinds, sort, seed],
  )
  const cuisines = useMemo(() => rankedCuisines(facets, totals).filter((f) => (totals.get(f.key) ?? 0) > 0 || active.includes(f.key)), [facets, totals, active])
  const previews = useMemo(() => cuisinePreviews(all), [all])
  const suggestions = useMemo(() => suggestFacets(query, facets, counts, active), [query, facets, counts, active])
  // Was der Vorfilter schon garantiert, braucht keinen eigenen Schnellfilter
  const impliedByDiet: readonly string[] = diet === 'all' ? [] : diet === 'vegan' ? ['tag:Vegetarisch', 'diaet:vegan'] : ['tag:Vegetarisch']
  const quick = QUICK_FACET_KEYS.filter((k) => !impliedByDiet.includes(k) || active.includes(k)).map((k) => facets.find((f) => f.key === k)).filter((f): f is Facet => f !== undefined)
  const panelActive = active.filter((k) => !k.startsWith('tag:') || tagDef(k.slice(4))?.group !== 'kueche').filter((k) => !(QUICK_FACET_KEYS as readonly string[]).includes(k)).length
  const loading = recipes === undefined || myDiet === undefined
  const resetPaging = () => setShown(PAGE)
  const onToggle = (key: string) => {
    toggle(key)
    resetPaging()
  }
  const clearCuisines = () => {
    for (const c of cuisines) if (active.includes(c.key)) toggle(c.key)
    resetPaging()
  }
  const duplicates = useMemo(() => findDuplicateRecipes(recipes ?? []), [recipes])

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    if (isRecipeTextFile(file.name, text)) {
      // Markdown/Text: wie eingefügter Text lesen und als Entwurf zum Prüfen öffnen
      sessionStorage.setItem(SHARED_TEXT_KEY, text)
      return navigate('recipes', 'paste')
    }
    const { recipes: parsed, errors, images } = parseRecipeImport(text)
    const plan = await importRecipes(parsed, undefined, images)
    const imported = plan.save.length - plan.imagesAdded
    const parts = [`${imported} ${imported === 1 ? 'Rezept' : 'Rezepte'} importiert.`]
    if (plan.imagesAdded) parts.push(`${plan.imagesAdded} vorhandene Rezepte haben ein Bild bekommen.`)
    if (plan.skipped.length) parts.push(`${plan.skipped.length} Dubletten übersprungen: ${plan.skipped.join(', ')}.`)
    if (plan.keptDeleted.length) parts.push(`${plan.keptDeleted.length} in der App gelöschte Rezepte bleiben gelöscht.`)
    if (errors.length) parts.push(`${errors.length} fehlerhaft: ${errors.join(' | ')}`)
    setMessage({ kind: errors.length ? 'error' : 'ok', text: parts.join(' ') })
  }

  return (
    <section>
      <PageHeader
        subtitle={`${all.length} Rezepte`}
        actions={
          <>
            {duplicates.length > 0 && (
              <button
                type="button"
                onClick={() => setDupOpen(!dupOpen)}
                aria-expanded={dupOpen}
                aria-label={`${duplicates.length} mögliche Dubletten anzeigen`}
                title="Mögliche Dubletten"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-sm font-medium text-amber-700 hover:bg-amber-50"
              >
                <AlertTriangle className="size-5" aria-hidden />
                {duplicates.length}
              </button>
            )}
            <Button onClick={() => setAddOpen(true)} aria-label="Rezept hinzufügen" title="Rezept hinzufügen">
              <Plus className="size-5" aria-hidden />
            </Button>
          </>
        }
      />
      {addOpen && <AddRecipeSheet onClose={() => setAddOpen(false)} onImportFile={() => fileInput.current?.click()} />}
      <input ref={fileInput} type="file" accept={RECIPE_FILE_ACCEPT} hidden onChange={(e) => void onImport(e)} />

      {message && (
        <p
          role="status"
          className={`mb-3 rounded-xl p-3 text-sm ${message.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}
        >
          {message.text}
        </p>
      )}

      {duplicates.length > 0 && dupOpen && (
        <div role="note" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 pt-2 font-medium">
              <Copy className="size-4" aria-hidden /> {duplicates.length === 1 ? 'Ein Rezept ist' : `${duplicates.length} Rezepte sind`} doppelt vorhanden:
            </p>
            <button type="button" aria-label="Dubletten ausblenden" onClick={() => setDupOpen(false)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-amber-100">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <p className="mt-0.5 text-amber-900">Gleicher Name oder gleiche Quelle. Behalte eins (Vorschlag markiert) und lösche die anderen.</p>
          <ul className="mt-2 space-y-2">
            {duplicates.map((group) => {
              const keep = preferredDuplicate(group)
              return (
                <li key={group[0]?.id}>
                  <ul className="space-y-1">
                    {group.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <button type="button" className="min-h-11 text-left underline underline-offset-2" onClick={() => navigate('recipes', r.id)}>
                          {r.name}
                        </button>
                        <span className="text-xs text-amber-800">{recipeSource(r)?.name ?? 'ohne Quelle'}</span>
                        {r.id === keep?.id ? (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">behalten</span>
                        ) : (
                          <button
                            type="button"
                            className="min-h-11 rounded-full px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                            onClick={() => {
                              if (window.confirm(`„${r.name}“ (${recipeSource(r)?.name ?? 'ohne Quelle'}) löschen?`)) void deleteRecipe(r.id)
                            }}
                          >
                            Löschen
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {kindOptions.length > 1 && (
        <div role="group" aria-label="Rezepttyp" className={`mb-3 grid gap-1 rounded-2xl bg-chalk-200 p-1 ${KIND_GRID[kindOptions.length] ?? ''}`}>
          {(
            [
              ['dish', '🍽️', 'Gerichte'],
              ['component', '🧱', 'Bausteine'],
              ['base', '🫙', 'Kochbasen'],
              ['platter', '🫕', 'Tafeln'],
            ] as const
          ).filter(([k]) => kindOptions.includes(k)).map(([k, emoji, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k)
                resetPaging()
              }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-medium transition-colors ${
                kind === k ? 'bg-white text-olive shadow-sm' : 'text-olive-700 hover:text-olive'
              }`}
            >
              <span aria-hidden>{emoji}</span> {label}
              <span className="text-xs tabular-nums text-olive-500">{kindTotals[k]}</span>
            </button>
          ))}
        </div>
      )}

      <LibrarySearch
        query={query}
        onQuery={(q) => {
          setQuery(q)
          resetPaging()
        }}
        suggestions={suggestions}
        counts={counts}
        onPick={(k) => {
          pick(k)
          resetPaging()
        }}
      />

      <CuisineRail cuisines={cuisines} previews={previews} counts={counts} active={active} onToggle={onToggle} onClear={clearCuisines} />

      <div className="-mx-4 mb-3">
        <div ref={quickRow} className={`${SCROLL_ROW} flex gap-2 px-4 py-0.5`}>
          {myDiet && (
            <DietPrefilterChip
              diet={myDiet}
              active={diet !== 'all'}
              onToggle={() => {
                toggleDiet(myDiet)
                resetPaging()
              }}
            />
          )}
          {quick.map((f) => (
            <FacetChip key={f.key} facet={f} count={counts.get(f.key) ?? 0} active={active.includes(f.key)} onToggle={() => onToggle(f.key)} />
          ))}
          <button type="button" aria-expanded={panelOpen} onClick={() => setPanelOpen((o) => !o)} className={chipClass(panelOpen)}>
            <SlidersHorizontal className="size-4" aria-hidden /> Alle Filter
            {panelActive > 0 && <span className="rounded-full bg-terra px-1.5 text-xs text-white">{panelActive}</span>}
          </button>
        </div>
      </div>

      {panelOpen && (
        <div className="mb-3">
          <FilterPanel facets={facets} counts={counts} totals={totals} active={active} onToggle={onToggle} />
        </div>
      )}

      <ActiveFilters
        facets={facets}
        active={active}
        onRemove={onToggle}
        onClear={() => {
          clear()
          resetPaging()
        }}
      />

      {!loading && (
        <div className="mb-2 flex items-center justify-between gap-2 text-sm">
          <p className="text-olive-700">
            {visible.length} {kinds.length > 1 ? (visible.length === 1 ? 'Rezept' : 'Rezepte') : KIND_NOUNS[kind][visible.length === 1 ? 0 : 1]}
          </p>
          <div className="flex items-center gap-1">
            <label className="sr-only" htmlFor="rezept-sortierung">Sortierung</label>
            <select
              id="rezept-sortierung"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortMode)
                resetPaging()
              }}
              className="min-h-11 rounded-full bg-white px-3 text-sm font-medium text-olive ring-1 ring-inset ring-chalk-300"
            >
              {(Object.keys(SORT_LABELS) as SortMode[]).map((m) => (
                <option key={m} value={m}>{SORT_LABELS[m]}</option>
              ))}
            </select>
            {sort === 'random' && (
              <button
                type="button"
                onClick={() => {
                  reshuffle()
                  resetPaging()
                }}
                aria-label="Neu mischen"
                title="Neu mischen"
                className="grid size-11 place-items-center rounded-full bg-white text-olive ring-1 ring-inset ring-chalk-300 hover:bg-chalk-200"
              >
                <Shuffle className="size-5" aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-stone-500">Lade …</p>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-inset ring-chalk-300">
          <p className="font-display text-xl">{kindTotals[kind] === 0 && kind === 'platter' ? 'Noch keine Tafel' : 'Nichts gefunden'}</p>
          <p className="mt-1 text-sm text-olive-700">
            {kindTotals[kind] === 0 && kind === 'platter'
              ? 'Eine Tafel ist ein gemeinsames Essen aus Bausteinen und einzelnen Zutaten, z. B. Raclette, Fondue oder Tapas. Leg ein Rezept an und wähle als Typ „Tafel“.'
              : 'Diese Kombination hat keine Treffer. Entferne einen Filter oder suche nach etwas anderem.'}
            {diet !== 'all' && ` Tipp: „${onlyDietLabel(diet)}“ oben abwählen, um alle Rezepte zu sehen.`}
          </p>
          {(active.length > 0 || query) && (
            <Button variant="secondary" className="mt-3" onClick={() => { clear(); resetPaging() }}>
              Filter zurücksetzen
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {visible.slice(0, shown).map((r) => {
              const kitchens = cuisinesOf(r)
              return (
                <li key={r.id} className="relative">
                  <button
                    type="button"
                    onClick={() => navigate('recipes', r.id)}
                    className="flex h-full w-full flex-col overflow-hidden rounded-3xl bg-white text-left ring-1 ring-inset ring-chalk-300 transition-shadow hover:ring-olive-500"
                  >
                    <RecipeImage recipe={r} decorative className="aspect-[2/1] w-full" />
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      {kitchens.length > 0 && (
                        <p className="text-xs font-medium uppercase tracking-wide text-terra-600">
                          {kitchens.map((k) => `${tagDef(k)?.emoji ?? ''} ${k}`).join(' · ')}
                        </p>
                      )}
                      <h3 className="font-display text-lg leading-snug">{r.name}</h3>
                      <p className="line-clamp-2 text-sm text-olive-700">{descriptionWithoutSource(r)}</p>
                      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-olive-700">
                        <DietBadge diet={r.baseDiet} tags={r.tags} />
                        <StockPercent coverage={coverages.get(r.id)} />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" aria-hidden /> {nominalDuration(r)} Min.
                        </span>
                        {r.usablePrepBases.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-sky-700">
                            <Blocks className="size-3.5" aria-hidden /> Baukasten
                          </span>
                        )}
                        {r.optionalAddons.length > 0 && <span>+ {r.optionalAddons.map((a) => a.name).join(', ')}</span>}
                      </div>
                    </div>
                  </button>
                  <FavoriteButton recipe={r} className="absolute right-2 top-2" />
                </li>
              )
            })}
          </ul>
          {visible.length > shown && (
            <div className="mt-4 text-center">
              <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
                Weitere {Math.min(PAGE, visible.length - shown)} von {visible.length - shown} anzeigen
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
