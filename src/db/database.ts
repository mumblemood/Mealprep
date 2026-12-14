import Dexie, { type EntityTable } from 'dexie'
import type { MetaEntry, PlannedMeal, PrepItem, Recipe, ShoppingCheck } from '../types'

export const DB_NAME = 'mealmatrix'

/**
 * Lokale IndexedDB-Datenbank – primärer Datenspeicher (local-first).
 * Schema-Änderungen immer als neue `version(n)` mit Upgrade-Funktion anlegen,
 * niemals bestehende Versionen ändern.
 */
export class MealMatrixDB extends Dexie {
  prepItems!: EntityTable<PrepItem, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  plannedMeals!: EntityTable<PlannedMeal, 'id'>
  shoppingChecks!: EntityTable<ShoppingCheck, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      prepItems: 'id, name, category, frozenDate, updatedAt',
      recipes: 'id, name, baseDiet, updatedAt',
      plannedMeals: 'id, date, [date+slot], recipeId, updatedAt',
      shoppingChecks: 'id, updatedAt',
      meta: 'key',
    })
  }
}

export const db = new MealMatrixDB()
