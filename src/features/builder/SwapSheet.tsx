import { useState } from 'react'
import { Sheet } from '../../components/ui/Sheet'
import { chipClass } from '../../components/ui/Chip'
import { SLOT_LABELS, ALLERGEN_LABELS, DIET_FILTER_LABELS, type ComboPicks, type DietFilter, type Slot, type SpiceLevel } from '../../types'
import { BlockArt } from './blockArt'
import { SWAP_LABELS, fitsDiet, swapOptions, type Catalog, type SwapCriterion } from '../../lib/combo'

const euro = (x: number) => x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', signDisplay: 'always' })

/** 1-Tap-Swap: Alternativen für einen Slot nach Kriterium. */
export function SwapSheet({
  slot,
  picks,
  spice,
  catalog,
  diet = 'all',
  onPick,
  onClose,
}: {
  slot: Slot
  picks: ComboPicks
  spice: SpiceLevel
  catalog: Catalog
  /** Schnellfilter der Bauküche: nur passende Alternativen zeigen. */
  diet?: DietFilter
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [criterion, setCriterion] = useState<SwapCriterion>('match')
  const options = swapOptions(picks, slot, criterion, catalog, spice).filter((o) => fitsDiet(o.block, diet))
  const current = catalog.find((b) => b.id === picks[slot])
  return (
    <Sheet title={`${SLOT_LABELS[slot]} tauschen`} onClose={onClose}>
      {current && (
        <p className="mb-3 text-sm text-olive-500">
          Statt {current.name}:{diet !== 'all' && ` nur ${DIET_FILTER_LABELS[diet].toLowerCase()}e Alternativen.`}
        </p>
      )}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Kriterium">
        {(Object.keys(SWAP_LABELS) as SwapCriterion[]).map((c) => (
          <button key={c} type="button" role="tab" aria-selected={criterion === c} className={chipClass(criterion === c)} onClick={() => setCriterion(c)}>
            {SWAP_LABELS[c]}
          </button>
        ))}
      </div>
      {options.length === 0 && <p className="py-6 text-center text-sm text-olive-500">Keine Alternative für dieses Kriterium.</p>}
      <ul className="divide-y divide-chalk-300">
        {options.map((o) => (
          <li key={o.block.id}>
            <button type="button" onClick={() => onPick(o.block.id)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-chalk">
              <BlockArt block={o.block} className="size-12 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base">{o.block.name}</span>
                <span className="block truncate text-xs text-olive-500">
                  {o.block.allergens.length ? o.block.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ') : 'ohne Hauptallergene'} · {euro(o.costDelta)}
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${o.delta >= 0 ? 'bg-citrus/70' : 'bg-terra-50 text-terra-600'}`}>
                {o.score} % <span className="font-normal">({o.delta >= 0 ? '+' : ''}{o.delta})</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
