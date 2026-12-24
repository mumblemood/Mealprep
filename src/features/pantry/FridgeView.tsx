import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlarmClock, Check, Plus, Radar, X } from 'lucide-react'
import { clearPantry, db, setPantry, togglePantry } from '../../db'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { TextInput } from '../../components/ui/Field'
import { SLOT_LABELS } from '../../types'
import { catalogForDiet, fridgeSuggestions, fridgeTagOptions, pickedBlocks, tagsFromStock } from '../../lib/combo'
import { encodeCombo } from '../../lib/comboShare'
import { recipesByPrepItem } from '../../lib/baukasten'
import { radarStock, urgentRadarTags, type RadarStockItem } from '../../lib/fridgeStock'
import { COMMON_PANTRY, pantryMatchKey, tidyPantryName } from '../../lib/pantry'
import { parseSpiceInput } from '../../lib/spices'
import { navigate } from '../../lib/useHashRoute'
import { daysText } from '../vault/stockUi'
import { MatchBadge } from '../builder/MatchBadge'
import { PlatePreview } from '../builder/PlatePreview'
import { useBlockCatalog } from '../builder/useBlockCatalog'
import { useComboDraft } from '../builder/useComboDraft'
import { useFeatures } from '../settings/useFeatures'
import { useMyDiet } from '../settings/useMyDiet'
import { draftDiet, recipesForDiet } from '../../lib/diet'

/** Alte, nur lokal gemerkte Radar-Auswahl der Bauküche (vor der „Ist da“-Liste). */
const LEGACY_RADAR_KEY = 'baukueche.fridge'

/** Übernimmt die alte Radar-Auswahl einmalig in die synchronisierte „Ist da“-Liste. */
function useLegacyRadarImport() {
  useEffect(() => {
    let tags: string[] = []
    try {
      tags = JSON.parse(localStorage.getItem(LEGACY_RADAR_KEY) ?? '[]') as string[]
    } catch {
      // kaputter Eintrag → verwerfen
    }
    localStorage.removeItem(LEGACY_RADAR_KEY)
    if (Array.isArray(tags) && tags.length) void setPantry(tags.filter((t) => typeof t === 'string'), true)
  }, [])
}

/**
 * Vorrat → Kühlschrank: antippen, was da ist (ohne Menge). Zählt überall als
 * vorhanden – für „aus Vorrat“ in Rezepten, Bauküche und Planer. Dazu der Bestand
 * aus den Einlagerungen und Teller-Vorschläge der Bauküche.
 */
export function FridgeView() {
  useLegacyRadarImport()
  const C = useBlockCatalog()
  const [draft] = useComboDraft()
  const { builder, fridgeRadar } = useFeatures()
  const myDiet = useMyDiet()
  const diet = draftDiet(draft, myDiet)
  const [custom, setCustom] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)

  const pantry = useLiveQuery(() => db.pantry.toArray(), [], [])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const batches = useLiveQuery(() => db.stockBatches.toArray(), [], [])
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [])

  const present = useMemo(() => pantry.filter((p) => !p.deletedAt), [pantry])
  const presentKeys = useMemo(() => new Set(present.map((p) => pantryMatchKey(p.name))), [present])
  const stock = useMemo(() => radarStock(batches, new Map(prepItems.map((p) => [p.id, p])), C), [batches, prepItems, C])
  const recipesFor = useMemo(() => recipesByPrepItem(recipesForDiet(recipes, myDiet ?? 'all')), [recipes, myDiet])

  // Vorschläge zum Antippen: häufige Lebensmittel, Bauküche-Stichworte und alles schon Angetippte
  const options = useMemo(() => {
    const byKey = new Map<string, string>()
    for (const n of [...COMMON_PANTRY, ...fridgeTagOptions(C).map(tidyPantryName), ...present.map((p) => p.name)]) {
      const key = pantryMatchKey(n)
      if (key && !byKey.has(key)) byKey.set(key, n)
    }
    // Angetippte Schreibweise gewinnt, damit Abwählen denselben Eintrag trifft
    for (const p of present) byKey.set(pantryMatchKey(p.name), p.name)
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'de'))
  }, [C, present])

  const tags = useMemo(() => {
    const urgent = urgentRadarTags(stock)
    if (urgentOnly && urgent.length) return urgent
    return [...new Set([...tagsFromStock(present.map((p) => p.name), C), ...stock.flatMap((s) => s.tags)])]
  }, [present, stock, C, urgentOnly])
  const urgentCount = useMemo(() => urgentRadarTags(stock).length, [stock])
  const showSuggestions = builder && fridgeRadar
  const suggestions = useMemo(
    () => (showSuggestions ? fridgeSuggestions(tags, catalogForDiet(C, diet), draft.spice) : []),
    [showSuggestions, tags, C, diet, draft.spice],
  )

  return (
    <div className="space-y-5">
      <header>
        <h2 className="font-display text-2xl leading-tight">Was ist da?</h2>
        <p className="text-sm text-olive-700">
          Einfach antippen, was du da hast – ohne Menge. Das zählt überall als „aus Vorrat“. Für Menge, MHD und Lagerort lagerst du unter „Lebensmittel“ ein.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" aria-label="Lebensmittel antippen">
        {options.map((name) => {
          const on = presentKeys.has(pantryMatchKey(name))
          return (
            <button key={name} type="button" aria-pressed={on} className={chipClass(on)} onClick={() => void togglePantry(name)}>
              {on && <Check className="size-4" aria-hidden />}
              {name}
            </button>
          )
        })}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void setPantry(parseSpiceInput(custom), true)
          setCustom('')
        }}
      >
        <TextInput placeholder="Anderes, z. B. Zucchini, Quark" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Weiteres Lebensmittel" />
        <Button type="submit" variant="secondary" disabled={!custom.trim()}>
          <Plus className="size-4" aria-hidden /> Dazu
        </Button>
      </form>
      {present.length > 0 && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm text-olive-700">
          <span>{present.length} angetippt</span>
          <Button variant="ghost" onClick={() => void clearPantry()}>
            <X className="size-4" aria-hidden /> Alle abwählen
          </Button>
        </p>
      )}

      {stock.length > 0 && <StockList stock={stock} recipesFor={recipesFor} />}

      {showSuggestions && (
        <section aria-labelledby="radar-vorschlaege" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="radar-vorschlaege" className="font-display text-xl">
              Teller aus der Bauküche
            </h3>
            {urgentCount > 0 && (
              <button type="button" aria-pressed={urgentOnly} className={chipClass(urgentOnly)} onClick={() => setUrgentOnly(!urgentOnly)}>
                <AlarmClock className="size-4" aria-hidden /> Nur was bald abläuft
              </button>
            )}
          </div>
          {suggestions.length === 0 ? (
            <p className="flex items-center gap-2 rounded-2xl bg-white p-4 text-olive-500 ring-1 ring-inset ring-chalk-300">
              <Radar className="size-5" aria-hidden /> Tippe oben an, was da ist – dann baut die Bauküche daraus Teller.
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
                    <Button className="mt-3 w-full" onClick={() => navigate('build', 'c', encodeCombo({ ...draft, picks: s.picks }))}>
                      In der Bauküche öffnen
                    </Button>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      )}
    </div>
  )
}

const STATUS_CLASS: Record<RadarStockItem['shelf']['status'], string> = {
  expired: 'bg-terra-50 text-terra-600',
  useSoon: 'bg-amber-100 text-amber-800',
  fresh: 'bg-sage text-olive-700',
}

/** Eingelagertes zählt automatisch als vorhanden – bald Ablaufendes zuerst. */
function StockList({ stock, recipesFor }: { stock: RadarStockItem[]; recipesFor: ReadonlyMap<string, { id: string; name: string }[]> }) {
  const [all, setAll] = useState(false)
  const shown = all ? stock : stock.slice(0, 5)
  return (
    <section aria-labelledby="radar-stock" className="space-y-2 rounded-3xl bg-white p-3 ring-1 ring-inset ring-chalk-300">
      <h3 id="radar-stock" className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">
        Eingelagert – zählt automatisch
      </h3>
      <ul className="divide-y divide-chalk-200">
        {shown.map((s) => {
          const forRecipes = s.shelf.status === 'fresh' ? [] : (recipesFor.get(s.item.id) ?? []).slice(0, 3)
          return (
            <li key={s.item.id} className="py-1.5">
              <div className="flex min-h-11 items-center gap-3 px-1">
                <span className="min-w-0 flex-1 font-medium leading-snug">{s.item.name}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[s.shelf.status]}`}>{daysText(s.shelf.daysLeft)}</span>
              </div>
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
