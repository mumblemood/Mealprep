# MealMatrix

Flexitarischer Essensplaner mit **Baukasten-Tresor**, **smarter Einkaufsliste** und einem **Swimlane-Kochmodus**, der parallele Arbeitsschritte zeitlich darstellt. Läuft komplett offline (IndexedDB) und kann optional über Supabase zwischen Geräten synchronisieren.

## Schnellstart

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Unit-Tests
npm run build      # Typecheck + Produktions-Build
```

Beim ersten Start werden Beispieldaten geladen: 3 Baukasten-Basen (Curry-Würfel, Pilz-Matsch, Kürbiscreme) und 4 Rezepte mit vollständigen Swimlane-Schritten.

## Features (Roadmap)

| Phase | Inhalt | Status |
|---|---|---|
| 1 | Fundament: Vite/React/TS/Tailwind, Typen, Dexie, Seed-Daten, CI | ✅ |
| 2 | Baukasten-Tresor & Rezept-Editor inkl. JSON-Import/-Export | ✅ |
| 3 | Swimlane-Kochmodus mit Live-Timern | ✅ |
| 4 | Wochenplaner & smarte Einkaufsliste | ✅ |
| 5 | Supabase-Sync & PWA-Feinschliff | ✅ |

## Live-Version (GitHub Pages)

**https://mumblemood.github.io/Mealprep/** – auf dem Handy öffnen und „Zum Startbildschirm hinzufügen“ (Android/Chrome bietet auch „App installieren“ an).

Jeder Push auf `main` baut und veröffentlicht die App automatisch (`.github/workflows/deploy.yml`). Der Build läuft mit `VITE_BASE=/<Repo-Name>/`, Service Worker und Manifest sind auf diesen Unterpfad begrenzt. Optional können `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` als Repository-Variablen (Settings → Secrets and variables → Actions → Variables) hinterlegt werden; sie belegen dann die Sync-Einstellungen vor.

Lokal mit Unterpfad testen: `VITE_BASE=/Mealprep/ npm run build && VITE_BASE=/Mealprep/ npm run preview`.

## Multi-Device-Sync (optional)

Ohne Konfiguration läuft MealMatrix im **Local-Modus**: alles bleibt in IndexedDB, Austausch zwischen Geräten per *Sync → Alles exportieren / Sicherung importieren*.

Für automatischen Sync über Supabase:

1. Supabase-Projekt anlegen und `supabase/schema.sql` im **SQL-Editor** ausführen (idempotent, kann erneut laufen).
   Automatisch: Repository-Secret `SUPABASE_DB_URL` (Connection-String des *Session pooler*, Project Settings → Database → Connect) anlegen. Dann spielt `.github/workflows/supabase-schema.yml` das Schema bei jeder Änderung auf `main` ein; einmalig von Hand über Actions → „Supabase-Schema einspielen“ → *Run workflow*.
2. Projekt-URL und **anon public key** unter *Project Settings → API* kopieren.
3. In der App unter **Sync** URL und Key eintragen (oder per `.env.local` als `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` vorbelegen), eine **Sync-Raum-ID** erzeugen, „Sync aktivieren“ und speichern.
4. Auf jedem weiteren Gerät dieselben Werte inkl. Sync-Raum-ID eintragen.

> Die Sync-Raum-ID ist das Geheimnis, das deine Daten schützt: Wer URL, Anon-Key **und** ID kennt, kann den Raum lesen und schreiben. Teile sie nur mit deinen eigenen Geräten.

Konflikte löst die App per Last-Write-Wins (der jüngere Stand gewinnt), Löschungen werden als Soft-Delete übertragen.

## PWA

`npm run build` erzeugt Service Worker und Manifest (`vite-plugin-pwa`). Nach dem ersten Laden funktioniert die App komplett offline; neue Versionen werden per Hinweis „Aktualisieren“ angeboten. Installation über den Browser („Zum Startbildschirm hinzufügen“) oder den Button unter *Sync → App*.

## Projektstruktur

Siehe [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
