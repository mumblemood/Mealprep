import { Heart } from 'lucide-react'
import { setRecipeFavorite } from '../../../db/repositories'

export function FavoriteButton({ recipe, className = '' }: { recipe: { id: string; name: string; favorite?: boolean }; className?: string }) {
  const on = !!recipe.favorite
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `${recipe.name} aus Favoriten entfernen` : `${recipe.name} zu Favoriten`}
      onClick={() => void setRecipeFavorite(recipe.id, !on)}
      className={`grid size-11 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-inset ring-chalk-300 backdrop-blur transition-colors hover:bg-white ${className}`}
    >
      <Heart className={`size-5 ${on ? 'fill-terra text-terra' : 'text-olive'}`} aria-hidden />
    </button>
  )
}
