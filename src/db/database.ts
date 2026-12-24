import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Menu, SettingsRow, PantryItem, HouseholdMember, MetaEntry, PlannedMeal, PrepItem, Recipe, RecipeFavorite, CustomBlock, SavedCombo, ShoppingCheck, ShoppingExtra, Spice, StockBatch, StockMovement } from '../types'
import { legacyMovementFor } from '../lib/stock'
import { initialBatchFor } from './stockMigration'

export const DB_NAME = 'mealmatrix'

/** Gerätelokal: Rezept-IDs mit Herz aus der Zeit vor den Favoriten pro Person. */
export const LEGACY_FAVORITES_KEY = 'legacyFavorites'

/** Gerätelokal (nicht synchronisiert): Wer nutzt dieses Gerät? */
export const PERSON_NAME_KEY = 'personName'

/** Gerätelokal: Ernährungs-Vorfilter, solange noch kein Name eingetragen ist. */
export const DEVICE_DIET_KEY = 'deviceDiet'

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
  stockBatches!: EntityTable<StockBatch, 'id'>
  savedCombos!: EntityTable<SavedCombo, 'id'>
  shoppingExtras!: EntityTable<ShoppingExtra, 'id'>
  settings!: Table<SettingsRow, string>
  stockMovements!: EntityTable<StockMovement, 'id'>
  favorites!: EntityTable<RecipeFavorite, 'id'>
  members!: EntityTable<HouseholdMember, 'id'>
  spices!: EntityTable<Spice, 'id'>
  customBlocks!: EntityTable<CustomBlock, 'id'>
  menus!: EntityTable<Menu, 'id'>
  pantry!: EntityTable<PantryItem, 'id'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      prepItems: 'id, name, category, frozenDate, updatedAt',
      recipes: 'id, name, baseDiet, updatedAt',
      plannedMeals: 'id, date, [date+slot], recipeId, updatedAt',
      shoppingChecks: 'id, updatedAt',
      meta: 'key',
    })
    // v2: Einlagerungen (Chargen). Bestehender Bestand wird zu je einer Einlagerung
    // mit deterministischer ID, damit mehrere Geräte beim Upgrade dieselbe Charge erzeugen.
    this.version(2)
      .stores({ stockBatches: 'id, itemId, location, expiresOn, updatedAt' })
      .upgrade(async (tx) => {
        const items = (await tx.table('prepItems').toArray()) as PrepItem[]
        const batches = items.filter((i) => !i.deletedAt && i.portionsAvailable > 0).map(initialBatchFor)
        await tx.table('stockBatches').bulkPut(batches)
        await tx
          .table('prepItems')
          .toCollection()
          .modify((item: PrepItem) => {
            item.kind ??= 'prep'
          })
      })
    // v3: Bauküche – gespeicherte Baustein-Kombinationen (Rezeptbuch).
    this.version(3).stores({ savedCombos: 'id, name, updatedAt' })
    // v4: eigene Einträge und Fotos auf der Einkaufsliste; gemeinsame Haushalts-Einstellungen.
    this.version(4).stores({ shoppingExtras: 'id, createdAt, updatedAt', settings: 'id, updatedAt' })
    // v5: Haushalts-Sync.
    // - Bewegungsbuch: bisherige Entnahmen (Rest < Anfang) werden je Einlagerung
    //   zu einer Korrektur mit deterministischer ID.
    // - Favoriten pro Person: die bisherigen Herzen dieses Geräts werden gemerkt und
    //   beim Eintragen des Namens dieser Person zugeordnet (`LEGACY_FAVORITES_KEY`).
    this.version(5)
      .stores({ stockMovements: 'id, batchId, itemId, mealId, updatedAt', favorites: 'id, person, recipeId, updatedAt' })
      .upgrade(async (tx) => {
        const batches = (await tx.table('stockBatches').toArray()) as StockBatch[]
        const movements = batches.filter((b) => !b.deletedAt).flatMap((b) => legacyMovementFor(b) ?? [])
        await tx.table('stockMovements').bulkPut(movements)
        const recipes = (await tx.table('recipes').toArray()) as Recipe[]
        const favs = recipes.filter((r) => r.favorite && !r.deletedAt).map((r) => r.id)
        if (favs.length) await tx.table('meta').put({ key: LEGACY_FAVORITES_KEY, value: favs })
      })
    // v6: Haushaltsmitglieder. Ein schon eingetragener Name meldet dieses Gerät an.
    this.version(6)
      .stores({ members: 'id, updatedAt' })
      .upgrade(async (tx) => {
        const name = (await tx.table('meta').get(PERSON_NAME_KEY))?.value
        if (typeof name !== 'string' || !name.trim()) return
        const now = new Date().toISOString()
        const id = name.trim().toLocaleLowerCase('de')
        await tx.table('members').put({ id, name: name.trim(), joinedAt: now, updatedAt: now })
      })
    // v7: Gewürzregal.
    this.version(7).stores({ spices: 'id, name, updatedAt' })
    // v8: eigene Bausteine der Bauküche (auch aus Rezepten markiert).
    this.version(8).stores({ customBlocks: 'id, slot, recipeId, updatedAt' })
    // v9: Menüs (Vorspeise + Hauptspeise verknüpft).
    this.version(9).stores({ menus: 'id, starterRecipeId, mainRecipeId, updatedAt' })
    // v10: „Ist da“-Liste im Vorrat (Lebensmittel ohne Menge, nur angetippt).
    this.version(10).stores({ pantry: 'id, name, updatedAt' })
  }
}

export const db = new MealMatrixDB()
