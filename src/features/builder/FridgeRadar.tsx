import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlarmClock, PackageOpen, Radar, X } from 'lucide-react'
import { db } from '../../db'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { TextInput } from '../../components/ui/Field'
import { SLOT_LABELS, type ComboPicks } from '../../types'
import { catalogForDiet, fridgeSuggestions, fridgeTagOptions, normalizeTag, pickedBlocks } from '../../lib/combo'
import { recipesByPrepItem } from '../../lib/baukasten'
import { radarStock, urgentRadarTags, type RadarStockItem } from '../../lib/fridgeStock'
import { navigate } from '../../lib/useHashRoute'
import { daysText } from '../vault/stockUi'
import { MatchBadge } from './MatchBadge'
import { PlatePreview } from './PlatePreview'
import type { ComboDraft } from './useComboDraft'
import { useBlockCatalog } from './useBlockCatalog'

const KEY = 'baukueche.fridge'
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function loadTags(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Kühlschrank-Radar: vorhandene Reste antippen → passende Kombis mit 1–2 Ergänzungen. */
export function FridgeRadar({ draft, onUse }: { draft: ComboDraft; onUse: (picks: ComboPicks) => void }) {
  const C = useBlockCatalog()
  const [tags, setTagsState] = useState<string[]>(loadTags)
  const [custom, setCustom] = useState('')
  const setTags = (next: string[]) => {
    setTagsState(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }
  const toggle = (t: string) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])

  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const batches = useLiveQuery(() => db.stockBatches.toArray(), [], [])
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [])
  const stock = useMemo(() => radarStock(batches, new Map(prepItems.map((p) => [p.id, p])), C), [batches, prepItems, C])
  const stockTags = useMemo(() => [...new Set(stock.flatMap((s) => s.tags))], [stock])
  const urgentTags = useMemo(() => urgentRadarTags(stock), [stock])
  const recipesFor = useMemo(() => recipesByPrepItem(recipes), [recipes])
  const addTags = (more: readonly string[]) => setTags([...new Set([...tags, ...more])])
  const options = fridgeTagOptions(C)
  const suggestions = useMemo(() => fridgeSuggestions(tags, catalogForDiet(C, draft.diet ?? 'all'), draft.spice), [tags, draft.spice, draft.diet, C])

  return (
    <div className="space-y-5">
      <header>
        <h2 className="font-display text-3xl leading-tight">Was ist im Kühlschrank?</h2>
        <p className="text-olive-700">Tippe an, was weg muss. Die Bauküche baut daraus Gerichte und sagt, was noch fehlt.</p>
      </header>

      {stock.length > 0 && <StockList stock={stock} tags={tags} recipesFor={recipesFor} onAdd={addTags} />}

      <div className="flex flex-wrap gap-2">
        {urgentTags.length > 0 && (
          <Button onClick={() => addTags(urgentTags)}>
            <AlarmClock className="size-4" aria-hidden /> Bald Ablaufendes wählen ({urgentTags.length})
          </Button>
        )}
        {stockTags.length > 0 && (
          <Button variant="secondary" onClick={() => addTags(stockTags)}>
            <PackageOpen className="size-4" aria-hidden /> Alles aus dem Vorrat ({stockTags.length})
          </Button>
        )}
        {tags.length > 0 && (
          <Button variant="ghost" onClick={() => setTags([])}>
            <X className="size-4" aria-hidden /> Leeren
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Zutaten">
        {[...new Set([...options, ...tags])].map((t) => (
          <button key={t} type="button" aria-pressed={tags.includes(t)} className={chipClass(tags.includes(t))} onClick={() => toggle(t)}>
            {capital(t)}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const t = normalizeTag(custom)
          if (t && !tags.includes(t)) setTags([...tags, t])
          setCustom('')
        }}
      >
        <TextInput placeholder="Andere Zutat, z. B. Zucchini" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Weitere Zutat" />
        <Button type="submit" variant="secondary">
          Dazu
        </Button>
      </form>

      {tags.length === 0 ? (
        <p className="flex items-center gap-2 rounded-2xl bg-white p-4 text-olive-500 ring-1 ring-inset ring-chalk-300">
          <Radar className="size-5" aria-hidden /> Noch nichts ausgewählt.
        </p>
      ) : (
        <ol className="space-y-3">
          {suggestions.map((s, n) => {
            const blocks = pickedBlocks(s.picks, C)
            const fmt = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
            const missing = s.missing.filter((b) => b.slot !== 'finish')
            return (
              <li key={n} className="animate-rise rounded-3xl bg-white p-3 ring-1 ring-inset ring-chalk-300">
                <div className="flex items-center gap-3">
                  <PlatePreview blocks={blocks} format={fmt} className="size-24 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <MatchBadge match={s.match} size="sm" />
                    <p className="font-display text-lg leading-tight">{blocks.map((b) => b.name).join(' · ')}</p>
                    <p className="text-sm text-olive-700">
                      <span className="font-medium">Verbraucht:</span> {s.used.map((b) => b.name).join(', ') || '–'}
                    </p>
                    <p className="text-sm text-terra-600">
                      {missing.length === 0 ? 'Alles da!' : `Fehlt: ${missing.map((b) => `${b.name} (${SLOT_LABELS[b.slot]})`).join(', ')}`}
                    </p>
                  </div>
                </div>
                <Button className="mt-3 w-full" onClick={() => onUse(s.picks)}>
                  Im Baukasten öffnen
                </Button>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

const STATUS_CLASS: Record<RadarStockItem['shelf']['status'], string> = {
  expired: 'bg-terra-50 text-terra-600',
  useSoon: 'bg-amber-100 text-amber-800',
  fresh: 'bg-sage text-olive-700',
}

/** Was im Vorrat liegt – bald Ablaufendes zuerst, antippen übernimmt es in den Radar. */
function StockList({
  stock,
  tags,
  recipesFor,
  onAdd,
}: {
  stock: RadarStockItem[]
  tags: readonly string[]
  recipesFor: ReadonlyMap<string, { id: string; name: string }[]>
  onAdd: (tags: readonly string[]) => void
}) {
  const [all, setAll] = useState(false)
  const shown = all ? stock : stock.slice(0, 5)
  return (
    <section aria-labelledby="radar-stock" className="space-y-2 rounded-3xl bg-white p-3 ring-1 ring-inset ring-chalk-300">
      <h3 id="radar-stock" className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">
        Aus deinem Vorrat
      </h3>
      <ul className="divide-y divide-chalk-200">
        {shown.map((s) => {
          const added = s.tags.length > 0 && s.tags.every((t) => tags.includes(t))
          const forRecipes = s.shelf.status === 'fresh' ? [] : (recipesFor.get(s.item.id) ?? []).slice(0, 3)
          return (
            <li key={s.item.id} className="py-1.5">
              <button
                type="button"
                disabled={s.tags.length === 0 || added}
                onClick={() => onAdd(s.tags)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-1 text-left enabled:hover:bg-chalk"
                aria-label={s.tags.length ? `${s.item.name} in den Radar übernehmen` : `${s.item.name} – passt zu keinem Baustein`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug">{s.item.name}</span>
                  <span className="block text-xs text-olive-500">
                    {s.tags.length ? (added ? 'im Radar' : `→ ${s.tags.map(capital).join(', ')}`) : 'passt zu keinem Baustein'}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[s.shelf.status]}`}>{daysText(s.shelf.daysLeft)}</span>
              </button>
              {forRecipes.length > 0 && (
                <p className="flex flex-wrap items-center gap-1 px-1 pt-1 text-xs text-olive-700">
                  Aufbrauchen mit:
                  {forRecipes.map((r) => (
                    <button key={r.id} type="button" onClick={() => navigate('recipes', r.id)} className="min-h-8 rounded-full bg-chalk-200 px-2.5 font-medium hover:bg-chalk-300">
                      {r.name}
                    </button>
                  ))}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {stock.length > 5 && (
        <Button variant="ghost" className="w-full" onClick={() => setAll(!all)}>
          {all ? 'Weniger zeigen' : `Alle ${stock.length} zeigen`}
        </Button>
      )}
    </section>
  )
}
