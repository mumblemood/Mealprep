import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, CalendarPlus, CalendarRange, ChefHat, Dices, Lightbulb, Minus, Plus, Save, Share2, ShoppingCart } from 'lucide-react'
import { db, saveCombo } from '../../db'
import { addShoppingTexts } from '../../db/shoppingExtras'
import { Button } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { Field, TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import { DIET_FILTER_LABELS, FOCUS_LABELS, FORMAT_LABELS, MEAL_SLOT_LABELS, SLOT_LABELS, SLOTS, type Focus, type Slot } from '../../types'
import {
  batchSplit,
  blocksForSlot,
  catalogForDiet,
  comboDiet,
  comboCost,
  comboNutrition,
  flavorMatch,
  isComplete,
  matchForPicks,
  pickedBlocks,
  randomPicks,
  rankForFocus,
} from '../../lib/combo'
import { comboCookPlan } from '../../lib/comboCook'
import { encodeCombo } from '../../lib/comboShare'
import { comboShoppingLines } from '../../lib/comboShopping'
import { formatLongDay } from '../../lib/week'
import { PlanComboSheet } from './PlanComboSheet'
import { navigate } from '../../lib/useHashRoute'
import { MatchBadge } from './MatchBadge'
import { Confetti } from './Confetti'
import { CuisineBackdrop, fusionTagline } from './cuisineTheme'
import { PlatePreview } from './PlatePreview'
import { SlotCarousel, type CarouselCard } from './SlotCarousel'
import { SwapSheet } from './SwapSheet'
import { useBlockRecipes } from './useBlockRecipes'
import { useBlockCatalog } from './useBlockCatalog'
import { BlockEditor, type BlockEditorValue } from './BlockEditor'
import { emptyBlockDraft } from '../../lib/customBlocks'
import type { ComboDraft } from './useComboDraft'
import { shareCombo } from './share'
import { SCROLL_ROW, useDragScroll } from '../../components/ui/useDragScroll'
import { useFeatures } from '../settings/useFeatures'
import { blockInPantry, catalogFromStock, comboCoverage, rollPool } from '../../lib/pantry'
import { usePantryIndex } from '../pantry/usePantryIndex'
import { StockPercent } from '../pantry/StockPercent'


interface Props {
  draft: ComboDraft
  setDraft: (u: Partial<ComboDraft> | ((d: ComboDraft) => ComboDraft)) => void
}

function haptic() {
  navigator.vibrate?.(8)
}

export function BuilderView({ draft, setDraft }: Props) {
  const C = useBlockCatalog()
  const { effects, comboBook } = useFeatures()
  const focusRow = useDragScroll<HTMLDivElement>()
  const [swapSlot, setSwapSlot] = useState<Slot | null>(null)
  const [editing, setEditing] = useState<BlockEditorValue | null>(null)
  const [saving, setSaving] = useState(false)
  const [batchOpen, setBatchOpen] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [notice, setNotice] = useState<{ text: string; link?: { label: string; go: () => void } } | null>(null)
  /** Hinweis unter „Zufallsteller“, wenn Schalter und Vorrat nicht alles hergeben. */
  const [rollHint, setRollHint] = useState<(Pick<ComboDraft, 'picks' | 'diet' | 'fromStock'> & { text: string }) | null>(null)
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const blockRecipes = useBlockRecipes()
  const pantry = usePantryIndex()
  const inStock = useMemo(() => new Set(C.filter((b) => blockInPantry(b, pantry)).map((b) => b.id)), [C, pantry])
  const diet = draft.diet ?? 'all'
  // Erst Ernährung, dann „Aus Vorrat“: je Slot nur Vorhandenes (Slots ohne Treffer bleiben vollständig)
  const pool = useMemo(() => {
    const allowed = catalogForDiet(C, diet)
    return draft.fromStock ? catalogFromStock(allowed, pantry) : allowed
  }, [C, pantry, diet, draft.fromStock])

  // Hinweis nur zeigen, solange Teller und Schalter noch dem Wurf entsprechen
  const hint = rollHint && rollHint.picks === draft.picks && rollHint.diet === draft.diet && rollHint.fromStock === draft.fromStock ? rollHint.text : null

  const blocks = pickedBlocks(draft.picks, C)
  const stockShare = comboCoverage(blocks, pantry)
  const plateDiet = blocks.length ? comboDiet(blocks) : 'all'
  const match = flavorMatch(blocks, draft.spice)
  const nutrition = comboNutrition(blocks, draft.focus)
  const cost = comboCost(blocks, draft.focus)
  const complete = isComplete(draft.picks, C)
  const plan = complete ? comboCookPlan(blocks, draft.servings, draft.focus) : null
  const format = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
  const dishName = blocks.filter((b) => b.slot !== 'finish').map((b) => b.name).join(' · ')

  const cards = (slot: Slot): CarouselCard[] => {
    // Gewählter Baustein bleibt sichtbar, auch wenn er nicht zum Filter passt (z. B. aus dem Rezeptbuch).
    const visible = blocksForSlot(C, slot).filter((b) => pool.includes(b) || b.id === draft.picks[slot])
    // Vorhandenes zuerst, innerhalb davon nach Fokus
    const byFocus = rankForFocus(visible, draft.focus)
    const ranked = [...byFocus].sort((a, b) => Number(inStock.has(b.id)) - Number(inStock.has(a.id)))
    return ranked.map((block) => ({
      block,
      score: matchForPicks({ ...draft.picks, [slot]: block.id }, C, draft.spice).score,
      top: draft.focus !== 'balanced' && block === byFocus[0],
      inStock: inStock.has(block.id),
      recipeId: blockRecipes.get(block.id),
    }))
  }

  const select = (slot: Slot, id: string | undefined) => {
    haptic()
    setDraft((d) => {
      const picks = { ...d.picks }
      if (id) picks[slot] = id
      else delete picks[slot]
      return { ...d, picks }
    })
  }

  const roll = () => {
    haptic()
    const { catalog, missingSlots } = rollPool(C, { diet, stock: draft.fromStock ? pantry : undefined })
    const picks = randomPicks(catalog, draft.spice, { avoid: draft.picks })
    const unchanged = SLOTS.every((s) => picks[s] === draft.picks[s])
    // Unveränderter Teller behält Name und Verknüpfung zum Rezeptbuch
    if (!unchanged) setDraft({ picks, savedId: undefined, savedName: undefined })
    const hints = [
      unchanged && 'Mit deinen Filtern kam wieder derselbe Teller heraus.',
      missingSlots.length > 0 && `Nicht im Vorrat: ${missingSlots.map((s) => SLOT_LABELS[s]).join(', ')} – dort frei gewürfelt.`,
    ].filter(Boolean)
    setRollHint(hints.length ? { text: hints.join(' '), picks: unchanged ? draft.picks : picks, diet: draft.diet, fromStock: draft.fromStock } : null)
    setNotice(null)
  }

  const share = async () => {
    const result = await shareCombo(draft, draft.savedName ?? `${match.label}-${FORMAT_LABELS[format]}`)
    setNotice({ text: result })
  }

  // Zutaten direkt als eigene Artikel auf die Einkaufsliste – ohne Speichern oder Einplanen
  const addToCart = async () => {
    const lines = comboShoppingLines(draft, draft.savedName ?? dishName, C, prepItems)
    if (lines.length === 0) {
      setNotice({ text: 'Alles da – die Bausteine liegen schon im Vorrat.' })
      return
    }
    await addShoppingTexts(lines.join('\n'))
    setNotice({ text: `${lines.length} Zutaten stehen auf der Einkaufsliste.`, link: { label: 'Zur Einkaufsliste', go: () => navigate('shopping') } })
  }

  return (
    <div className="space-y-6">
      {/* Teller + Match */}
      <section className="relative overflow-hidden rounded-3xl bg-white p-4 ring-1 ring-inset ring-chalk-300">
        {effects && <CuisineBackdrop match={match} />}
        {effects && <Confetti match={match} />}
        <div className="relative flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-6">
          <PlatePreview blocks={blocks} format={format} className="size-56 shrink-0 sm:size-60" />
          <div className="flex w-full min-w-0 flex-col items-center gap-2 text-center sm:items-start sm:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">
              {draft.savedName ?? 'Dein Teller'} · {FORMAT_LABELS[format]}
              {plateDiet !== 'all' && <> · <span className="text-olive-700">{DIET_FILTER_LABELS[plateDiet]}</span></>}
            </p>
            <h2 className="font-display text-2xl leading-tight sm:text-3xl">
              {blocks.length ? dishName : 'Leerer Teller'}
            </h2>
            <StockPercent coverage={stockShare} />
            {effects && <MatchBadge match={match} />}
            {effects && match.score > 0 && <p key={match.label} className="animate-rise font-display text-base italic text-olive-700">{fusionTagline(match)}</p>}
            <button
              type="button"
              onClick={roll}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-terra px-5 text-sm font-semibold text-white shadow-sm transition-transform hover:bg-terra-600 active:scale-95"
            >
              <Dices className="size-5" aria-hidden /> Zufallsteller
            </button>
            {hint && <p role="status" className="text-sm text-olive-700">{hint}</p>}
            {match.warnings.length > 0 && (
              <ul className="mt-1 w-full space-y-1.5 text-left text-sm">
                {match.warnings.map((w) => (
                  <li key={w.text} className={`flex gap-2 rounded-xl px-3 py-2 backdrop-blur ${w.severity === 'conflict' ? 'bg-terra-50/90 text-terra-600' : 'bg-white/75 text-olive-700'}`}>
                    {w.severity === 'conflict' ? <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />}
                    <span>{w.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Portionen, Fokus */}
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2" aria-label="Portionen">
          <span className="text-sm font-medium text-olive-500">Portionen</span>
          <button type="button" aria-label="Weniger Portionen" onClick={() => setDraft((d) => ({ ...d, servings: Math.max(1, d.servings - 1) }))} className="flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-inset ring-chalk-300">
            <Minus className="size-4" />
          </button>
          <span className="w-6 text-center text-lg font-semibold tabular-nums">{draft.servings}</span>
          <button type="button" aria-label="Mehr Portionen" onClick={() => setDraft((d) => ({ ...d, servings: Math.min(12, d.servings + 1) }))} className="flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-inset ring-chalk-300">
            <Plus className="size-4" />
          </button>
        </div>
        <div ref={focusRow} className={`${SCROLL_ROW} -mx-4 flex w-[calc(100%+2rem)] gap-2 px-4`} role="radiogroup" aria-label="Ziel-Fokus">
          {(Object.keys(FOCUS_LABELS) as Focus[]).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={draft.focus === f} className={chipClass(draft.focus === f)} onClick={() => setDraft({ focus: f })}>
              {FOCUS_LABELS[f]}
            </button>
          ))}
        </div>
      </section>

      {/* Slots */}
      <div className="space-y-5">
        {SLOTS.map((slot) => (
          <SlotCarousel
            key={slot}
            slot={slot}
            cards={cards(slot)}
            selectedId={draft.picks[slot]}
            servings={draft.servings}
            optional={slot === 'finish'}
            onSelect={(id) => select(slot, id)}
            onSwap={() => setSwapSlot(slot)}
            onCreate={() => setEditing(emptyBlockDraft(slot))}
            onEdit={(block) => setEditing(block)}
          />
        ))}
      </div>

      {/* Nährwerte */}
      <section aria-label="Nährwerte pro Portion" className="rounded-3xl bg-olive p-4 text-chalk">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-lg">Pro Portion</h3>
          <span className="text-sm tabular-nums opacity-80">
            {cost.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
            {plan && ` · ${plan.totalMinutes} Min.`}
          </span>
        </div>
        <dl className="grid grid-cols-5 gap-2 text-center">
          {(
            [
              ['kcal', nutrition.kcal, ''],
              ['Protein', nutrition.protein, 'g'],
              ['Kohlenh.', nutrition.carbs, 'g'],
              ['Fett', nutrition.fat, 'g'],
              ['Ballastst.', nutrition.fiber, 'g'],
            ] as const
          ).map(([label, value, unit]) => (
            <div key={label}>
              <dd className="text-lg font-semibold tabular-nums">
                {Math.round(value)}
                <span className="text-xs font-normal">{unit}</span>
              </dd>
              <dt className="text-[11px] opacity-75">{label}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* Aktionen */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Button className="col-span-2 sm:col-span-1" disabled={!complete} onClick={() => navigate('build', 'cook', encodeCombo(draft))}>
          <ChefHat className="size-4" aria-hidden /> Kochen
        </Button>
        <Button variant="secondary" disabled={!complete} onClick={() => setPlanning(true)}>
          <CalendarPlus className="size-4" aria-hidden /> Einplanen
        </Button>
        <Button variant="secondary" disabled={!complete} onClick={() => void addToCart()}>
          <ShoppingCart className="size-4" aria-hidden /> Einkaufsliste
        </Button>
        {comboBook && (
          <Button variant="secondary" disabled={!complete} onClick={() => setSaving(true)}>
            <Save className="size-4" aria-hidden /> Speichern
          </Button>
        )}
        <Button variant="secondary" disabled={!complete} onClick={() => void share()}>
          <Share2 className="size-4" aria-hidden /> Teilen
        </Button>
        <Button variant="secondary" className={comboBook ? 'col-span-2 sm:col-span-1' : ''} disabled={!complete} onClick={() => setBatchOpen(true)}>
          <CalendarRange className="size-4" aria-hidden /> 3-Tage-Split
        </Button>
      </section>
      {!complete && <p className="text-center text-sm text-olive-500">Zum Kochen und Einplanen fehlen noch: {missingLabel(draft.picks)}.</p>}
      {notice && (
        <p role="status" className="rounded-xl bg-citrus-50 px-3 py-2 text-center text-sm">
          {notice.text}
          {notice.link && (
            <>
              {' '}
              <button type="button" className="min-h-11 font-semibold text-terra underline underline-offset-2" onClick={notice.link.go}>
                {notice.link.label}
              </button>
            </>
          )}
        </p>
      )}

      {editing && (
        <BlockEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(block) => {
            // Neuer Baustein kommt direkt auf den Teller
            if (!editing.id) select(block.slot, block.id)
          }}
        />
      )}
      {swapSlot && (
        <SwapSheet
          slot={swapSlot}
          picks={draft.picks}
          spice={draft.spice}
          catalog={C}
          diet={diet}
          onClose={() => setSwapSlot(null)}
          onPick={(id) => {
            select(swapSlot, id)
            setSwapSlot(null)
          }}
        />
      )}
      {saving && (
        <SaveSheet
          draft={draft}
          suggestion={draft.savedName ?? `${match.label}-${FORMAT_LABELS[format]}`}
          onClose={() => setSaving(false)}
          onSaved={(id, name) => {
            setDraft({ savedId: id, savedName: name })
            setSaving(false)
            setNotice({ text: `„${name}“ liegt im Rezeptbuch.` })
          }}
        />
      )}
      {planning && (
        <PlanComboSheet
          draft={draft}
          suggestion={draft.savedName ?? dishName}
          onClose={() => setPlanning(false)}
          onPlanned={(date, slot) => {
            setPlanning(false)
            setNotice({
              text: `Eingeplant für ${formatLongDay(date)}, ${MEAL_SLOT_LABELS[slot]}.`,
              link: { label: 'Zum Wochenplan', go: () => navigate('planner', date) },
            })
          }}
        />
      )}
      {batchOpen && <BatchSheet draft={draft} onClose={() => setBatchOpen(false)} />}
    </div>
  )
}

function missingLabel(picks: ComboDraft['picks']): string {
  const names = { base: 'Basis', protein: 'Protein', veg: 'Gemüse', sauce: 'Sauce' } as const
  return (Object.keys(names) as (keyof typeof names)[]).filter((s) => !picks[s]).map((s) => names[s]).join(', ')
}

function SaveSheet({ draft, suggestion, onClose, onSaved }: { draft: ComboDraft; suggestion: string; onClose: () => void; onSaved: (id: string, name: string) => void }) {
  const [name, setName] = useState(suggestion)
  const [asNew, setAsNew] = useState(!draft.savedId)
  const submit = async () => {
    const saved = await saveCombo(db, {
      ...(draft.savedId && !asNew ? { id: draft.savedId } : {}),
      name,
      picks: draft.picks,
      servings: draft.servings,
      spice: draft.spice,
      focus: draft.focus,
    })
    onSaved(saved.id, saved.name)
  }
  return (
    <Sheet title="Ins Rezeptbuch" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2">
          {['Dienstags-Bowl', '5-Minuten-Lunch', 'Meal-Prep-Klassiker'].map((s) => (
            <button key={s} type="button" className={chipClass(name === s, 'sm')} onClick={() => setName(s)}>
              {s}
            </button>
          ))}
        </div>
        {draft.savedId && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-terra" checked={asNew} onChange={(e) => setAsNew(e.target.checked)} />
            Als neue Kombi speichern (statt „{draft.savedName}“ zu überschreiben)
          </label>
        )}
        <Button type="submit" className="w-full">
          <Save className="size-4" aria-hidden /> Speichern
        </Button>
      </form>
    </Sheet>
  )
}

function BatchSheet({ draft, onClose }: { draft: ComboDraft; onClose: () => void }) {
  const C = useBlockCatalog()
  const days = batchSplit(draft.picks, C)
  const protein = C.find((b) => b.id === draft.picks.protein)
  const sauce = C.find((b) => b.id === draft.picks.sauce)
  return (
    <Sheet title="Einmal kochen, 3 Tage essen" onClose={onClose}>
      <p className="mb-3 text-sm text-olive-700">
        Koche {protein?.name ?? 'das Protein'} und {sauce?.name ?? 'die Sauce'} gleich für {draft.servings * 3} Portionen. An jedem Tag wechselt nur die Basis.
      </p>
      <ol className="space-y-3">
        {days.map((d) => {
          const blocks = pickedBlocks(d.picks, C)
          const fmt = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
          return (
            <li key={d.day} className="flex items-center gap-3 rounded-2xl bg-chalk p-2 ring-1 ring-inset ring-chalk-300">
              <PlatePreview blocks={blocks} format={fmt} className="size-20 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">Tag {d.day}</p>
                <p className="font-display text-lg leading-tight">{d.title}</p>
                <p className="text-xs text-olive-700">{d.note}</p>
              </div>
              <Button variant="ghost" className="shrink-0 px-2" onClick={() => navigate('build', 'c', encodeCombo({ ...draft, picks: d.picks }))}>
                Öffnen
              </Button>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
