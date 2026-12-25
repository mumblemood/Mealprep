import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ChevronRight, Refrigerator, RotateCcw, Snowflake, Undo2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { db } from '../../db'
import {
  clearShoppingChecks,
  listAllMeals,
  listPrepItems,
  listRecipes,
  setShoppingChecked,
} from '../../db/repositories'
import { pushChanges } from '../../db/sync'
import { addDays, parseISODate, toISODate } from '../../lib/dates'
import { plannedMealName } from '../../lib/planning'
import { buildShoppingList } from '../../lib/shoppingList'
import { applyShoppingEdits } from '../../lib/shoppingEdits'
import { splitAtHome } from '../../lib/shoppingStock'
import { MEAL_SLOT_LABELS, type PlannedMeal } from '../../types'
import { AtHomeItemRow, RemovedItemRow, ShoppingItemRow } from './ShoppingItemRow'
import { useHomeStock } from './useHomeStock'
import { useBlockCatalog } from '../builder/useBlockCatalog'
import { navigate } from '../../lib/useHashRoute'
import { chipClass } from '../../components/ui/Chip'
import { formatDay, formatRange, formatWeekday, startOfWeek, weekDates } from '../../lib/week'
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

  const homeStock = useHomeStock()

  // Eintrag, für den gerade eines von mehreren Gerichten im Plan ausgewählt wird
  const [choosing, setChoosing] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [undoKeys, setUndoKeys] = useState<string[] | null>(null)

  // Rückgängig-Hinweis nach 10 s ausblenden
  useEffect(() => {
    if (!undoKeys) return
    const t = setTimeout(() => setUndoKeys(null), 10_000)
    return () => clearTimeout(t)
  }, [undoKeys])

  const recipeMap = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes])
  const mealMap = useMemo(() => new Map((meals ?? []).map((m) => [m.id, m])), [meals])

  const computed = useMemo(() => {
    if (!recipes || !prepList || !meals) return null
    return buildShoppingList({
      meals,
      recipes: recipeMap,
      prepItems: new Map(prepList.map((p) => [p.id, p])),
      from,
      to,
      today,
      catalog,
      courseShares,
    })
  }, [recipes, recipeMap, prepList, meals, from, to, today, catalog, courseShares])

  // Bearbeitungen von Hand (Name, Menge, entfernt) auf die berechnete Liste anwenden,
  // dann abtrennen, was schon da ist
  const list = useMemo(() => {
    if (!computed || !checks || !homeStock) return null
    const edited = applyShoppingEdits(computed.byCategory, checks)
    const split = splitAtHome(edited.byCategory, checks, homeStock)
    return { ...computed, removed: edited.removed, ...split, items: split.byCategory.flatMap((g) => g.items) }
  }, [computed, checks, homeStock])

  const checked = useMemo(() => new Set((checks ?? []).filter((c) => c.checked).map((c) => c.id)), [checks])

  if (!list) return <p className="text-stone-500">Lade …</p>

  const openMeal = (meal: PlannedMeal) => navigate('planner', meal.date, 'meal', meal.id)

  const doneCount = list.items.filter((i) => checked.has(i.key)).length
  const presets = [
    { label: 'Diese Woche', from: thisWeek[0]!, to: thisWeek[6]! },
    { label: 'Ab heute 7 Tage', from: today, to: toISODate(addDays(now, 6)) },
    { label: 'Nächste Woche', from: nextWeek[0]!, to: nextWeek[6]! },
  ]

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

      {list.items.length === 0 && list.atHome.length > 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">Alles schon da – aus dem Wochenplan fehlt nichts.</p>
      ) : list.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
          <p>Für diesen Zeitraum ist noch nichts aus dem Wochenplan übernommen.</p>
          <p className="mt-1 text-sm">Öffne im Planer ein Gericht und schalte „Zutaten auf die Einkaufsliste“ ein, oder tippe auf „Woche auf die Einkaufsliste“.</p>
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
                      const itemMeals = item.mealIds.flatMap((id) => mealMap.get(id) ?? [])
                      return (
                        <ShoppingItemRow
                          key={item.key}
                          item={item}
                          checked={checked.has(item.key)}
                          boughtAnyway={list.boughtAnyway.has(item.key)}
                          note={item.sources.join(' · ')}
                          action={
                            itemMeals.length > 0 && (
                              <IconButton
                                label={`${item.name} im Plan zeigen`}
                                aria-expanded={itemMeals.length > 1 ? choosing === item.key : undefined}
                                onClick={() => (itemMeals.length === 1 ? openMeal(itemMeals[0]!) : setChoosing(choosing === item.key ? null : item.key))}
                                className="text-stone-400"
                              >
                                <CalendarDays className="size-4" />
                              </IconButton>
                            )
                          }
                        >
                          {choosing === item.key && itemMeals.length > 1 && (
                            <ul className="border-t border-stone-100 bg-stone-50 px-3 py-1" aria-label={`Gerichte mit ${item.name}`}>
                              {itemMeals.map((m) => (
                                <li key={m.id}>
                                  <button type="button" onClick={() => openMeal(m)} className="flex min-h-11 w-full items-center gap-2 text-left text-sm">
                                    <span className="shrink-0 text-stone-500">
                                      {formatWeekday(m.date)} {formatDay(m.date)} · {MEAL_SLOT_LABELS[m.slot]}
                                    </span>
                                    <span className="min-w-0 flex-1 font-medium">{plannedMealName(m, recipeMap) || 'Gericht'}</span>
                                    <ChevronRight className="size-4 shrink-0 text-stone-400" aria-hidden />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </ShoppingItemRow>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}

      {list.atHome.length > 0 && (
        <section aria-labelledby="at-home-title" className="mt-5">
          <h3 id="at-home-title" className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-stone-500">
            <Refrigerator className="size-4" aria-hidden /> Schon da? <span className="font-normal">({list.atHome.length})</span>
          </h3>
          <p className="mb-1.5 text-sm text-stone-500">Steht in deinem Vorrat. Schau kurz nach, ob es reicht.</p>
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-dashed border-stone-300 bg-white">
            {list.atHome.map((a) => (
              <AtHomeItemRow key={a.item.key} {...a} />
            ))}
          </ul>
        </section>
      )}

      {list.removed.length > 0 && (
        <details className="mt-5 rounded-2xl border border-dashed border-stone-300 bg-white p-3 text-sm">
          <summary className="cursor-pointer font-medium text-stone-600">Von der Liste genommen ({list.removed.length})</summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {list.removed.map((item) => (
              <RemovedItemRow key={item.key} item={item} />
            ))}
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
