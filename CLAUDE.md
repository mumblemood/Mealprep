# CLAUDE.md – Arbeitsregeln für Bauküche (früher MealMatrix)

Bauküche (früher MealMatrix) ist ein local-first PWA-Essensplaner (React 19, TypeScript strict, Vite, Tailwind v4, Dexie).
Architektur-Details: `docs/ARCHITECTURE.md`.

## Befehle
- `npm run dev` – Dev-Server
- `npm run typecheck` – `tsc -b` (strict, `noUncheckedIndexedAccess`)
- `npm test` – Vitest (jsdom + fake-indexeddb)
- `npm run build` – Typecheck + Produktions-Build. Muss vor jedem Commit grün sein.

## Konventionen
- Sprache der UI, Seed-Daten und Kommentare: **Deutsch**. Code-Bezeichner: Englisch.
- Domänen-Typen nur in `src/types/` definieren und über `src/types/index.ts` importieren.
- Datenzugriff ausschließlich über `src/db/`. Komponenten lesen reaktiv mit `useLiveQuery`.
- Jede persistierte Entität trägt `updatedAt` (ISO); bei jeder Änderung neu setzen – der Sync arbeitet Last-Write-Wins.
- Dexie-Schema nie in bestehender `version(n)` ändern, sondern neue Version mit Upgrade anlegen.
- Reine Fachlogik (Zeitberechnung, Einkaufsliste, Haltbarkeit) gehört in `src/lib/` als pure Funktionen mit Tests daneben (`*.test.ts`).
- Interne Namen mit `mealmatrix` (IndexedDB `mealmatrix`, Header `x-mealmatrix-space`, SQL-Funktionen, Snapshot-Marker `app: 'mealmatrix'`, `MealMatrixDB`) bleiben bestehen: Umbenennen würde lokale Daten, Sync und alte Sicherungen brechen. Sichtbar heißt die App überall „Bauküche“.
- Seed-IDs (`SEED_PREP_IDS`, `SEED_RECIPE_IDS`) sind stabil – nicht umbenennen.
- Mobile-first: Touch-Ziele ≥ 44 px, große Schrift im Koch-Modus.
- Sync: neue persistierte Tabellen müssen in `SYNC_TABLES`, `REMOTE_TABLE` (`syncAdapter.ts`), `SyncTables` und `supabase/schema.sql` ergänzt werden.
- Keine Secrets committen; Supabase-Werte nur über `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
