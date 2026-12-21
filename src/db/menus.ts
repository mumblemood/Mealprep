import type { Course, MealSlot, Menu, PlannedMeal } from '../types'
import { nowISO } from '../lib/dates'
import { newId } from '../lib/ids'
import { mealsForMenu, menuAddonSelections, starterMenuDraft } from '../lib/menu'
import { db as defaultDb, type MealMatrixDB } from './database'

/** Aktive Menüs, nach Name. */
export async function listMenus(db: MealMatrixDB = defaultDb): Promise<Menu[]> {
  return (await db.menus.toArray()).filter((m) => !m.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export async function getMenu(id: string, db: MealMatrixDB = defaultDb): Promise<Menu | undefined> {
  return db.menus.get(id)
}

export type MenuDraft = Omit<Menu, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string }

/** Legt ein Menü an oder ändert es (mit `id`). */
export async function saveMenu(draft: MenuDraft, db: MealMatrixDB = defaultDb): Promise<Menu> {
  const now = nowISO()
  const existing = draft.id ? await db.menus.get(draft.id) : undefined
  const { id: _id, ...rest } = draft
  const record: Menu = {
    ...rest,
    name: rest.name.trim() || 'Menü',
    targetServings: Math.max(1, Math.round(rest.targetServings)),
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await db.menus.put(record)
  return record
}

/** Soft-Delete; eingeplante Gänge bleiben als einzelne Mahlzeiten stehen (entkoppelt). */
export async function deleteMenu(id: string, db: MealMatrixDB = defaultDb): Promise<void> {
  const now = nowISO()
  await db.menus.update(id, { deletedAt: now, updatedAt: now })
}

/** Plant beide Gänge eines Menüs in einen Slot ein. */
export async function planMenu(
  menuId: string,
  target: { date: string; slot: MealSlot; onShoppingList?: boolean },
  db: MealMatrixDB = defaultDb,
): Promise<PlannedMeal[]> {
  return db.transaction('rw', db.menus, db.recipes, db.plannedMeals, async () => {
    const menu = await db.menus.get(menuId)
    if (!menu || menu.deletedAt) throw new Error('Menü nicht gefunden.')
    const [starter, main] = await Promise.all([db.recipes.get(menu.starterRecipeId), db.recipes.get(menu.mainRecipeId)])
    if (!starter || starter.deletedAt || !main || main.deletedAt) throw new Error('Menü ist verwaist – ein Gang wurde gelöscht.')
    const now = nowISO()
    const meals = mealsForMenu(menu, { starter, main }, target, newId).map((m) => ({ ...m, updatedAt: now }))
    await db.plannedMeals.bulkPut(meals)
    return meals
  })
}

/** Alle Gänge eines Menüs in einem Slot (über `menuId`, Datum und Slot). */
async function menuMeals(menuId: string, date: string, slot: MealSlot, db: MealMatrixDB): Promise<PlannedMeal[]> {
  const rows = await db.plannedMeals.where('date').equals(date).toArray()
  return rows.filter((m) => !m.deletedAt && m.menuId === menuId && m.slot === slot)
}

/** Verschiebt beide Gänge gemeinsam. */
export async function moveMenuMeals(
  menuId: string,
  from: { date: string; slot: MealSlot },
  to: { date: string; slot: MealSlot },
  db: MealMatrixDB = defaultDb,
): Promise<void> {
  await db.transaction('rw', db.plannedMeals, async () => {
    const now = nowISO()
    for (const m of await menuMeals(menuId, from.date, from.slot, db)) await db.plannedMeals.update(m.id, { date: to.date, slot: to.slot, updatedAt: now })
  })
}

/** Skaliert beide Gänge gemeinsam; gebuchte Add-ons wachsen mit, wenn sie alle Portionen abdeckten. */
export async function setMenuMealsServings(menuId: string, at: { date: string; slot: MealSlot }, servings: number, db: MealMatrixDB = defaultDb): Promise<void> {
  const next = Math.max(1, Math.round(servings))
  await db.transaction('rw', db.plannedMeals, async () => {
    const now = nowISO()
    for (const m of await menuMeals(menuId, at.date, at.slot, db)) {
      const addonSelections = m.addonSelections.map((s) => (s.servings >= m.servings ? { ...s, servings: next } : { ...s, servings: Math.min(s.servings, next) }))
      await db.plannedMeals.update(m.id, { servings: next, addonSelections, updatedAt: now })
    }
  })
}

/** Löst die Klammer: Gänge bleiben als normale Mahlzeiten im Plan. */
export async function decoupleMenuMeals(menuId: string, at: { date: string; slot: MealSlot }, db: MealMatrixDB = defaultDb): Promise<void> {
  await db.transaction('rw', db.plannedMeals, async () => {
    const now = nowISO()
    for (const m of await menuMeals(menuId, at.date, at.slot, db)) {
      const { menuId: _m, menuCourse: _c, ...rest } = m
      await db.plannedMeals.put({ ...rest, updatedAt: now })
    }
  })
}

/** Setzt den Gang eines Rezepts (manuelle Zuordnung, wenn die Schätzung nicht passt). */
export async function setRecipeCourse(recipeId: string, course: Course | undefined, db: MealMatrixDB = defaultDb): Promise<void> {
  const recipe = await db.recipes.get(recipeId)
  if (!recipe) return
  const { course: _old, ...rest } = recipe
  await db.recipes.put({ ...rest, ...(course ? { course } : {}), updatedAt: nowISO() })
}

/** Add-on-Buchungen, die ein Menü für einen Gang vorsieht (für den Mahlzeit-Editor). */
export { menuAddonSelections }

/**
 * Ergänzt zu einer geplanten Hauptspeise eine Vorspeise im selben Slot und
 * verbindet beide zu einem Menü (ein vorhandenes Menü mit demselben Paar wird
 * wiederverwendet). Die Hauptspeise behält Portionen, Add-ons und Einkaufsstatus.
 */
export async function addStarterToMeal(mealId: string, starterRecipeId: string, db: MealMatrixDB = defaultDb): Promise<{ menu: Menu; starterMeal: PlannedMeal }> {
  return db.transaction('rw', db.menus, db.recipes, db.plannedMeals, async () => {
    const meal = await db.plannedMeals.get(mealId)
    if (!meal || meal.deletedAt) throw new Error('Mahlzeit nicht gefunden.')
    const [main, starter] = await Promise.all([db.recipes.get(meal.recipeId), db.recipes.get(starterRecipeId)])
    if (!main || main.deletedAt || !starter || starter.deletedAt) throw new Error('Rezept nicht gefunden.')
    const now = nowISO()
    const draft = starterMenuDraft(meal, main, starter)
    const existing = (await db.menus.where('mainRecipeId').equals(main.id).toArray()).find((m) => !m.deletedAt && m.starterRecipeId === starter.id)
    const menu: Menu = existing ?? { ...draft, id: newId(), createdAt: now, updatedAt: now }
    if (!existing) await db.menus.put(menu)
    const starterMeal: PlannedMeal = {
      id: newId(),
      date: meal.date,
      slot: meal.slot,
      recipeId: starter.id,
      servings: meal.servings,
      addonSelections: [],
      usePrepBase: starter.usablePrepBases.length > 0,
      ...(meal.onShoppingList ? { onShoppingList: true } : {}),
      menuId: menu.id,
      menuCourse: 'starter',
      updatedAt: now,
    }
    await db.plannedMeals.put(starterMeal)
    await db.plannedMeals.update(meal.id, { menuId: menu.id, menuCourse: 'main', updatedAt: now })
    return { menu, starterMeal }
  })
}
