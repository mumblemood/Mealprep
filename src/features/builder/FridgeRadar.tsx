import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { PackageOpen, Radar, X } from 'lucide-react'
import { db } from '../../db'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { TextInput } from '../../components/ui/Field'
import { BUILDING_BLOCKS } from '../../seed/modules'
import { SLOT_LABELS, type ComboPicks } from '../../types'
import { catalogForDiet, fridgeSuggestions, fridgeTagOptions, normalizeTag, pickedBlocks, tagsFromStock } from '../../lib/combo'
import { MatchBadge } from './MatchBadge'
import { PlatePreview } from './PlatePreview'
import type { ComboDraft } from './useComboDraft'

const C = BUILDING_BLOCKS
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
  const [tags, setTagsState] = useState<string[]>(loadTags)
  const [custom, setCustom] = useState('')
  const setTags = (next: string[]) => {
    setTagsState(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }
  const toggle = (t: string) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])

  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const stockTags = useMemo(
    () => tagsFromStock(prepItems.filter((p) => !p.deletedAt && p.portionsAvailable > 0).map((p) => p.name), C),
    [prepItems],
  )
  const options = fridgeTagOptions(C)
  const suggestions = useMemo(() => fridgeSuggestions(tags, catalogForDiet(C, draft.diet ?? 'all'), draft.spice), [tags, draft.spice, draft.diet])

  return (
    <div className="space-y-5">
      <header>
        <h2 className="font-display text-3xl leading-tight">Was ist im Kühlschrank?</h2>
        <p className="text-olive-700">Tippe an, was weg muss. Die Bauküche baut daraus Gerichte und sagt, was noch fehlt.</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {stockTags.length > 0 && (
          <Button variant="secondary" onClick={() => setTags([...new Set([...tags, ...stockTags])])}>
            <PackageOpen className="size-4" aria-hidden /> Aus dem Vorrat ({stockTags.length})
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
