import { parseCookPresets, SwimlaneRecipePage } from '../cook/SwimlaneRecipeView'
import { RecipeDetail } from './RecipeDetail'
import { RecipeEditorPage } from './RecipeEditor'
import { RecipeList } from './RecipeList'

/** Routen: `#/recipes`, `/new`, `/:id`, `/:id/edit`, `/:id/cook[/p1-a0]`. */
export function RecipesPage({ params }: { params: string[] }) {
  const [first, second, third] = params
  if (!first) return <RecipeList />
  if (first === 'new') return <RecipeEditorPage />
  if (second === 'edit') return <RecipeEditorPage recipeId={first} />
  if (second === 'cook') return <SwimlaneRecipePage key={`${first}-${third ?? ''}`} recipeId={first} presets={parseCookPresets(third)} />
  return <RecipeDetail recipeId={first} />
}
