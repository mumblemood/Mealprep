import { absorbBaukastenOriginals } from './baukastenMerge'
import { sortCookingBasesIfNeeded } from './cookingBases'
import type { MealMatrixDB } from './database'
import { ensureMembership } from './members'
import {
  classifyRecipeKindsIfNeeded,
  SEED_META_KEY,
  seedBaukastenIfNeeded,
  seedBlockRecipesIfNeeded,
  seedIfNeeded,
  seedTafelIfNeeded,
  tagVegetarianAndSourcesIfNeeded,
  tidyRecipeTagsIfNeeded,
} from './seed'

/** Seeds, einmalige Migrationen und Pflege beim App-Start – in dieser Reihenfolge. */
const STEPS: readonly (readonly [name: string, run: (db: MealMatrixDB) => Promise<unknown>])[] = [
  ['Beispieldaten', seedIfNeeded],
  ['Baukasten', seedBaukastenIfNeeded],
  ['Tafel', seedTafelIfNeeded],
  ['Baustein-Rezepte', seedBlockRecipesIfNeeded],
  ['Tags', tidyRecipeTagsIfNeeded],
  ['Rezepttypen', classifyRecipeKindsIfNeeded],
  ['Quellen', tagVegetarianAndSourcesIfNeeded],
  ['Baukasten-Originale', absorbBaukastenOriginals],
  ['Kochbasen', sortCookingBasesIfNeeded],
  ['Haushalt', ensureMembership],
]

export interface Startup {
  /** Die App kann angezeigt werden. */
  ready: Promise<void>
  /** Alle Schritte sind durch (oder fehlgeschlagen) – ab hier darf der Sync starten. */
  settled: Promise<void>
}

/**
 * Bereitet die Datenbank vor. Auf einem schon eingerichteten Gerät genügt fürs
 * Anzeigen ein Lesezugriff auf `meta`; die Pflege-Schritte brauchen Schreibzugriff
 * und laufen im Hintergrund, damit ein blockierter Schreibzugriff (z. B. ein
 * zweites, eingefrorenes Fenster) den Start nicht aufhält. Nur der allererste
 * Start wartet auf die Beispieldaten.
 * @param onStep meldet den gerade laufenden Schritt (für den Hinweis bei hängendem Start).
 */
export function startDatabase(db: MealMatrixDB, onStep: (step: string) => void = () => {}): Startup {
  onStep('Datenbank öffnen')
  const seeded = db.open().then(async () => {
    onStep('Datenbank lesen')
    return Boolean(await db.meta.get(SEED_META_KEY))
  })
  const settled = seeded
    .then(async () => {
      for (const [name, run] of STEPS) {
        onStep(name)
        await run(db)
      }
    })
    .catch((err: unknown) => console.error('Start-Schritt fehlgeschlagen', err))
  const ready = seeded.then(
    (isSeeded) => (isSeeded ? undefined : settled),
    () => undefined,
  )
  return { ready, settled }
}
