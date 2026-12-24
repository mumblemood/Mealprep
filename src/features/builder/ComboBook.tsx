import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookHeart, ChefHat, ClipboardCopy, Package, Share2, ShoppingBasket, Trash2 } from 'lucide-react'
import { db, deleteCombo, listSavedCombos } from '../../db'
import { Button, IconButton } from '../../components/ui/Button'
import { FOCUS_LABELS, type SavedCombo } from '../../types'
import { fitsDiet, matchForPicks, pickedBlocks } from '../../lib/combo'
import { comboShoppingList } from '../../lib/comboShopping'
import { encodeCombo } from '../../lib/comboShare'
import { navigate } from '../../lib/useHashRoute'
import { DietPrefilterChip } from '../../components/DietPrefilterChip'
import { useMyDiet } from '../settings/useMyDiet'
import { MatchBadge } from './MatchBadge'
import { PlatePreview } from './PlatePreview'
import { shareCombo } from './share'
import { useBlockCatalog } from './useBlockCatalog'

const fmtQty = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

/** Rezeptbuch: gespeicherte Kombis + gebündelter Einkauf mit Vorrats-Abgleich. */
export function ComboBook() {
  const C = useBlockCatalog()
  const combos = useLiveQuery(() => listSavedCombos(db), [], [] as SavedCombo[])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [], [])
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [notice, setNotice] = useState<string | null>(null)

  const [showAll, setShowAll] = useState(false)
  const diet = useMyDiet() ?? 'all'
  const fitting = combos.filter((c) => pickedBlocks(c.picks, C).every((b) => fitsDiet(b, diet)))
  const shown = showAll ? combos : fitting

  const chosen = combos.filter((c) => selected.has(c.id))
  const shopping = useMemo(() => comboShoppingList(chosen, C, prepItems), [chosen, prepItems, C])

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const copyList = async () => {
    const text = shopping.items.map((i) => `${fmtQty(i.amount)} ${i.unit} ${i.name}${i.inStock ? ' (im Vorrat?)' : ''}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Einkaufsliste kopiert.')
    } catch {
      setNotice('Kopieren nicht möglich.')
    }
  }

  if (combos.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center ring-1 ring-inset ring-chalk-300">
        <BookHeart className="size-10 text-terra" aria-hidden />
        <h2 className="font-display text-2xl">Noch keine Lieblingssets</h2>
        <p className="text-olive-700">Stell im Baukasten eine Kombi zusammen und tippe auf „Speichern“, z. B. als „Dienstags-Bowl“.</p>
        <Button onClick={() => navigate('build')}>Zum Baukasten</Button>
      </div>
    )

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-3xl leading-tight">Rezeptbuch</h2>
        <p className="text-olive-700">Deine Lieblingssets. Hake mehrere an, um für alle gemeinsam einzukaufen.</p>
      </header>
      {diet !== 'all' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <DietPrefilterChip diet={diet} active={!showAll} onToggle={() => setShowAll(!showAll)} />
          {!showAll && combos.length > fitting.length && <p className="text-sm text-olive-700">{combos.length - fitting.length} ausgeblendet</p>}
        </div>
      )}
      <ul className="space-y-3">
        {shown.map((c) => {
          const blocks = pickedBlocks(c.picks, C)
          const fmt = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
          const state = { picks: c.picks, servings: c.servings, spice: c.spice, focus: c.focus }
          return (
            <li key={c.id} className="rounded-3xl bg-white p-3 ring-1 ring-inset ring-chalk-300">
              <div className="flex items-center gap-3">
                <button type="button" aria-label={`${c.name} öffnen`} onClick={() => navigate('build', 'c', encodeCombo(state), c.id)}>
                  <PlatePreview blocks={blocks} format={fmt} className="size-20 shrink-0" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl leading-tight">{c.name}</p>
                  <p className="truncate text-sm text-olive-700">{blocks.map((b) => b.name).join(' · ')}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-olive-500">
                    <MatchBadge match={matchForPicks(c.picks, C, c.spice)} size="sm" />
                    <span>{c.servings} Port.</span>
                    {c.focus !== 'balanced' && <span>{FOCUS_LABELS[c.focus]}</span>}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1 border-t border-chalk-300 pt-2">
                <label className="mr-auto flex min-h-11 items-center gap-2 px-1 text-sm">
                  <input type="checkbox" className="size-5 accent-terra" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                  Einkaufen
                </label>
                <IconButton label="Kochen" onClick={() => navigate('build', 'cook', encodeCombo(state))}>
                  <ChefHat className="size-5" />
                </IconButton>
                <IconButton label="Teilen" onClick={() => void shareCombo(state, c.name).then(setNotice)}>
                  <Share2 className="size-5" />
                </IconButton>
                <IconButton label="Löschen" onClick={() => window.confirm(`„${c.name}“ löschen?`) && void deleteCombo(db, c.id)}>
                  <Trash2 className="size-5" />
                </IconButton>
              </div>
            </li>
          )
        })}
      </ul>
      {notice && (
        <p role="status" className="rounded-xl bg-citrus-50 px-3 py-2 text-center text-sm">
          {notice}
        </p>
      )}

      {chosen.length > 0 && (
        <section className="animate-rise rounded-3xl bg-olive p-4 text-chalk" aria-label="Einkauf">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-xl">
              <ShoppingBasket className="size-5" aria-hidden /> Einkauf für {chosen.length} {chosen.length === 1 ? 'Kombi' : 'Kombis'}
            </h3>
            <IconButton label="Liste kopieren" className="text-chalk hover:bg-white/10" onClick={() => void copyList()}>
              <ClipboardCopy className="size-5" />
            </IconButton>
          </div>
          {shopping.fromPrep.length > 0 && (
            <p className="mb-3 flex gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm">
              <Package className="mt-0.5 size-4 shrink-0" aria-hidden />
              Aus dem Vorrat: {shopping.fromPrep.map((p) => `${p.block.name} (${p.portions} Port.)`).join(', ')}
            </p>
          )}
          <ul className="divide-y divide-white/15">
            {shopping.items.map((i) => (
              <li key={`${i.name}|${i.unit}`} className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                <span>
                  {i.name}
                  {i.inStock && <span className="ml-2 rounded bg-citrus px-1.5 py-0.5 text-xs text-olive">im Vorrat: {i.inStock}</span>}
                </span>
                <span className="shrink-0 tabular-nums opacity-85">
                  {fmtQty(i.amount)} {i.unit}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
