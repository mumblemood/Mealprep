import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Blocks, Clock, Copy, Download, Plus, SlidersHorizontal, Upload } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { importRecipes, listPrepItems, listRecipes } from '../../db/repositories'
import { downloadJson } from '../../lib/download'
import { nominalDuration, parseRecipeImport } from '../../lib/recipeValidation'
import { navigate } from '../../lib/useHashRoute'
import { toISODate } from '../../lib/dates'
import { findDuplicateRecipes } from '../../lib/recipeDuplicates'
import {
  QUICK_FACET_KEYS,
  buildFacets,
  cuisinePreviews,
  filterRecipes,
  rankedCuisines,
  suggestFacets,
  type FilterContext,
} from '../../lib/recipeFilter'
import { cuisinesOf, tagDef } from '../../lib/recipeTags'
import { DietBadge } from './DietBadge'
import { RecipeImage } from './RecipeImage'
import { ActiveFilters } from './library/ActiveFilters'
import { CuisineRail } from './library/CuisineRail'
import { FacetChip } from './library/FacetChip'
import { FavoriteButton } from './library/FavoriteButton'
import { FilterPanel } from './library/FilterPanel'
import { LibrarySearch } from './library/LibrarySearch'
import { useLibraryFilter } from './library/useLibraryFilter'

const PAGE = 60

export function RecipeList() {
  const recipes = useLiveQuery(() => listRecipes(), [])
  const prepItems = useLiveQuery(() => listPrepItems(), [])
  const { query, active, setQuery, toggle, pick, clear } = useLibraryFilter()
  const [panelOpen, setPanelOpen] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const all = useMemo(() => recipes ?? [], [recipes])
  const ctx = useMemo<FilterContext>(() => ({ stock: new Map((prepItems ?? []).map((p) => [p.id, p.portionsAvailable])) }), [prepItems])
  const facets = useMemo(() => buildFacets(all), [all])
  const totals = useMemo(() => filterRecipes(all, facets, [], '', ctx).counts, [all, facets, ctx])
  const { recipes: visible, counts } = useMemo(() => filterRecipes(all, facets, active, query, ctx), [all, facets, active, query, ctx])
  const cuisines = useMemo(() => rankedCuisines(facets, totals).filter((f) => (totals.get(f.key) ?? 0) > 0 || active.includes(f.key)), [facets, totals, active])
  const previews = useMemo(() => cuisinePreviews(all), [all])
  const suggestions = useMemo(() => suggestFacets(query, facets, counts, active), [query, facets, counts, active])
  const quick = facets.filter((f) => (QUICK_FACET_KEYS as readonly string[]).includes(f.key))
  const panelActive = active.filter((k) => !k.startsWith('tag:') || tagDef(k.slice(4))?.group !== 'kueche').filter((k) => !(QUICK_FACET_KEYS as readonly string[]).includes(k)).length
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
    const { recipes: parsed, errors, images } = parseRecipeImport(await file.text())
    const plan = await importRecipes(parsed, undefined, images)
    const imported = plan.save.length - plan.imagesAdded
    const parts = [`${imported} ${imported === 1 ? 'Rezept' : 'Rezepte'} importiert.`]
    if (plan.imagesAdded) parts.push(`${plan.imagesAdded} vorhandene Rezepte haben ein Bild bekommen.`)
    if (plan.skipped.length) parts.push(`${plan.skipped.length} Dubletten übersprungen: ${plan.skipped.join(', ')}.`)
    if (errors.length) parts.push(`${errors.length} fehlerhaft: ${errors.join(' | ')}`)
    setMessage({ kind: errors.length ? 'error' : 'ok', text: parts.join(' ') })
  }

  const onExport = () => {
    if (!recipes?.length) return
    downloadJson(`mealmatrix-rezepte-${toISODate(new Date())}.json`, { app: 'mealmatrix', recipes })
  }

  return (
    <section>
      <PageHeader
        title="Rezepte"
        subtitle={
          visible.length === all.length ? `${all.length} Rezepte` : `${visible.length} von ${all.length} Rezepten`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              <Upload className="size-4" /> Import
            </Button>
            <Button variant="secondary" onClick={onExport} disabled={!recipes?.length}>
              <Download className="size-4" /> Export
            </Button>
            <Button onClick={() => navigate('recipes', 'new')}>
              <Plus className="size-4" /> Rezept
            </Button>
          </>
        }
      />
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void onImport(e)} />

      {message && (
        <p
          role="status"
          className={`mb-3 rounded-xl p-3 text-sm ${message.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}
        >
          {message.text}
        </p>
      )}

      {duplicates.length > 0 && (
        <div role="note" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          <p className="flex items-center gap-1.5 font-medium">
            <Copy className="size-4" aria-hidden /> {duplicates.length === 1 ? 'Ein Rezept ist' : `${duplicates.length} Rezepte sind`} doppelt vorhanden:
          </p>
          <ul className="mt-1 space-y-0.5">
            {duplicates.map((group) => (
              <li key={group[0]?.id}>
                {group[0]?.name} ({group.length}×) –{' '}
                {group.map((r, n) => (
                  <span key={r.id}>
                    {n > 0 && ', '}
                    <button type="button" className="underline underline-offset-2" onClick={() => navigate('recipes', r.id)}>
                      {n + 1}. öffnen
                    </button>
                  </span>
                ))}
              </li>
            ))}
          </ul>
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
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-0.5">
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

      {recipes === undefined ? (
        <p className="text-stone-500">Lade …</p>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-inset ring-chalk-300">
          <p className="font-display text-xl">Nichts gefunden</p>
          <p className="mt-1 text-sm text-olive-700">Diese Kombination hat keine Treffer. Entferne einen Filter oder suche nach etwas anderem.</p>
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
                      <p className="line-clamp-2 text-sm text-olive-700">{r.description}</p>
                      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-olive-700">
                        <DietBadge diet={r.baseDiet} />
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
              <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                Weitere {Math.min(PAGE, visible.length - shown)} von {visible.length - shown} anzeigen
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
