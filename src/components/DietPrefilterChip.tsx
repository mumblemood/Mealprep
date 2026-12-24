import { Check, Leaf } from 'lucide-react'
import type { DietFilter } from '../types'
import { onlyDietLabel } from '../lib/diet'
import { Chip } from './ui/Chip'

/** Persönlicher Ernährungs-Vorfilter als abwählbarer Chip; ohne Vorfilter unsichtbar. */
export function DietPrefilterChip({ diet, active, onToggle }: { diet: DietFilter; active: boolean; onToggle: () => void }) {
  if (diet === 'all') return null
  const Icon = active ? Check : Leaf
  return (
    <Chip active={active} onClick={onToggle}>
      <Icon className="size-4" aria-hidden /> {onlyDietLabel(diet)}
    </Chip>
  )
}
