# Architektur

## Überblick

```
React-UI (features/, components/)
   │  useLiveQuery (reaktiv)
   ▼
Dexie / IndexedDB (src/db)  ◄── primäre Datenquelle, offline
   │  SyncAdapter (src/db/syncAdapter.ts)
   ▼
Local-Fallback (JSON-Export/-Import)  |  Supabase (Phase 5)
```

**Local-first:** Alle Lese- und Schreibzugriffe gehen gegen IndexedDB. Der Sync-Adapter gleicht im Hintergrund ab; die App funktioniert ohne ihn vollständig.

## Verzeichnisse

| Pfad | Zweck |
|---|---|
| `src/types/` | Domänen-Typen (PrepItem, Recipe, RecipeStep, PlannedMeal, ShoppingCheck, Sync) |
| `src/db/database.ts` | Dexie-Schema `MealMatrixDB` |
| `src/db/seed.ts` | Einmaliges Seeding beim ersten Start (Marker in `meta`) |
| `src/db/snapshot.ts` | Snapshot-Export, Validierung, Last-Write-Wins-Merge |
| `src/db/syncAdapter.ts` | Abstrakte Sync-Schicht + Local-Adapter |
| `src/db/repositories.ts` | Schreib-/Lesefunktionen (Soft-Delete, Bestands-Anpassung, Rezept-Import) |
| `src/seed/initialData.ts` | Beispiel-Basen & -Rezepte |
| `src/lib/` | Pure Fachlogik (Datum, Haltbarkeits-Ampel, später Zeitplan & Einkaufsliste) |
| `src/components/` | Wiederverwendbare UI-Bausteine |
| `src/components/ui/` | Button, Field, Sheet, PageHeader |
| `src/features/vault/` | Pre-Prep-Tresor: Ampel, Filter, +/- Bestand, Formular |
| `src/features/recipes/` | Rezeptliste (Suche, Filter, JSON-Import/-Export), Detail mit Swimlane-Vorschau, Editor |

## Datenmodell

- **PrepItem** – vorgekochte Basis mit `portionsAvailable`, `frozenDate`, `shelfLifeDays`. Ampel: `fresh` / `useSoon` (≤ max(7 Tage, 20 % der Haltbarkeit)) / `expired`.
- **Recipe** – vegetarische/vegane Basis (`baseDiet`), `ingredients` für `servings` Portionen, `optionalAddons` (Zutaten pro Add-on-Portion), `usablePrepBases` (Verbrauch pro Portion), `steps`.
- **RecipeStep** – Swimlane-Schritt mit `lane`, `startMinute`, `durationMinutes`, `dependsOn`. `skippableWithPrepBaseId` lässt den Schritt bei aktiver Basis entfallen; `isAddonStep` + `addonId` blendet ihn mit dem Add-on ein/aus.
- **Ingredient.coveredByPrepBaseId** – Zutat steckt bereits in der Basis und fällt bei aktiver Basis aus der Einkaufsliste.
- **PlannedMeal** – Datum + Slot (Mittag/Abend), Portionen, Add-on-Auswahl, `usePrepBase`.
- **ShoppingCheck** – persistierter Abhak-Status, Schlüssel = normalisierter Name + Einheit.

## Sync-Strategie

Jede Entität trägt `updatedAt` (und optional `deletedAt` für Soft-Deletes). Zusammengeführt wird per **Last-Write-Wins** (`mergeTables`). Derselbe Mechanismus dient dem JSON-Import und dem späteren Supabase-Pull.

## Rezept-Import/-Export

`parseRecipeImport` (`src/lib/recipeValidation.ts`) akzeptiert ein einzelnes Rezept, ein Array, `{ recipes: [...] }` oder einen kompletten Snapshot. Jedes Rezept wird normalisiert (fehlende Felder bekommen Defaults) und fachlich geprüft (Namen, Dauern, unbekannte Abhängigkeiten, Zyklen, Add-on-Verweise). Ungültige Rezepte werden übersprungen und gemeldet.

## Routing

Hash-basiert (`#/vault`, `#/recipes`, `#/recipes/new`, `#/recipes/:id`, `#/recipes/:id/edit`, …) – ohne Server-Rewrites, ideal für statisches Hosting und PWA.
