import { Leaf, Sprout } from 'lucide-react'
import type { BaseDiet } from '../../types'
import { MEAT_ORIGINAL_TAG, VEGETARIAN_TAG } from '../../lib/recipeTags'

/**
 * Ernährungs-Badge. Mit `tags` heißt es bei umgebauten Fleischgerichten
 * „vegetarische Basis“; `hideVegetarianTag` blendet „vegetarisch“ aus, wo der
 * Tag „Vegetarisch“ ohnehin daneben steht.
 */
export function DietBadge({ diet, tags, hideVegetarianTag = false }: { diet: BaseDiet; tags?: readonly string[]; hideVegetarianTag?: boolean }) {
  const vegan = diet === 'vegan'
  if (!vegan && hideVegetarianTag && tags?.includes(VEGETARIAN_TAG)) return null
  const label = vegan ? 'vegan' : tags?.includes(MEAT_ORIGINAL_TAG) ? 'vegetarische Basis' : 'vegetarisch'
  const Icon = vegan ? Sprout : Leaf
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${vegan ? 'bg-lime-100 text-lime-800' : 'bg-emerald-100 text-emerald-800'}`}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  )
}
