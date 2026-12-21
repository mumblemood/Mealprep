import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, ChevronRight, Link2, UtensilsCrossed } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { db } from '../../db'
import { classifyCourse, otherCourse, type MenuWarning } from '../../lib/menu'
import { navigate } from '../../lib/useHashRoute'
import { COURSE_LABELS, type Course, type Menu, type Recipe } from '../../types'
import { MenuPairSheet } from './MenuPairSheet'

/** Karte eines Menüs (Liste und Rezept-Detailansicht). */
export function MenuCard({ menu, recipes, warnings, meta }: { menu: Menu; recipes: ReadonlyMap<string, Recipe>; warnings: MenuWarning[]; meta?: string }) {
  const orphan = warnings.some((w) => w.kind === 'orphan')
  const issues = warnings.filter((w) => w.severity === 'warning').length
  const name = (id: string) => {
    const r = recipes.get(id)
    return r && !r.deletedAt ? r.name : 'gelöscht'
  }
  return (
    <button type="button" onClick={() => navigate('recipes', 'menu', menu.id)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-inset ring-chalk-300 hover:bg-chalk-200">
      <UtensilsCrossed className="size-5 shrink-0 text-terra" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug">{menu.name}</span>
        <span className="block text-xs text-stone-500">
          {COURSE_LABELS.starter}: {name(menu.starterRecipeId)} · {COURSE_LABELS.main}: {name(menu.mainRecipeId)}
        </span>
        {meta && <span className="block text-xs text-stone-500">{meta}</span>}
        {(orphan || issues > 0) && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
            <AlertTriangle className="size-3" aria-hidden /> {orphan ? 'verwaist' : `${issues} ${issues === 1 ? 'Hinweis' : 'Hinweise'}`}
          </span>
        )}
      </span>
      <ChevronRight className="size-5 shrink-0 text-stone-400" aria-hidden />
    </button>
  )
}

/**
 * Menü-Bereich der Rezept-Detailansicht: „Mit Hauptspeise verbinden“ bzw.
 * „Vorspeise hinzufügen“ (je nach erkanntem Gang, bei unklaren Rezepten beides)
 * und die Menüs, in denen das Rezept steckt.
 */
export function RecipeMenusSection({ recipe, recipes, servings }: { recipe: Recipe; recipes: Recipe[]; servings: number }) {
  const menus = useLiveQuery(
    () => db.menus.filter((m) => !m.deletedAt && (m.starterRecipeId === recipe.id || m.mainRecipeId === recipe.id)).toArray(),
    [recipe.id],
  )
  const [role, setRole] = useState<Course | null>(null)
  const guess = classifyCourse(recipe)
  const roles: Course[] = guess.course && !guess.ambiguous ? [guess.course] : guess.course ? [guess.course, otherCourse(guess.course)] : ['main', 'starter']
  const label = (r: Course) => (r === 'main' ? 'Vorspeise hinzufügen' : 'Mit Hauptspeise verbinden')
  const byId = new Map(recipes.map((r) => [r.id, r]))

  return (
    <section aria-label="Menü" className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        {roles.map((r, i) => (
          <Button key={r} variant="secondary" className="w-full sm:w-auto" onClick={() => setRole(r)}>
            <Link2 className="size-4" aria-hidden /> {label(r)}
            {i > 0 || guess.source === 'none' ? <span className="text-xs font-normal text-stone-500">(als {COURSE_LABELS[r]})</span> : null}
          </Button>
        ))}
      </div>
      {menus && menus.length > 0 && (
        <ul className="space-y-2" aria-label="Menüs mit diesem Rezept">
          {menus.map((m) => (
            <li key={m.id}>
              <MenuCard menu={m} recipes={byId} warnings={[]} meta={m.starterRecipeId === recipe.id ? `Hier als ${COURSE_LABELS.starter}` : `Hier als ${COURSE_LABELS.main}`} />
            </li>
          ))}
        </ul>
      )}
      {role && <MenuPairSheet recipe={recipe} role={role} recipes={recipes} servings={servings} onClose={() => setRole(null)} />}
    </section>
  )
}
