import { useCallback, useEffect } from 'react'
import { BookHeart, Blocks, Package, type LucideIcon } from 'lucide-react'
import { chipClass } from '../../components/ui/Chip'
import { db } from '../../db'
import { decodeCombo } from '../../lib/comboShare'
import { adaptPicksToDiet } from '../../lib/combo'
import type { DietFilter } from '../../types'
import { DietToggle } from './DietToggle'
import { navigate, navigateReplace } from '../../lib/useHashRoute'
import { BuilderView } from './BuilderView'
import { ComboBook } from './ComboBook'
import { ComboCookView } from './ComboCookView'
import { useComboDraft, type ComboDraft } from './useComboDraft'
import { useBlockCatalog, useCustomBlocks } from './useBlockCatalog'
import { useDefaultServings } from '../settings/useDefaultServings'
import { useFeatures } from '../settings/useFeatures'
import { useMyDiet } from '../settings/useMyDiet'

const TABS: { id: '' | 'book'; label: string; icon: LucideIcon }[] = [
  { id: '', label: 'Baukasten', icon: Blocks },
  { id: 'book', label: 'Rezeptbuch', icon: BookHeart },
]

/** Mengen-Anteil aus dem Planer (Teller mit Vorspeise), z. B. `75` → 0,75. */
const parseShare = (percent: string | undefined) => (/^[1-9]\d?$/.test(percent ?? '') ? Number(percent) / 100 : 1)

/**
 * Bauküche-Startscreen. Routen:
 * `#/build` Baukasten · `#/build/c/<code>[/<savedId>]` Kombi laden (Teilen-Link) ·
 * `#/build/cook/<code>[/<Prozent>]` Koch-Modus · `#/build/book`. Der Kühlschrank wohnt im Vorrat
 * (`#/vault/fridge`); alte Links auf `#/build/radar` führen dorthin.
 */
export function BuilderPage({ params }: { params: string[] }) {
  const [draft, setDraft] = useComboDraft()
  const [view = '', code, savedId] = params
  const defaultServings = useDefaultServings()
  const features = useFeatures()
  const tabs = TABS.filter(({ id }) => (id === 'book' ? features.comboBook : true))
  const catalog = useBlockCatalog()
  // Eigene Bausteine erst geladen abwarten, sonst scheitern Links mit eigenen Bausteinen.
  const catalogReady = useCustomBlocks() !== undefined

  // Neue Standard-Portionen aus den Einstellungen übernehmen (einmal je geändertem Wert)
  useEffect(() => {
    if (defaultServings !== undefined && draft.baseServings !== defaultServings) setDraft({ servings: defaultServings, baseServings: defaultServings })
  }, [defaultServings, draft.baseServings, setDraft])

  const setDiet = useCallback(
    (diet: DietFilter, patch: Partial<ComboDraft> = {}) =>
      setDraft((d) => {
        const picks = adaptPicksToDiet(d.picks, catalog, diet, d.spice)
        const changed = JSON.stringify(picks) !== JSON.stringify(d.picks)
        return { ...d, ...patch, diet, picks, ...(changed ? { savedId: undefined, savedName: undefined } : {}) }
      }),
    [catalog, setDraft],
  )

  // Geänderten persönlichen Vorfilter übernehmen (einmal je Änderung); danach gilt der Schalter hier
  const myDiet = useMyDiet()
  useEffect(() => {
    if (view || !catalogReady || myDiet === undefined || (draft.baseDiet ?? 'all') === myDiet) return
    setDiet(myDiet, { baseDiet: myDiet })
  }, [view, catalogReady, myDiet, draft.baseDiet, setDiet])

  // Kühlschrank ist in den Vorrat umgezogen
  useEffect(() => {
    if (view === 'radar') navigateReplace('vault', 'fridge')
  }, [view])

  // Teilen-Link / Rezeptbuch → in den Entwurf übernehmen
  useEffect(() => {
    if (view !== 'c' || !code) return
    const state = decodeCombo(code, catalog)
    if (!state && !catalogReady) return
    if (state) setDraft({ ...state, spice: 1, savedId: undefined, savedName: undefined })
    if (state && savedId) void db.savedCombos.get(savedId).then((c) => c && !c.deletedAt && setDraft({ savedId: c.id, savedName: c.name }))
    // Der Link selbst soll nicht im Verlauf bleiben, sonst führt „Zurück“ gleich wieder hierher
    navigateReplace('build')
  }, [view, code, savedId, setDraft, catalog, catalogReady])

  if (view === 'cook' && code) {
    const state = decodeCombo(code, catalog)
    if (state) return <ComboCookView state={state} share={parseShare(savedId)} />
    if (!catalogReady) return null
  }

  const active = view === 'book' ? view : ''
  return (
    <div className="space-y-5">
      {tabs.length > 1 && (
        <nav
          aria-label="Bauküche"
          className="grid gap-1 rounded-full bg-chalk-200 p-1"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id || 'build'}
              type="button"
              aria-current={active === id ? 'page' : undefined}
              onClick={() => (id ? navigate('build', id) : navigate('build'))}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors ${
                active === id ? 'bg-white text-olive shadow-sm' : 'text-olive-500'
              }`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </nav>
      )}
      {active !== 'book' && (
        <div className="flex flex-wrap gap-2">
          <DietToggle value={draft.diet ?? 'all'} onChange={(d) => setDiet(d)} />
          <button
            type="button"
            aria-pressed={Boolean(draft.fromStock)}
            className={chipClass(Boolean(draft.fromStock))}
            onClick={() => setDraft((d) => ({ ...d, fromStock: !d.fromStock }))}
          >
            <Package className="size-4" aria-hidden /> Aus Vorrat
          </button>
        </div>
      )}
      {active === '' && <BuilderView draft={draft} setDraft={setDraft} />}
      {active === 'book' && <ComboBook />}
    </div>
  )
}
