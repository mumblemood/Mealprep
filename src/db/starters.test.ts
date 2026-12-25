import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Recipe } from '../types'
import { MealMatrixDB } from './database'
import { savePlannedMeal } from './repositories'
import { addStarterToMeal, setRecipeCourse } from './starters'

let db: MealMatrixDB
beforeEach(() => {
  db = new MealMatrixDB(`test-${crypto.randomUUID()}`)
})
afterEach(async () => {
  await db.delete()
})

const base = (id: string): Recipe => ({
  id,
  name: id,
  description: '',
  baseDiet: 'vegetarian',
  servings: 2,
  tags: [],
  ingredients: [],
  optionalAddons: [],
  usablePrepBases: [],
  steps: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
})

describe('Vorspeisen im Plan', () => {
  it('ergänzt eine Vorspeise und zieht sie beim Verschieben der Hauptspeise mit', async () => {
    await db.recipes.bulkPut([base('soup'), base('stew')])
    const main = { id: 'main1', date: '2026-12-22', slot: 'dinner' as const, recipeId: 'stew', servings: 3, addonSelections: [], usePrepBase: false }
    await savePlannedMeal(main, db)
    const starter = await addStarterToMeal('main1', { recipeId: 'soup' }, db)
    expect(starter).toMatchObject({ recipeId: 'soup', date: '2026-12-22', slot: 'dinner', servings: 3, starterForMealId: 'main1' })
    expect(await db.menus.count()).toBe(0)

    await savePlannedMeal({ ...main, date: '2026-12-24', slot: 'lunch' }, db)
    expect(await db.plannedMeals.get(starter.id)).toMatchObject({ date: '2026-12-24', slot: 'lunch' })
  })

  it('zieht beim Verschieben auch alte Menü-Vorspeisen mit, aber keine schon einzeln verschobene', async () => {
    const meal = { date: '2026-12-22', slot: 'dinner' as const, recipeId: '', servings: 2, addonSelections: [], usePrepBase: false }
    const main = { ...meal, id: 'main', menuId: 'm1', menuCourse: 'main' as const }
    await savePlannedMeal(main, db)
    await savePlannedMeal({ ...meal, id: 'alt', menuId: 'm1', menuCourse: 'starter' }, db)
    await savePlannedMeal({ ...meal, id: 'einzeln', slot: 'lunch', starterForMealId: 'main' }, db)

    await savePlannedMeal({ ...main, date: '2026-12-23' }, db)
    expect(await db.plannedMeals.get('alt')).toMatchObject({ date: '2026-12-23', slot: 'dinner' })
    expect(await db.plannedMeals.get('einzeln')).toMatchObject({ date: '2026-12-22', slot: 'lunch' })
  })

  it('ergänzt eine freie Vorspeise zu einem Eintrag ohne Rezept', async () => {
    await savePlannedMeal({ id: 'free', date: '2026-12-22', slot: 'lunch', recipeId: '', custom: { name: 'Raclette', ingredients: [] }, servings: 4, addonSelections: [], usePrepBase: false }, db)
    const starter = await addStarterToMeal('free', { custom: 'Feldsalat' }, db)
    expect(starter).toMatchObject({ custom: { name: 'Feldsalat' }, servings: 4, starterForMealId: 'free' })
    await expect(addStarterToMeal('free', { custom: '  ' }, db)).rejects.toThrow(/Namen/)
  })

  it('setzt und entfernt den Gang eines Rezepts', async () => {
    await db.recipes.put(base('soup'))
    await setRecipeCourse('soup', 'starter', db)
    expect((await db.recipes.get('soup'))?.course).toBe('starter')
    await setRecipeCourse('soup', undefined, db)
    expect(await db.recipes.get('soup')).not.toHaveProperty('course')
  })
})
