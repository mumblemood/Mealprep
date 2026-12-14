# MealMatrix

Flexitarischer Essensplaner mit **Pre-Prep-Tresor**, **smarter Einkaufsliste** und einem **Swimlane-Kochmodus**, der parallele Arbeitsschritte zeitlich darstellt. Läuft komplett offline (IndexedDB) und kann optional über Supabase zwischen Geräten synchronisieren.

## Schnellstart

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Unit-Tests
npm run build      # Typecheck + Produktions-Build
```

Beim ersten Start werden Beispieldaten geladen: 3 Pre-Prep-Basen (Curry-Würfel, Pilz-Matsch, Kürbiscreme) und 4 Rezepte mit vollständigen Swimlane-Schritten.

## Features (Roadmap)

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Fundament: Vite/React/TS/Tailwind, Typen, Dexie, Seed-Daten, CI | ✅ |
| 2 | Pre-Prep-Tresor & Rezept-Editor inkl. JSON-Import/-Export | 🚧 |
| 3 | Swimlane-Kochmodus mit Live-Timern | ⏳ |
| 4 | Wochenplaner & smarte Einkaufsliste | ⏳ |
| 5 | Supabase-Sync & PWA-Feinschliff | ⏳ |

## Multi-Device-Sync (optional)

Ohne Konfiguration läuft MealMatrix im **Local-Modus**; Daten lassen sich per JSON exportieren/importieren. Für Supabase `.env.example` nach `.env.local` kopieren und `VITE_SUPABASE_URL` sowie `VITE_SUPABASE_ANON_KEY` setzen (Details folgen mit Phase 5).

## Projektstruktur

Siehe [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
