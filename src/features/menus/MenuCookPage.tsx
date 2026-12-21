import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Snowflake } from 'lucide-react'
import { chipClass } from '../../components/ui/Chip'
import { db } from '../../db'
import { getMenu } from '../../db/menus'
import { activeAddons, buildMenuTimeline, resolveMenu } from '../../lib/menu'
import { navigate } from '../../lib/useHashRoute'
import { COURSE_LABELS, type Course } from '../../types'
import { SwimlaneRecipeView } from '../cook/SwimlaneRecipeView'
import { MenuWarnings } from './MenuPreview'

type View = 'menu' | Course

/**
 * Route `#/recipes/menu/:id/cook`: Kochmodus für beide Gänge. Umschalter zwischen
 * der gemeinsamen Menü-Timeline (Schritte mit Gang-Präfix) und den Einzelrezepten.
 */
export function MenuCookPage({ menuId }: { menuId: string }) {
  const menu = useLiveQuery(() => getMenu(menuId), [menuId])
  const recipes = useLiveQuery(() => db.recipes.toArray(), [])
  const prepItems = useLiveQuery(() => db.prepItems.toArray(), [])
  const [view, setView] = useState<View>('menu')

  if (menu === undefined || recipes === undefined || prepItems === undefined) return <p className="text-stone-500">Lade …</p>
  if (!menu || menu.deletedAt) return <p>Menü nicht gefunden.</p>
  const parts = resolveMenu(menu, new Map(recipes.map((r) => [r.id, r])))
  if (!parts.starter || !parts.main) return <p>Dieses Menü ist verwaist – ein Gang wurde gelöscht.</p>

  const timeline = buildMenuTimeline(menu, parts.starter, parts.main)
  const stock = new Map(prepItems.filter((p) => !p.deletedAt).map((p) => [p.id, p]))
  const single = view === 'menu' ? null : view === 'starter' ? parts.starter : parts.main
  const recipe = single ?? timeline.recipe
  const addonsOn = view === 'menu' ? timeline.recipe.optionalAddons.length > 0 : activeAddons(menu, view, recipe).length > 0

  const header = (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Ansicht">
        {(['menu', 'starter', 'main'] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={`${chipClass(view === v)} justify-center`}>
            {v === 'menu' ? 'Menü-Timeline' : COURSE_LABELS[v]}
          </button>
        ))}
      </div>
      {view === 'menu' && timeline.errors.length > 0 && <MenuWarnings warnings={timeline.errors.map((message) => ({ kind: 'timing', severity: 'warning', message }))} />}
      {view === 'menu' && timeline.prepAhead && (
        <p className="flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-950">
          <Snowflake className="size-4" aria-hidden /> Vorspeise „{timeline.prepAhead.name}“ vorab zubereiten – sie ist nicht in dieser Timeline.
        </p>
      )}
    </div>
  )

  return (
    <SwimlaneRecipeView
      key={`${view}-${menu.updatedAt}`}
      recipe={recipe}
      stock={stock}
      presets={{ showAddons: addonsOn }}
      onBack={() => navigate('recipes', 'menu', menu.id)}
      kicker={view === 'menu' ? 'Menü-Kochmodus' : `Kochmodus · ${COURSE_LABELS[view]}`}
      header={header}
    />
  )
}
