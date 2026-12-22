import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, EyeOff, Pencil, RotateCcw, Snowflake, Undo2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { db } from '../../db'
import {
  clearShoppingChecks,
  editShoppingItem,
  listAllMeals,
  listPrepItems,
  listRecipes,
  resetShoppingItem,
  setShoppingChecked,
  setShoppingItemRemoved,
} from '../../db/repositories'
import { pushChanges } from '../../db/sync'
import { addDays, parseISODate, toISODate } from '../../lib/dates'
import { buildShoppingList, displayQuantity } from '../../lib/shoppingList'
import { applyShoppingEdits } from '../../lib/shoppingEdits'
import type { ShoppingCheck, ShoppingListItem } from '../../types'
import { ShoppingItemEditor } from './ShoppingItemEditor'
import { useBlockCatalog } from '../builder/useBlockCatalog'
import { navigate } from '../../lib/useHashRoute'
import { chipClass } from '../../components/ui/Chip'
import { formatRange, startOfWeek, weekDates } from '../../lib/week'
import { formatAmount } from '../recipes/listUtils'
import { useCourseShares } from '../settings/useCourseShares'
import { ShoppingExtras } from './ShoppingExtras'
import { SCROLL_ROW, useDragScroll } from '../../components/ui/useDragScroll'

const ISO = /^\d{4}-\d{2}-\d{2}$/

export function ShoppingList({ params }: { params: string[] }) {
  const presetRow = useDragScroll<HTMLDivElement>()
  const now = new Date()
  const today = toISODate(now)
  const catalog = useBlockCatalog()
  const courseShares = useCourseShares()
  const thisWeek = weekDates(startOfWeek(now))
  const nextWeek = weekDates(startOfWeek(addDays(now, 7)))
  const from = params[0] && ISO.test(params[0]) ? params[0] : thisWeek[0]!
  const to = params[1] && ISO.test(params[1]) && params[1] >= from ? params[1] : toISODate(addDays(parseISODate(from), 6))

  const recipes = useLiveQuery(() => listRecipes(), [])
  const prepList = useLiveQuery(() => listPrepItems(), [])
  const meals = useLiveQuery(() => listAllMeals(), [])
  const checks = useLiveQuery(() => db.shoppingChecks.toArray(), [])

  const [editing, setEditing] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [undoKeys, setUndoKeys] = useState<string[] | null>(null)

  // Rückgängig-Hinweis nach 10 s ausblenden
  useEffect(() => {
    if (!undoKeys) return
    const t = setTimeout(() => setUndoKeys(null), 10_000)
    return () => clearTimeout(t)
  }, [undoKeys])

  const computed = useMemo(() => {
    if (!recipes || !prepList || !meals) return null
    return buildShoppingList({
      meals,
      recipes: new Map(recipes.map((r) => [r.id, r])),
      prepItems: new Map(prepList.map((p) => [p.id, p])),
      from,
      to,
      today,
      catalog,
      courseShares,
    })
  }, [recipes, prepList, meals, from, to, today, catalog, courseShares])

  // Bearbeitungen von Hand (Name, Menge, entfernt) auf die berechnete Liste anwenden
  const list = useMemo(() => {
    if (!computed || !checks) return null
    return { ...computed, ...applyShoppingEdits(computed.byCategory, checks) }
  }, [computed, checks])

  const checked = useMemo(() => new Set((checks ?? []).filter((c) => c.checked).map((c) => c.id)), [checks])

  if (!list) return <p className="text-stone-500">Lade …</p>

  const doneCount = list.items.filter((i) => checked.has(i.key)).length
  const presets = [
    { label: 'Diese Woche', from: thisWeek[0]!, to: thisWeek[6]! },
    { label: 'Ab heute 7 Tage', from: today, to: toISODate(addDays(now, 6)) },
    { label: 'Nächste Woche', from: nextWeek[0]!, to: nextWeek[6]! },
  ]

  const toggle = async (key: string) => {
    const check = await setShoppingChecked(key, !checked.has(key))
    pushChanges({ shoppingChecks: [check] })
  }
  const sync = (check: ShoppingCheck) => pushChanges({ shoppingChecks: [check] })
  const saveEdit = async (item: ShoppingListItem, d: { name: string; amount?: number; unit: string }) => {
    setEditing(null)
    const base = item.original ?? item
    // Unveränderte Werte nicht als Bearbeitung speichern
    if (d.name === base.name && d.amount === base.amount && d.unit === base.unit) return sync(await resetShoppingItem(item.key))
    sync(
      await editShoppingItem(item.key, {
        name: d.name,
        amount: d.amount ?? base.amount,
        unit: d.amount !== undefined ? d.unit : base.unit,
      }),
    )
  }
  const resetEdit = async (key: string) => {
    setEditing(null)
    sync(await resetShoppingItem(key))
  }
  const remove = async (key: string, removed: boolean) => {
    setEditing(null)
    sync(await setShoppingItemRemoved(key, removed))
  }
  // Zurücksetzen in zwei Schritten (Bestätigen) und danach kurz rückgängig machbar
  const reset = async () => {
    setConfirmReset(false)
    const keys = list.items.filter((i) => checked.has(i.key)).map((i) => i.key)
    const cleared = await clearShoppingChecks(keys)
    pushChanges({ shoppingChecks: cleared })
    setUndoKeys(keys)
  }
  const undoReset = async () => {
    if (!undoKeys) return
    const restored = await Promise.all(undoKeys.map((k) => setShoppingChecked(k, true)))
    pushChanges({ shoppingChecks: restored })
    setUndoKeys(null)
  }

  return (
    <section>
      <PageHeader
        title="Einkaufsliste"
        subtitle={`${formatRange(from, to)} · ${list.mealCount} ${list.mealCount === 1 ? 'Mahlzeit' : 'Mahlzeiten'}`}
        actions={
          doneCount > 0 &&
          !confirmReset && (
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="size-4" /> Häkchen zurücksetzen
            </Button>
          )
        }
      />

      {confirmReset && doneCount > 0 && (
        <div role="alertdialog" aria-label="Häkchen zurücksetzen?" className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="mb-2 font-medium text-stone-800">
            {doneCount === 1 ? 'Das Häkchen' : `Alle ${doneCount} Häkchen`} entfernen? Abgehakte Artikel erscheinen dann wieder als offen.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => void reset()}>
              <RotateCcw className="size-4" aria-hidden /> Ja, zurücksetzen
            </Button>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Abbrechen
            </Button>
          </div>
        </div>
      )}

      {undoKeys && (
        <div role="status" className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-stone-800 py-1 pl-4 pr-1 text-sm text-white">
          <span>
            {undoKeys.length} Häkchen zurückgesetzt
          </span>
          <Button variant="ghost" className="text-white hover:bg-white/10" onClick={() => void undoReset()}>
            <Undo2 className="size-4" aria-hidden /> Rückgängig
          </Button>
        </div>
      )}

      <div ref={presetRow} className={`${SCROLL_ROW} -mx-4 mb-3 flex gap-2 px-4 pb-1`}>
        {presets.map((p) => {
          const active = p.from === from && p.to === to
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={active}
              onClick={() => navigate('shopping', p.from, p.to)}
              className={chipClass(active)}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <details className="mb-4 text-sm">
        <summary className="cursor-pointer text-stone-600">Eigener Zeitraum</summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label="Von">
            <TextInput type="date" value={from} onChange={(e) => e.target.value && navigate('shopping', e.target.value, e.target.value > to ? e.target.value : to)} />
          </Field>
          <Field label="Bis">
            <TextInput type="date" value={to} min={from} onChange={(e) => e.target.value && navigate('shopping', from, e.target.value)} />
          </Field>
        </div>
      </details>

      <ShoppingExtras />

      {list.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
          <p>Für diesen Zeitraum ist noch nichts aus dem Wochenplan übernommen.</p>
          <p className="mt-1 text-sm">Tippe im Planer bei einem Gericht auf den Einkaufswagen oder auf „Woche auf die Einkaufsliste“.</p>
          <Button variant="secondary" className="mt-3" onClick={() => navigate('planner', from)}>
            Zum Wochenplaner
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-valuenow={doneCount} aria-valuemax={list.items.length} aria-label="Eingekauft">
            <div className="h-full bg-green-700 transition-all" style={{ width: `${(doneCount / list.items.length) * 100}%` }} />
          </div>
          <div className="space-y-4">
            {list.byCategory.map((group) => {
              const sorted = [...group.items].sort((a, b) => Number(checked.has(a.key)) - Number(checked.has(b.key)))
              return (
                <section key={group.category}>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-stone-500">
                    {group.category} <span className="font-normal">({group.items.filter((i) => !checked.has(i.key)).length})</span>
                  </h3>
                  <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                    {sorted.map((item) => {
                      const isChecked = checked.has(item.key)
                      const q = displayQuantity(item.amount, item.unit)
                      return editing === item.key ? (
                        <li key={item.key}>
                          <ShoppingItemEditor
                            initial={{
                              name: item.name,
                              amount: item.amount,
                              unit: item.unit,
                            }}
                            onCancel={() => setEditing(null)}
                            onSave={(d) => void saveEdit(item, d)}
                            extra={
                              <>
                                {item.original && (
                                  <Button variant="ghost" onClick={() => void resetEdit(item.key)}>
                                    <Undo2 className="size-4" aria-hidden /> Berechnete Menge
                                  </Button>
                                )}
                                <Button variant="danger" onClick={() => void remove(item.key, true)}>
                                  <EyeOff className="size-4" aria-hidden /> Von der Liste nehmen
                                </Button>
                              </>
                            }
                          />
                        </li>
                      ) : (
                        <li key={item.key} className="flex items-center pr-1">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            aria-label={item.name}
                            onClick={() => void toggle(item.key)}
                            className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left active:bg-stone-50"
                          >
                            <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 ${isChecked ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300'}`}>
                              {isChecked && <Check className="size-4" />}
                            </span>
                            <span className={`min-w-0 flex-1 ${isChecked ? 'text-stone-400 line-through' : ''}`}>
                              <span className="block font-medium">{item.name}</span>
                              <span className="block truncate text-xs text-stone-500">
                                {item.original && <span className="font-medium text-olive">angepasst · </span>}
                                {item.sources.join(' · ')}
                              </span>
                            </span>
                            <span className={`shrink-0 tabular-nums ${isChecked ? 'text-stone-400' : 'text-stone-700'}`}>
                              {formatAmount(q.amount)} {q.unit}
                            </span>
                          </button>
                          <IconButton label={`${item.name} bearbeiten`} onClick={() => setEditing(item.key)} className="text-stone-400">
                            <Pencil className="size-4" />
                          </IconButton>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}

      {list.removed.length > 0 && (
        <details className="mt-5 rounded-2xl border border-dashed border-stone-300 bg-white p-3 text-sm">
          <summary className="cursor-pointer font-medium text-stone-600">Von der Liste genommen ({list.removed.length})</summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {list.removed.map((item) => {
              const q = displayQuantity(item.amount, item.unit)
              return (
                <li key={item.key} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-stone-500">
                    {item.name}{' '}
                    <span className="tabular-nums text-stone-400">
                      {formatAmount(q.amount)} {q.unit}
                    </span>
                  </span>
                  <Button variant="ghost" onClick={() => void remove(item.key, false)}>
                    <Undo2 className="size-4" aria-hidden /> Zurückholen
                  </Button>
                </li>
              )
            })}
          </ul>
        </details>
      )}

      {list.coveredByPrep.length > 0 && (
        <section className="mt-5 rounded-2xl border border-dashed border-sky-300 bg-sky-50/60 p-3 text-sm">
          <h3 className="mb-1 flex items-center gap-1.5 font-semibold text-sky-900">
            <Snowflake className="size-4" aria-hidden /> Nicht kaufen – steckt schon im Vorrat
          </h3>
          <ul className="text-stone-600">
            {list.coveredByPrep.map((c, i) => (
              <li key={i}>
                {c.name} <span className="text-stone-400">({c.prepName} · {c.recipeName})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
