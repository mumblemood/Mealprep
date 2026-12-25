import { useId, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { CookIngredientGroup } from '../../lib/cookIngredients'
import { formatQuantity } from '../recipes/listUtils'

interface ChecklistProps {
  groups: CookIngredientGroup[]
  gathered: ReadonlySet<string>
  onToggle: (key: string) => void
}

/** Zutaten zum Abhaken beim Bereitstellen; die ganze Zeile ist antippbar. */
export function IngredientChecklist({ groups, gathered, onToggle }: ChecklistProps) {
  return (
    <div className="space-y-3">
      {groups.map((group, n) => (
        <div key={group.title ?? n}>
          {group.title && <h4 className="text-sm font-semibold text-stone-600">{group.title}</h4>}
          <ul className="divide-y divide-stone-200">
            {group.items.map((item) => {
              const checked = gathered.has(item.key)
              const quantity = formatQuantity(item.amount, item.unit)
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`${item.name}, ${quantity}${item.fromStock ? ', aus dem Vorrat' : ''}`}
                    onClick={() => onToggle(item.key)}
                    className={`flex min-h-12 w-full items-center gap-3 py-2 text-left text-base ${checked ? 'text-stone-500' : ''}`}
                  >
                    <span
                      aria-hidden
                      className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 ${
                        checked ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={checked ? 'line-through' : ''}>{item.name}</span>
                      {item.fromStock && <span className="block text-xs text-sky-700">aus dem Vorrat</span>}
                    </span>
                    <span className="max-w-[45%] shrink-0 text-right font-semibold tabular-nums">{quantity}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

/** Aufklappbare Zutatenliste über den Schritten; klappt zu, sobald alles bereitsteht. */
export function IngredientSection({ portionText, note, ...list }: ChecklistProps & { portionText: string; note?: string }) {
  const [openChoice, setOpenChoice] = useState<boolean | null>(null)
  const titleId = useId()
  const allGathered = list.groups.every((g) => g.items.every((i) => list.gathered.has(i.key)))
  const open = openChoice ?? !allGathered
  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-stone-200 bg-white px-3">
      <button type="button" aria-expanded={open} onClick={() => setOpenChoice(!open)} className="flex min-h-12 w-full items-center gap-2 py-2 text-left">
        <span id={titleId} className="text-lg font-semibold">Zutaten</span>
        <span className="text-sm text-stone-600">{portionText}</span>
        {allGathered && <Check className="size-5 text-green-700" aria-label="alles bereit" />}
        <ChevronDown className={`ml-auto size-5 shrink-0 text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-stone-200 pb-1 pt-1">
          {note && <p className="py-1 text-sm text-stone-500">{note}</p>}
          <IngredientChecklist {...list} />
        </div>
      )}
    </section>
  )
}
