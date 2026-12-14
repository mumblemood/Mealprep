import { Leaf, Sprout } from 'lucide-react'
import type { BaseDiet } from '../../types'

export function DietBadge({ diet }: { diet: BaseDiet }) {
  const vegan = diet === 'vegan'
  const Icon = vegan ? Sprout : Leaf
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${vegan ? 'bg-lime-100 text-lime-800' : 'bg-emerald-100 text-emerald-800'}`}>
      <Icon className="size-3.5" aria-hidden />
      {vegan ? 'vegan' : 'vegetarisch'}
    </span>
  )
}
