import { parseCookPresets, SwimlaneRecipePage } from '../cook/SwimlaneRecipeView'
import { RecipeDetail } from './RecipeDetail'
import { RecipeEditorPage } from './RecipeEditor'
import { RecipeLinkImport } from './RecipeLinkImport'
import { RecipeList } from './RecipeList'
import { MenuCookPage } from '../menus/MenuCookPage'
import { MenuDetail } from '../menus/MenuDetail'
import { MenuList } from '../menus/MenuList'

/** Routen: `#/recipes`, `/new`, `/import[/:url]`, `/:id`, `/:id/edit`, `/:id/cook[/p1-a0]`, `/menu`, `/menu/:id`, `/menu/:id/cook`. */
export function RecipesPage({ params }: { params: string[] }) {
  const [first, second, third] = params
  if (!first) return <RecipeList />
  if (first === 'new') return <RecipeEditorPage />
  if (first === 'import') return <RecipeLinkImport key={second ?? ''} initialUrl={second} />
  if (first === 'menu') {
    if (!second) return <MenuList />
    if (third === 'cook') return <MenuCookPage menuId={second} />
    return <MenuDetail menuId={second} />
  }
  if (second === 'edit') return <RecipeEditorPage recipeId={first} />
  if (second === 'cook') return <SwimlaneRecipePage key={`${first}-${third ?? ''}`} recipeId={first} presets={parseCookPresets(third)} />
  return <RecipeDetail recipeId={first} />
}
