import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChefHat, Clock, Download, Plus, Search, Snowflake, Upload } from 'lucide-react'
import type { BaseDiet } from '../../types'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { importRecipes, listRecipes } from '../../db/repositories'
import { downloadJson } from '../../lib/download'
import { nominalDuration, parseRecipeImport } from '../../lib/recipeValidation'
import { navigate } from '../../lib/useHashRoute'
import { toISODate } from '../../lib/dates'
import { DietBadge } from './DietBadge'

type DietFilter = 'all' | BaseDiet

export function RecipeList() {
  const recipes = useLiveQuery(() => listRecipes(), [])
  const [query, setQuery] = useState('')
  const [diet, setDiet] = useState<DietFilter>('all')
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (recipes ?? []).filter(
      (r) =>
        (diet === 'all' || r.baseDiet === diet) &&
        (!q || r.name.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q))),
    )
  }, [recipes, query, diet])

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const { recipes: parsed, errors } = parseRecipeImport(await file.text())
    if (parsed.length) await importRecipes(parsed)
    setMessage(
      errors.length
        ? { kind: 'error', text: `${parsed.length} importiert, ${errors.length} übersprungen: ${errors.join(' | ')}` }
        : { kind: 'ok', text: `${parsed.length} ${parsed.length === 1 ? 'Rezept' : 'Rezepte'} importiert.` },
    )
  }

  const onExport = () => {
    if (!recipes?.length) return
    downloadJson(`mealmatrix-rezepte-${toISODate(new Date())}.json`, { app: 'mealmatrix', recipes })
  }

  return (
    <section>
      <PageHeader
        title="Rezepte"
        subtitle={`${recipes?.length ?? 0} Rezepte`}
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

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rezept oder Tag suchen"
            aria-label="Rezepte durchsuchen"
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 outline-none focus:border-green-700"
          />
        </label>
        <div className="flex rounded-xl bg-stone-200 p-1 text-sm">
          {(['all', 'vegetarian', 'vegan'] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={diet === d}
              onClick={() => setDiet(d)}
              className={`rounded-lg px-3 py-1.5 font-medium ${diet === d ? 'bg-white shadow-sm' : 'text-stone-600'}`}
            >
              {d === 'all' ? 'Alle' : d === 'vegan' ? 'Vegan' : 'Vegetarisch'}
            </button>
          ))}
        </div>
      </div>

      {recipes === undefined ? (
        <p className="text-stone-500">Lade …</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">Keine Rezepte gefunden.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => navigate('recipes', r.id)}
                className="flex h-full w-full flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm hover:border-green-700"
              >
                <div className="flex items-start gap-2">
                  <ChefHat className="mt-0.5 size-5 shrink-0 text-green-800" aria-hidden />
                  <h3 className="font-semibold leading-snug">{r.name}</h3>
                </div>
                <p className="line-clamp-2 text-sm text-stone-600">{r.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-stone-600">
                  <DietBadge diet={r.baseDiet} />
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" aria-hidden /> {nominalDuration(r)} Min.
                  </span>
                  {r.usablePrepBases.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-sky-700">
                      <Snowflake className="size-3.5" aria-hidden /> Pre-Prep
                    </span>
                  )}
                  {r.optionalAddons.length > 0 && <span>+ {r.optionalAddons.map((a) => a.name).join(', ')}</span>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
