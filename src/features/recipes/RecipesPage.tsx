import { RecipeDetail } from './RecipeDetail'
import { RecipeEditorPage } from './RecipeEditor'
import { RecipeList } from './RecipeList'

/** Routen: `#/recipes`, `#/recipes/new`, `#/recipes/:id`, `#/recipes/:id/edit`. */
export function RecipesPage({ params }: { params: string[] }) {
  const [first, second] = params
  if (!first) return <RecipeList />
  if (first === 'new') return <RecipeEditorPage />
  if (second === 'edit') return <RecipeEditorPage recipeId={first} />
  return <RecipeDetail recipeId={first} />
}
