import { useState } from 'react'
import { recipeImageSrc, recipePlaceholderImage } from '../../lib/recipeImages'

/**
 * Rezeptbild mit Platzhalter: ohne Bild oder wenn das Bild nicht lädt
 * (offline, Quelle entfernt), erscheint ein generiertes Bild mit Initialen.
 */
export function RecipeImage({
  recipe,
  className = '',
  decorative = false,
}: {
  recipe: { name: string; imageUrl?: string }
  className?: string
  /** In Listen ist der Name daneben sichtbar – dann reicht ein leeres alt. */
  decorative?: boolean
}) {
  const src = recipeImageSrc(recipe)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const shown = failedSrc === src ? recipePlaceholderImage(recipe.name) : src
  return (
    <img
      src={shown}
      alt={decorative ? '' : `Bild: ${recipe.name}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`bg-stone-200 object-cover ${className}`}
    />
  )
}
