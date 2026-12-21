import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { MealMatrixDB } from './database'
import { addStarterToMeal, decoupleMenuMeals, deleteMenu, listMenus, moveMenuMeals, planMenu, saveMenu, setMenuMealsServings, setRecipeCourse } from './menus'
import { deleteRecipe, listAllMeals } from './repositories'
import { createSnapshot, isSnapshot, mergeTables } from './snapshot'
import { menuWarnings } from '../lib/menu'

let db: MealMatrixDB
beforeEach(() => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await db.delete()
})

const base = (id: string, servings: number, extra: Partial<Recipe> = {}): Recipe => ({
  id,
  name: id,
  description: '',
  baseDiet: 'vegetarian',
  servings,
  tags: [],
  ingredients: [],
  optionalAddons: [],
  usablePrepBases: [],
  steps: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...extra,
})

async function setup() {
  await db.recipes.bulkPut([
    base('soup', 1, { optionalAddons: [{ id: 'bacon', name: 'Speck', ingredients: [] }] }),
    base('stew', 4),
  ])
  return saveMenu(
    { name: 'Suppe + Eintopf', starterRecipeId: 'soup', mainRecipeId: 'stew', targetServings: 2, dietMode: 'with-addons', timingMode: 'staged' },
    db,
  )
}

describe('Repository Menüs', () => {
  it('plant beide Gänge in einen Slot, verschiebt, skaliert und entkoppelt sie gemeinsam', async () => {
    const menu = await setup()
    await planMenu(menu.id, { date: '2026-12-22', slot: 'dinner' }, db)
    let meals = await listAllMeals(db)
    expect(meals.map((m) => [m.recipeId, m.menuCourse, m.servings]).sort()).toEqual([
      ['soup', 'starter', 2],
      ['stew', 'main', 2],
    ])
    expect(meals.find((m) => m.recipeId === 'soup')?.addonSelections).toEqual([{ addonId: 'bacon', servings: 2 }])

    await moveMenuMeals(menu.id, { date: '2026-12-22', slot: 'dinner' }, { date: '2026-12-23', slot: 'lunch' }, db)
    await setMenuMealsServings(menu.id, { date: '2026-12-23', slot: 'lunch' }, 5, db)
    meals = await listAllMeals(db)
    expect(meals.every((m) => m.date === '2026-12-23' && m.slot === 'lunch' && m.servings === 5)).toBe(true)
    expect(meals.find((m) => m.recipeId === 'soup')?.addonSelections).toEqual([{ addonId: 'bacon', servings: 5 }])

    await decoupleMenuMeals(menu.id, { date: '2026-12-23', slot: 'lunch' }, db)
    meals = await listAllMeals(db)
    expect(meals).toHaveLength(2)
    expect(meals.some((m) => m.menuId || m.menuCourse)).toBe(false)
  })

  it('Löschen eines Rezepts macht das Menü verwaist, ohne Absturz', async () => {
    const menu = await setup()
    await deleteRecipe('soup', db)
    const recipes = new Map((await db.recipes.toArray()).map((r) => [r.id, r]))
    expect(menuWarnings(menu, recipes)[0]?.kind).toBe('orphan')
    await expect(planMenu(menu.id, { date: '2026-12-22', slot: 'dinner' }, db)).rejects.toThrow(/verwaist/)
    await deleteMenu(menu.id, db)
    expect(await listMenus(db)).toEqual([])
  })

  it('setzt und entfernt den Gang eines Rezepts mit neuem updatedAt', async () => {
    await setup()
    await setRecipeCourse('stew', 'main', db)
    const r = await db.recipes.get('stew')
    expect(r?.course).toBe('main')
    expect((r?.updatedAt ?? '') > '2026-12-01').toBe(true)
    await setRecipeCourse('stew', undefined, db)
    expect(await db.recipes.get('stew')).not.toHaveProperty('course')
  })

  it('Menüs gehen per Snapshot-Export und -Import mit', async () => {
    const menu = await setup()
    const snap = JSON.parse(JSON.stringify(await createSnapshot(db)))
    expect(isSnapshot(snap)).toBe(true)
    expect(snap.menus).toHaveLength(1)
    const other = new MealMatrixDB(`test-${crypto.randomUUID()}`)
    await mergeTables(other, snap)
    expect((await other.menus.get(menu.id))?.name).toBe('Suppe + Eintopf')
    await other.delete()
  })

  it('ergänzt eine Vorspeise zu einer geplanten Hauptspeise und verwendet ein vorhandenes Menü wieder', async () => {
    const menu = await setup()
    await db.plannedMeals.put({ id: 'main1', date: '2026-12-22', slot: 'dinner', recipeId: 'stew', servings: 3, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '2026-12-01T00:00:00.000Z' })
    const { menu: used, starterMeal } = await addStarterToMeal('main1', 'soup', db)
    expect(used.id).toBe(menu.id)
    expect(starterMeal).toMatchObject({ recipeId: 'soup', date: '2026-12-22', slot: 'dinner', servings: 3, onShoppingList: true, menuId: menu.id, menuCourse: 'starter' })
    expect(await db.plannedMeals.get('main1')).toMatchObject({ menuId: menu.id, menuCourse: 'main', servings: 3 })

    await db.recipes.put(base('salad', 2))
    await db.plannedMeals.put({ id: 'main2', date: '2026-12-23', slot: 'lunch', recipeId: 'stew', servings: 2, addonSelections: [], usePrepBase: false, updatedAt: '2026-12-01T00:00:00.000Z' })
    const second = await addStarterToMeal('main2', 'salad', db)
    expect(second.menu.id).not.toBe(menu.id)
    expect(second.menu).toMatchObject({ starterRecipeId: 'salad', mainRecipeId: 'stew', targetServings: 2 })
    expect(await db.menus.count()).toBe(2)
  })
})
