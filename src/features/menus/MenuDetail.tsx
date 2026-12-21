import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CalendarPlus, ChefHat, Trash2, UtensilsCrossed } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { deleteMenu, getMenu, planMenu, saveMenu, type MenuDraft } from '../../db/menus'
import { listRecipes } from '../../db/repositories'
import { resolveMenu, menuWarnings } from '../../lib/menu'
import { navigate, navigateBack } from '../../lib/useHashRoute'
import { formatLongDay } from '../../lib/week'
import { COURSE_LABELS, MEAL_SLOT_LABELS, type Course, type MealSlot, type Menu } from '../../types'
import { RecipeImage } from '../recipes/RecipeImage'
import { MenuForm } from './MenuForm'
import { MenuPreview, MenuWarnings } from './MenuPreview'
import { MenuPlanSheet } from './MenuPlanSheet'

/** Route `#/recipes/menu/:id`: beide Gänge, Einstellungen, Vorschau, Kochen und Einplanen. */
export function MenuDetail({ menuId }: { menuId: string }) {
  const menu = useLiveQuery(() => getMenu(menuId), [menuId])
  const recipes = useLiveQuery(() => listRecipes(), [])
  const [draft, setDraft] = useState<Menu | null>(null)
  const [planning, setPlanning] = useState(false)
  const [planned, setPlanned] = useState<{ date: string; slot: MealSlot } | null>(null)

  // Entwurf folgt dem gespeicherten Menü (auch nach Sync), solange nichts ungespeichert ist
  useEffect(() => {
    if (menu) setDraft((d) => (d && d.id === menu.id && d.updatedAt === menu.updatedAt ? d : menu))
  }, [menu])

  if (menu === undefined || recipes === undefined) return <p className="text-stone-500">Lade …</p>
  if (!menu || menu.deletedAt || !draft)
    return (
      <div className="space-y-3">
        <p>Menü nicht gefunden.</p>
        <Button variant="secondary" onClick={() => navigate('recipes', 'menu')}>Zu den Menüs</Button>
      </div>
    )

  const byId = new Map(recipes.map((r) => [r.id, r]))
  const parts = resolveMenu(menu, byId)
  const dirty = JSON.stringify(draft) !== JSON.stringify(menu)
  const change = (patch: Partial<MenuDraft>) => setDraft({ ...draft, ...patch })
  const persist = async (next: Menu) => {
    const { createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = next
    setDraft(await saveMenu(rest))
  }

  const course = (c: Course) => {
    const r = c === 'starter' ? parts.starter : parts.main
    return (
      <li key={c} className="flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-inset ring-chalk-300">
        {r ? (
          <button type="button" className="flex min-h-14 flex-1 items-center gap-3 text-left" onClick={() => navigate('recipes', r.id)}>
            <RecipeImage recipe={r} className="size-14 shrink-0 rounded-xl" />
            <span>
              <span className="block text-xs text-stone-500">{COURSE_LABELS[c]} · {r.servings} Port. im Rezept</span>
              <span className="font-medium leading-snug">{r.name}</span>
            </span>
          </button>
        ) : (
          <p className="flex min-h-14 items-center px-2 text-sm text-amber-900">{COURSE_LABELS[c]}: Rezept gelöscht</p>
        )}
      </li>
    )
  }

  return (
    <article className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('recipes', 'menu')} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <IconButton
          label="Menü löschen"
          onClick={() => {
            if (window.confirm(`Menü „${menu.name}“ löschen? Die Rezepte bleiben erhalten.`)) void deleteMenu(menu.id).then(() => navigate('recipes', 'menu'))
          }}
        >
          <Trash2 className="size-5" />
        </IconButton>
      </div>

      <header>
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-terra-600">
          <UtensilsCrossed className="size-4" aria-hidden /> Menü
        </p>
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">{menu.name}</h2>
        <ol className="mt-3 space-y-2">{(['starter', 'main'] as const).map(course)}</ol>
        {parts.starter && parts.main && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button className="w-full sm:w-auto" onClick={() => navigate('recipes', 'menu', menu.id, 'cook')}>
              <ChefHat className="size-5" /> Menü-Timeline kochen
            </Button>
            <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setPlanning(true)}>
              <CalendarPlus className="size-5" /> Einplanen
            </Button>
          </div>
        )}
        {planned && (
          <p role="status" className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900">
            Beide Gänge eingeplant für {formatLongDay(planned.date)}, {MEAL_SLOT_LABELS[planned.slot]}.{' '}
            <button type="button" className="min-h-11 font-semibold underline underline-offset-2" onClick={() => navigate('planner', planned.date)}>
              Zum Wochenplan
            </button>
          </p>
        )}
      </header>

      {parts.starter && parts.main ? (
        <>
          <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
            <h3 className="text-lg font-semibold">Einstellungen</h3>
            <MenuForm value={draft} onChange={change} starter={parts.starter} main={parts.main} />
            {dirty && (
              <div className="flex gap-2">
                <Button onClick={() => void persist(draft)}>Speichern</Button>
                <Button variant="ghost" onClick={() => setDraft(menu)}>Verwerfen</Button>
              </div>
            )}
          </section>
          <section className="space-y-2">
            <h3 className="text-lg font-semibold">Gemeinsamer Ablauf</h3>
            <MenuPreview menu={draft} starter={parts.starter} main={parts.main} onApplyOffset={(m) => void persist({ ...draft, starterOffsetMinutes: m })} />
          </section>
        </>
      ) : (
        <MenuWarnings warnings={menuWarnings(menu, byId)} />
      )}

      {planning && (
        <MenuPlanSheet
          title="Menü einplanen"
          name={menu.name}
          submitLabel="Beide Gänge einplanen"
          offerShopping
          onClose={() => setPlanning(false)}
          onSubmit={async (target) => {
            await planMenu(menu.id, target)
            setPlanning(false)
            setPlanned(target)
          }}
        />
      )}
    </article>
  )
}
