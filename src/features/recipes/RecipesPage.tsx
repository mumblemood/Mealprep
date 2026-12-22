import { parseCookPresets, SwimlaneRecipePage } from '../cook/SwimlaneRecipeView'
import { RecipeDetail } from './RecipeDetail'
import { RecipeEditorPage } from './RecipeEditor'
import { RecipeLinkImport } from './RecipeLinkImport'
import { RecipeList } from './RecipeList'

/** Routen: `#/recipes`, `/new`, `/import[/:url]`, `/paste`, `/:id`, `/:id/edit`, `/:id/cook[/p1-a0[/:mealId]]`,
 * `/:id/meal/:mealId` (Rezept mit den Mengen der geplanten Mahlzeit). */
export function RecipesPage({ params }: { params: string[] }) {
  const [first, second, third, fourth] = params
  if (!first) return <RecipeList />
  if (first === 'new') return <RecipeEditorPage />
  if (first === 'import') return <RecipeLinkImport key={second ?? ''} mode="link" initialUrl={second} />
  if (first === 'paste') return <RecipeLinkImport mode="text" />
  if (second === 'edit') return <RecipeEditorPage recipeId={first} />
  if (second === 'cook') return <SwimlaneRecipePage key={`${first}-${third ?? ''}`} recipeId={first} presets={parseCookPresets(third)} mealId={fourth} />
  if (second === 'meal') return <RecipeDetail key={third} recipeId={first} mealId={third} />
  return <RecipeDetail recipeId={first} />
}
