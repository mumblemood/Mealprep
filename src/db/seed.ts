import { sameTags, tidyRecipeTags, withDietTags } from '../lib/recipeTags'
import { builtinRecipeSource } from '../seed/recipeSources'
import type { Recipe } from '../types'
import { guessRecipeKind } from '../lib/recipeKind'
import { createTafelRecipes } from '../seed/tafel'
import { createBlockRecipes } from '../seed/blockRecipes'
import { createInitialPrepItems, createInitialRecipes } from '../seed/initialData'
import { createBaukastenPrepItems, createBaukastenRecipes } from '../seed/baukasten'
import type { MealMatrixDB } from './database'
import { initialBatchFor } from './stockMigration'

export const SEED_META_KEY = 'seededAt'

/**
 * Fester, sehr alter Änderungszeitpunkt für Seed-Daten. Ein neues Gerät im
 * Haushalt legt die Beispiele vor dem ersten Abgleich an; mit diesem Stand
 * verlieren sie jeden Last-Write-Wins-Vergleich und überschreiben nie die
 * (bearbeiteten oder gelöschten) Stände der anderen Geräte.
 */
export const SEED_UPDATED_AT = '2000-01-01T00:00:00.000Z'

const asSeed = <T extends { updatedAt: string }>(rows: T[]): T[] => rows.map((r) => ({ ...r, updatedAt: SEED_UPDATED_AT }))

/** Eingebaute Rezepte bekommen ihre Quelle und – wo passend – den Tag „Vegetarisch“. */
const asSeedRecipes = (rows: Recipe[]): Recipe[] => asSeed(rows.map(withBuiltinExtras))

function withBuiltinExtras(r: Recipe): Recipe {
  const source = r.source ?? builtinRecipeSource(r.id)
  return { ...r, tags: withDietTags(r.tags, r.baseDiet), ...(source ? { source } : {}) }
}

/** Unveränderte Seed-Daten behalten bei Migrationen ihren alten Stand. */
const touchedAt = (row: { updatedAt: string }, now: string) => (row.updatedAt === SEED_UPDATED_AT ? SEED_UPDATED_AT : now)

/**
 * Lädt die Seed-Daten genau einmal (beim ersten Start).
 * Gelöschte Seed-Einträge kommen dadurch nicht ungefragt zurück.
 * @returns true, wenn geseedet wurde.
 */
export async function seedIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<boolean> {
  return db.transaction('rw', [db.prepItems, db.stockBatches, db.recipes, db.meta], async () => {
    const marker = await db.meta.get(SEED_META_KEY)
    if (marker) return false
    const items = asSeed(createInitialPrepItems(today))
    await db.prepItems.bulkPut(items)
    await db.stockBatches.bulkPut(items.filter((i) => i.portionsAvailable > 0).map(initialBatchFor))
    await db.recipes.bulkPut(asSeedRecipes(createInitialRecipes(today)))
    await db.meta.put({ key: SEED_META_KEY, value: today.toISOString() })
    return true
  })
}

export const BAUKASTEN_META_KEY = 'seededBaukasten'

/**
 * Ergänzt einmalig das Baukasten-Paket (Bausteine nach Ethan Chlebowski + Rezepte),
 * auch in bestehenden Datenbanken. Vorhandene Einträge mit gleicher ID – auch
 * gelöschte oder per Sync bereits angekommene – bleiben unangetastet.
 * Die Bausteine starten ohne Bestand.
 * @returns Anzahl neu angelegter Einträge (Bausteine + Rezepte).
 */
export async function seedBaukastenIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.prepItems, db.recipes, db.meta], async () => {
    if (await db.meta.get(BAUKASTEN_META_KEY)) return 0
    const items = asSeed(createBaukastenPrepItems(today))
    const recipes = asSeedRecipes(createBaukastenRecipes(today))
    const existingItems = await db.prepItems.bulkGet(items.map((i) => i.id))
    const existingRecipes = await db.recipes.bulkGet(recipes.map((r) => r.id))
    const newItems = items.filter((_, n) => !existingItems[n])
    const newRecipes = recipes.filter((_, n) => !existingRecipes[n])
    await db.prepItems.bulkAdd(newItems)
    await db.recipes.bulkAdd(newRecipes)
    await db.meta.put({ key: BAUKASTEN_META_KEY, value: today.toISOString() })
    return newItems.length + newRecipes.length
  })
}

export const TAGS_META_KEY = 'tidiedTags-v1'

/**
 * Räumt einmalig die Tags aller Rezepte auf (Aliase zusammenführen, z. B.
 * „Tacos“ → „Taco“) und vergibt fehlende Küchen per Stichwort-Erkennung.
 * Nur geänderte Rezepte bekommen ein neues `updatedAt` (→ Sync).
 * @returns Anzahl geänderter Rezepte.
 */
export async function tidyRecipeTagsIfNeeded(db: MealMatrixDB, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.meta], async () => {
    if (await db.meta.get(TAGS_META_KEY)) return 0
    const changed = []
    for (const r of await db.recipes.toArray()) {
      if (r.deletedAt) continue
      const tags = tidyRecipeTags(r)
      if (!sameTags(tags, r.tags)) changed.push({ ...r, tags, updatedAt: touchedAt(r, now.toISOString()) })
    }
    await db.recipes.bulkPut(changed)
    await db.meta.put({ key: TAGS_META_KEY, value: now.toISOString() })
    return changed.length
  })
}

export const KINDS_META_KEY = 'recipeKinds-v1'

/**
 * Ordnet einmalig alle Rezepte ohne Typ als Gericht oder Baustein ein
 * (Schätzung aus den Tags, im Editor änderbar).
 * @returns Anzahl als Baustein eingeordneter Rezepte.
 */
export async function classifyRecipeKindsIfNeeded(db: MealMatrixDB, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.meta], async () => {
    if (await db.meta.get(KINDS_META_KEY)) return 0
    const changed = (await db.recipes.toArray())
      .filter((r) => !r.deletedAt && !r.kind)
      .map((r) => ({ ...r, kind: guessRecipeKind(r), updatedAt: touchedAt(r, now.toISOString()) }))
    await db.recipes.bulkPut(changed)
    await db.meta.put({ key: KINDS_META_KEY, value: now.toISOString() })
    return changed.filter((r) => r.kind === 'component').length
  })
}

export const TAFEL_META_KEY = 'seededTafel'

/**
 * Ergänzt einmalig die Beispiel-Tafel (Raclette) samt ihrer Bausteine, auch in
 * bestehenden Datenbanken. Vorhandene IDs bleiben unangetastet.
 * @returns Anzahl neu angelegter Rezepte.
 */
export async function seedTafelIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.meta], async () => {
    if (await db.meta.get(TAFEL_META_KEY)) return 0
    const recipes = asSeedRecipes(createTafelRecipes(today))
    const existing = await db.recipes.bulkGet(recipes.map((r) => r.id))
    const fresh = recipes.filter((_, n) => !existing[n])
    await db.recipes.bulkAdd(fresh)
    await db.meta.put({ key: TAFEL_META_KEY, value: today.toISOString() })
    return fresh.length
  })
}

export const BLOCK_RECIPES_META_KEY = 'seededBlockRecipes'

/**
 * Ergänzt einmalig die Rezepte der aufwendigeren Bauküche-Bausteine (Saucen,
 * Röst-Proteine, Pickles …), auch in bestehenden Datenbanken. Vorhandene IDs
 * – auch gelöschte oder per Sync angekommene – bleiben unangetastet.
 * @returns Anzahl neu angelegter Rezepte.
 */
export async function seedBlockRecipesIfNeeded(db: MealMatrixDB, today: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.meta], async () => {
    if (await db.meta.get(BLOCK_RECIPES_META_KEY)) return 0
    const recipes = asSeedRecipes(createBlockRecipes(today))
    const existing = await db.recipes.bulkGet(recipes.map((r) => r.id))
    const fresh = recipes.filter((_, n) => !existing[n])
    await db.recipes.bulkAdd(fresh)
    await db.meta.put({ key: BLOCK_RECIPES_META_KEY, value: today.toISOString() })
    return fresh.length
  })
}

export const VEGGIE_SOURCE_META_KEY = 'vegetarianTagAndSources-v1'

/**
 * Einmalig: vergibt den eigenen Tag „Vegetarisch“ an alle Rezepte, deren
 * Original kein Fleisch enthielt, und trägt bei eingebauten Rezepten ohne
 * Quellenangabe die Quelle ein. Nur geänderte Rezepte bekommen ein neues
 * `updatedAt` (→ Sync), unveränderte Seeds behalten ihren alten Stand.
 * @returns Anzahl geänderter Rezepte.
 */
export async function tagVegetarianAndSourcesIfNeeded(db: MealMatrixDB, now: Date = new Date()): Promise<number> {
  return db.transaction('rw', [db.recipes, db.meta], async () => {
    if (await db.meta.get(VEGGIE_SOURCE_META_KEY)) return 0
    const changed: Recipe[] = []
    for (const r of await db.recipes.toArray()) {
      if (r.deletedAt) continue
      const tags = withDietTags(r.tags, r.baseDiet)
      // Eingebaute Rezepte bekommen ihre feste Quelle (bei Baukasten-Rezepten mit Link aufs Original).
      const source = r.source ? undefined : builtinRecipeSource(r.id)
      if (sameTags(tags, r.tags) && !source) continue
      changed.push({ ...r, tags, ...(source ? { source } : {}), updatedAt: touchedAt(r, now.toISOString()) })
    }
    await db.recipes.bulkPut(changed)
    await db.meta.put({ key: VEGGIE_SOURCE_META_KEY, value: now.toISOString() })
    return changed.length
  })
}
