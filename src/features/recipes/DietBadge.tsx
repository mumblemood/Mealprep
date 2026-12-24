import { Beef, Fish, Leaf, Sprout, type LucideIcon } from 'lucide-react'
import { BASE_DIET_LABELS, type BaseDiet } from '../../types'
import { MEAT_ORIGINAL_TAG, VEGETARIAN_TAG } from '../../lib/recipeTags'

const LOOK: Record<BaseDiet, { icon: LucideIcon; className: string }> = {
  vegetarian: { icon: Leaf, className: 'bg-emerald-100 text-emerald-800' },
  vegan: { icon: Sprout, className: 'bg-lime-100 text-lime-800' },
  meat: { icon: Beef, className: 'bg-rose-100 text-rose-800' },
  fish: { icon: Fish, className: 'bg-sky-100 text-sky-800' },
}

/**
 * Ernährungs-Badge. Mit `tags` heißt es bei umgebauten Fleischgerichten
 * „vegetarische Basis“; `hideVegetarianTag` blendet „vegetarisch“ aus, wo der
 * Tag „Vegetarisch“ ohnehin daneben steht.
 */
export function DietBadge({ diet, tags, hideVegetarianTag = false }: { diet: BaseDiet; tags?: readonly string[]; hideVegetarianTag?: boolean }) {
  const vegetarian = diet === 'vegetarian'
  if (vegetarian && hideVegetarianTag && tags?.includes(VEGETARIAN_TAG)) return null
  const label = vegetarian && tags?.includes(MEAT_ORIGINAL_TAG) ? 'vegetarische Basis' : BASE_DIET_LABELS[diet]
  const { icon: Icon, className } = LOOK[diet]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  )
}
