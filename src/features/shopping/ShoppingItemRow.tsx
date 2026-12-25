import { useState, type ReactNode } from 'react'
import { Check, EyeOff, Pencil, Refrigerator, ShoppingCart, Undo2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { editShoppingItem, resetShoppingItem, setShoppingBuyFor, setShoppingChecked, setShoppingItemRemoved } from '../../db/repositories'
import { pushChanges } from '../../db/sync'
import { displayQuantity } from '../../lib/shoppingList'
import type { AtHomeItem } from '../../lib/shoppingStock'
import type { ShoppingCheck, ShoppingListItem } from '../../types'
import { formatQuantity } from '../recipes/listUtils'
import { ShoppingItemEditor, type ShoppingItemDraft } from './ShoppingItemEditor'

const sync = (check: ShoppingCheck) => pushChanges({ shoppingChecks: [check] })

/** Berechneter Eintrag der Einkaufsliste: abhaken, bearbeiten, von der Liste nehmen. */
export function ShoppingItemRow({
  item,
  checked,
  note,
  action,
  boughtAnyway = false,
  children,
}: {
  item: ShoppingListItem
  checked: boolean
  /** Kleine Zeile unter dem Namen, z. B. die Gerichte. */
  note?: string
  /** Zusätzlicher Knopf neben „Bearbeiten“. */
  action?: ReactNode
  /** Liegt im Vorrat, soll aber gekauft werden – im Bearbeiten-Feld zurücknehmbar. */
  boughtAnyway?: boolean
  /** Aufgeklappter Bereich unter der Zeile. */
  children?: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const q = displayQuantity(item.amount, item.unit)

  const save = async (d: ShoppingItemDraft) => {
    setEditing(false)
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
  const reset = async () => {
    setEditing(false)
    sync(await resetShoppingItem(item.key))
  }
  const remove = async () => {
    setEditing(false)
    sync(await setShoppingItemRemoved(item.key, true))
  }
  const backToAtHome = async () => {
    setEditing(false)
    sync(await setShoppingBuyFor(item.key, undefined))
  }

  if (editing)
    return (
      <li>
        <ShoppingItemEditor
          initial={{ name: item.name, amount: item.amount, unit: item.unit }}
          onCancel={() => setEditing(false)}
          onSave={(d) => void save(d)}
          extra={
            <>
              {item.original && (
                <Button variant="ghost" onClick={() => void reset()}>
                  <Undo2 className="size-4" aria-hidden /> Berechnete Menge
                </Button>
              )}
              {boughtAnyway && (
                <Button variant="ghost" onClick={() => void backToAtHome()}>
                  <Refrigerator className="size-4" aria-hidden /> Ist schon da
                </Button>
              )}
              <Button variant="danger" onClick={() => void remove()}>
                <EyeOff className="size-4" aria-hidden /> Von der Liste nehmen
              </Button>
            </>
          }
        />
      </li>
    )

  return (
    <li>
      <div className="flex items-center pr-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={item.name}
          onClick={async () => sync(await setShoppingChecked(item.key, !checked))}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left active:bg-stone-50"
        >
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 ${checked ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300'}`}>
            {checked && <Check className="size-4" />}
          </span>
          <span className={`min-w-0 flex-1 ${checked ? 'text-stone-400 line-through' : ''}`}>
            <span className="block font-medium">{item.name}</span>
            {(item.original || note) && (
              <span className="block truncate text-xs text-stone-500">
                {item.original && <span className="font-medium text-olive">angepasst{note && ' · '}</span>}
                {note}
              </span>
            )}
          </span>
          <span className={`shrink-0 tabular-nums ${checked ? 'text-stone-400' : 'text-stone-700'}`}>
            {formatQuantity(q.amount, q.unit)}
          </span>
        </button>
        {action}
        <IconButton label={`${item.name} bearbeiten`} onClick={() => setEditing(true)} className="text-stone-400">
          <Pencil className="size-4" />
        </IconButton>
      </div>
      {children}
    </li>
  )
}

/** Eintrag unter „Schon da?“: was gebraucht wird, was im Vorrat liegt und „Doch kaufen“. */
export function AtHomeItemRow({ item, have }: AtHomeItem) {
  const q = displayQuantity(item.amount, item.unit)
  return (
    <li className="flex min-h-14 items-center gap-2 py-1 pl-3 pr-1">
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-stone-700">
          {item.name} <span className="font-normal tabular-nums text-stone-500">{formatQuantity(q.amount, q.unit)}</span>
        </span>
        <span className="block truncate text-xs text-stone-500">Im Vorrat: {have}</span>
      </span>
      <Button
        variant="ghost"
        aria-label={`${item.name} doch kaufen`}
        className="shrink-0"
        onClick={async () => sync(await setShoppingBuyFor(item.key, item.mealIds))}
      >
        <ShoppingCart className="size-4" aria-hidden /> Doch kaufen
      </Button>
    </li>
  )
}

/** Von Hand entfernter Eintrag mit „Zurückholen“. */
export function RemovedItemRow({ item }: { item: ShoppingListItem }) {
  const q = displayQuantity(item.amount, item.unit)
  return (
    <li className="flex items-center gap-2">
      <span className="min-w-0 flex-1 text-stone-500">
        {item.name}{' '}
        <span className="tabular-nums text-stone-400">
          {formatQuantity(q.amount, q.unit)}
        </span>
      </span>
      <Button variant="ghost" onClick={async () => sync(await setShoppingItemRemoved(item.key, false))}>
        <Undo2 className="size-4" aria-hidden /> Zurückholen
      </Button>
    </li>
  )
}
