# Architektur

## Überblick

```
React-UI (features/, components/)
   │  useLiveQuery (reaktiv)
   ▼
Dexie / IndexedDB (src/db)  ◄── primäre Datenquelle, offline
   │  SyncAdapter (src/db/syncAdapter.ts)
   ▼
Local-Fallback (JSON-Export/-Import)  |  Supabase (PostgREST, supabase/schema.sql)
```

**Local-first:** Alle Lese- und Schreibzugriffe gehen gegen IndexedDB. Der Sync-Adapter gleicht im Hintergrund ab; die App funktioniert ohne ihn vollständig.

## Verzeichnisse

| Pfad | Zweck |
|---|---|
| `src/types/` | Domänen-Typen (PrepItem, Recipe, RecipeStep, PlannedMeal, ShoppingCheck, Sync) |
| `src/db/database.ts` | Dexie-Schema `MealMatrixDB` |
| `src/db/seed.ts` | Einmaliges Seeding beim ersten Start (Marker in `meta`); `seedBaukastenIfNeeded` ergänzt das Baukasten-Paket einmalig auch in bestehenden Datenbanken (eigener Marker, vorhandene IDs bleiben unangetastet) |
| `src/db/snapshot.ts` | Snapshot-Export, Validierung, Last-Write-Wins-Merge |
| `src/db/syncAdapter.ts` | Sync-Adapter: Local-Fallback + Supabase (PostgREST per `fetch`, ohne SDK) |
| `src/db/syncEngine.ts` | Ein Abgleich: Push seit letztem Push, Pull seit Server-Cursor, LWW-Merge; Konfiguration |
| `src/db/sync.ts` | Laufzeit: Status-Store, Debounce nach Änderungen (Dexie-Hooks), Intervall, online/Fokus |
| `supabase/schema.sql` | Tabellen, RLS pro Sync-Raum, LWW-Trigger |
| `src/db/repositories.ts` | Schreib-/Lesefunktionen (Soft-Delete, Bestands-Anpassung, Rezept-Import) |
| `src/seed/initialData.ts` | Beispiel-Basen & -Rezepte |
| `src/seed/baukasten.ts` | Baukasten nach Ethan Chlebowski: 10 Bausteine (Reis, Bohnen, Saucen, Pickles …, ohne Bestand) + 9 Rezepte inkl. Prep-Session; stabile IDs `BAUKASTEN_PREP_IDS`/`BAUKASTEN_RECIPE_IDS` |
| `src/lib/baukasten.ts` | Rückwärts-Index Baustein → Rezepte („Passt auch zu“ im Rezept, „Für:“ im Vorrat) |
| `src/lib/` | Pure Fachlogik (Datum, Haltbarkeits-Ampel, später Zeitplan & Einkaufsliste) |
| `src/components/` | Wiederverwendbare UI-Bausteine |
| `src/features/cook/` | Swimlane-Kochmodus: Zeitstrahl, Fokus-Ansicht, parallele Timer (Ton, Vibration, Wake-Lock) |
| `src/features/planner/` | Wochenplaner (Mo–So × Frühstück/Mittag/Snack/Abend, im Haushalt ein- und ausschaltbar), Mahlzeit-Editor, „Gekocht“ bucht Basen ab |
| `src/features/shopping/` | Einkaufsliste mit Zeitraumwahl, Kategorien, Abhaken |
| `src/features/settings/` | Optionen: Übersicht `#/settings` mit Unterseiten `features`, `meals`, `household`, `sync`, `backup`, `app`, `suggest` (`#/settings/<id>`) |
| `src/components/ui/` | Button, Field, Sheet, PageHeader |
| `src/features/builder/` | Bauküche: Baukasten (Slot-Karussells, Teller-Vorschau, Swap, Fokus, Schärfe), Filter „Aus Vorrat“ (Karussells je Slot auf Vorhandenes, Prozent am Teller), Rezeptbuch mit Einkauf, Koch-Modus |
| `src/features/vault/` | Vorrat: Lebensmittel-Karten mit Einlagerungen, Lagerort-/Gefrierübersicht, „Zuerst verbrauchen“, Einlagern, Schnellerfassung (Foodsharing) |
| `src/lib/stock.ts` | Pure Vorratslogik: Haltbarkeits-Richtwerte, FIFO-Entnahme, Lagerort-Übersicht, Etiketten-Code |
| `src/db/stockAggregate.ts` | Leitet Bestand/Datum der Lebensmittel aus den Einlagerungen ab |
| `src/lib/recipeLinkImport.ts` + `src/db/recipeLink.ts` + `supabase/functions/recipe-import/` | Rezept per Link oder als Text (`recipeFromText`, Route `#/recipes/paste`, alles hinter dem einen „+“ der Bibliothek in `AddRecipeSheet`): Edge Function lädt die Seite (CORS) und liefert schema.org-JSON-LD; die App baut daraus einen Entwurf (Zutaten-Parser inkl. US-Maße, Fleisch, Fisch und Fleischbrühe bleiben in der Zutatenliste und bestimmen `baseDiet` (`ingredientDiet`), Bild, Quelle, Schrittkette) und zeigt ihn im Editor. Zugang nur mit bekannter Sync-Raum-ID. Gegliedertes Markdown (`## Zutatenliste` mit `###`-Abschnitten, `### 1. …` je Schritt, `## Tipps & Tricks`) liest `recipeNodeFromText` ebenso; Varianten-Abschnitte werden Add-ons, Tipps landen in `Recipe.tips`, Zutaten ohne Menge haben `amount: 0` („nach Bedarf“). Ein Kopfblock mit `Portionen`, `Typ`, `Gang`, `Ernährung`, `Tags`, `Quelle`, `Video` ist optional. „Datei importieren“ öffnet `.md`/`.txt` als solchen Entwurf. Auch per „Teilen“ (Web Share Target `?url=`/`?text=`). |
| `src/lib/geminiSkill.ts` + `src/features/recipes/GeminiVideoImport.tsx` | Rezept aus YouTube-Video (Route `#/recipes/video`): Skill bzw. Prompt für die Gemini-App zum Kopieren. Gemini gibt das Markdown-Format aus, das `recipeFromText` liest; die erlaubten Tags kommen aus `recipeTags.ts`, das Beispiel im Prompt läuft im Test durch den echten Import. |
| `src/features/recipes/` | Rezeptbibliothek (Küchen-Kacheln, Schnellfilter, Facetten, Suche mit Tag-Vorschlägen, Favoriten, JSON-Import/-Export), Detail mit Swimlane-Vorschau, Editor |

## Datenmodell

- **PrepItem** – Lebensmittel im Vorrat: vorgekochte Basis (`kind: 'prep'`) oder Produkt (`'product'`, z. B. aus Foodsharing). `shelfLifeDays` ist die Standard-Haltbarkeit gefroren. `portionsAvailable` und `frozenDate` sind **abgeleitet** (Summe bzw. ältestes Datum der aktiven Einlagerungen), damit Planer, Einkaufsliste und Kochmodus unverändert lesen können.
- **StockBatch** – eine Einlagerung (Charge): `quantity`/`initialQuantity`, `storedDate`, `expiresOn` (berechnet oder MHD), `location` (Gefrierschrank/Kühlschrank/Vorratsschrank), optional `compartment`, `source` (selbst gekocht, Foodsharing, gekauft …). Menge 0 = aufgebraucht (bleibt für „Rückgängig“ erhalten). Ampel je Einlagerung: `fresh` / `useSoon` (≤ max(7 Tage, 20 % der Haltbarkeit)) / `expired`.
- **Recipe** – Basis vegetarisch, vegan, mit Fleisch oder mit Fisch (`baseDiet`, ohne Add-ons), `ingredients` für `servings` Portionen, `optionalAddons` (Zutaten pro Add-on-Portion), `usablePrepBases` (Verbrauch pro Portion), `steps`.
- **RecipeStep** – Swimlane-Schritt mit `lane`, `startMinute`, `durationMinutes`, `dependsOn`. `skippableWithPrepBaseId` lässt den Schritt bei aktiver Basis entfallen; `isAddonStep` + `addonId` blendet ihn mit dem Add-on ein/aus.
- **Ingredient.coveredByPrepBaseId** – Zutat steckt bereits in der Basis und fällt bei aktiver Basis aus der Einkaufsliste.
- **PlannedMeal** – Datum + Slot (Mittag/Abend), Portionen, Add-on-Auswahl, `usePrepBase`.
- **ShoppingCheck** – persistierter Abhak-Status, Schlüssel = normalisierter Name + Einheit.

## Sync-Strategie

Jede Entität trägt `updatedAt` (und optional `deletedAt` für Soft-Deletes). Zusammengeführt wird per **Last-Write-Wins** (`mergeTables`, nur echt neuere Stände überschreiben). Derselbe Mechanismus dient dem JSON-Import und dem Supabase-Pull.

**Supabase-Modell:** pro Tabelle `(space_id, id, data jsonb, updated_at, deleted_at, server_updated_at)`. Die App schickt die Sync-Raum-ID im Header `x-mealmatrix-space`; RLS erlaubt nur Zeilen dieses Raums (kein DELETE). Ein Trigger verwirft Updates mit älterem `updated_at` (LWW auch serverseitig) und setzt `server_updated_at`, das als Pull-Cursor dient – damit gehen keine Änderungen verloren, wenn Geräte-Uhren abweichen.

**Ablauf (`runSync`):** lokale Zeilen mit `updatedAt` > letzter Push → Upsert; dann Zeilen mit `server_updated_at` > Cursor holen und mergen. Angestoßen 2 s nach lokalen Änderungen, minütlich, beim Online-Werden und beim Zurückkehren in die App.

**Haushalt (mehrere Personen in einem Sync-Raum):**
- *Geteilt:* Vorrat (Lebensmittel, Einlagerungen, Bewegungen), Wochenplan, Abhak-Status der Einkaufsliste, Rezepte (auch private Importe), Kombis, Haushalts-Einstellungen.
- *Pro Person:* Favoriten (`favorites`, ID = `<name>:<rezeptId>`); der Name liegt gerätelokal in `meta.personName` und wird beim Start abgefragt (`PersonPrompt`). Ernährungs-Vorfilter (`settings`, Zeile `person:<name>`, Zugriff über `src/db/diet.ts`; ohne Namen gerätelokal in `meta.deviceDiet`).
- *Pro Gerät:* Sync-Zugang, Cursor, Seed-Marker, Bauküche-Entwurf. Die „Ist da“-Liste des Kühlschranks ist synchronisiert (`pantry`).
- *Bewegungsbuch:* Entnahmen, Korrekturen und „Gekocht“ sind eigene Einträge in `stockMovements`; `StockBatch.quantity` = `initialQuantity` + Summe der aktiven `delta` und wird wie `PrepItem.portionsAvailable`/`frozenDate` lokal ohne neues `updatedAt` abgeleitet (`recomputeStock`). „Gekocht“-Bewegungen haben die ID `cook-<mahlzeit>-<charge>`, doppeltes Kochen auf zwei Geräten zählt einmal; „Rückgängig“ löscht sie weich. Einlagerungen ohne Bewegungen (alte Sicherungen/App-Versionen) werden mit `mig-<charge>` übernommen.
- *Seeds* tragen `updatedAt = 2000-01-01` (`SEED_UPDATED_AT`), damit ein neues Gerät nie Haushaltsdaten überschreibt.
- Mehrere Mahlzeiten im selben Slot werden alle angezeigt (mit Hinweis).

**Sicherheit:** Die Sync-Raum-ID ist ein geteiltes Geheimnis (24 Zeichen, ~118 Bit). Für Mehrbenutzer-Szenarien wäre Supabase Auth mit `auth.uid()`-Policies der nächste Schritt.

## Zeitplan im Kochmodus (`src/lib/schedule.ts`)

Ohne Abkürzungen entspricht der Ablauf exakt den `startMinute`-Werten des Rezepts. Sobald Schritte entfallen (aktive Baukasten-Basis) oder Add-on-Schritte ein-/ausgeblendet werden, wird neu gerechnet:

1. **Graph:** Kanten aus `dependsOn` plus Reihenfolge in der Spur *Vorbereitung* (nur zwei Hände). Herd, Ofen und Finish dürfen parallel laufen. Entfallene Schritte werden herausgenommen, ihre Vorgänger direkt mit ihren Nachfolgern verbunden.
2. **Gesamtdauer** = kritischer Pfad (frühester Start ohne Puffer).
3. **Layout:** Jeder Schritt startet so spät, wie es die vom Autor gesetzten Abstände zu seinen Nachfolgern verlangen (`Gesamtdauer − Rest bis Ende`), aber nie vor seinen Vorgängern. So landen z. B. die Spätzle weiterhin kurz vor dem Anrichten.

`savedMinutes` = Dauer ohne Basen − Dauer mit Basen; das nutzt später auch der Wochenplaner („spart X Min.“). Route: `#/recipes/:id/cook[/p1-a0-s4[/:mealId]]` (Voreinstellungen Baukasten/Add-ons/Portionen).

**Zutaten** (`src/lib/cookIngredients.ts`): auf die gekochten Portionen umgerechnet, oben im Kochmodus und jederzeit über die Leiste „Zutaten“ abhakbar. Aktive Basen ersetzen die Zutaten, die sie abdecken; Add-ons nehmen die im Plan gebuchten Portionen. Die Häkchen gelten wie die der Schritte nur für die Koch-Sitzung (`useCookSession`).

## Vorrat & Einlagerungen

- **Entnahme** (`consumeItem`, „Gekocht“ im Planer) nimmt immer zuerst, was zuerst abläuft (`planConsumption`, FIFO). `PrepConsumption.batches` merkt sich die Chargen, damit **Rückgängig** genau dorthin zurückbucht.
- **Ableitung:** Jede Schreibfunktion in `repositories.ts` ruft `recomputeStock` in derselben Transaktion auf. Nach `mergeTables` (Sync/Import) wird ohne neuen Zeitstempel nachgerechnet – jedes Gerät kommt aus denselben Chargen zum selben Ergebnis. Gleichzeitig auf zwei Geräten eingelagerte Chargen bleiben so beide erhalten (vorher hätte LWW auf dem Zähler eine überschrieben).
- **Migration (Dexie v2):** Bestand > 0 wird zu einer Gefrierschrank-Charge mit deterministischer ID `batch-<itemId>`, damit mehrere Geräte beim Upgrade dieselbe Charge erzeugen.
- **Schnellerfassung** (`bulkIntake`): gemeinsame Angaben (Datum, Ort, Fach, Herkunft) + Zeilen; gleichnamige Lebensmittel mit gleicher Einheit werden ergänzt, andere neu angelegt.

## Baukasten im Wochenplan (`src/lib/planning.ts`)

`allocatePrep` verteilt den Tresor-Bestand chronologisch (Datum, Mittag vor Abend) auf alle noch nicht gekochten Mahlzeiten ab heute, die „Vorhandene Baukasten-Basis verwenden“ aktiv haben. Eine Basis gilt pro Mahlzeit ganz oder gar nicht als abgedeckt. Erst beim Klick auf **Gekocht** wird tatsächlich abgebucht (`markMealCooked`); die abgebuchten Mengen werden in `consumedPrep` gemerkt, damit **Rückgängig** sie zurückbuchen kann.

## Tags und Filter der Rezeptbibliothek (`src/lib/recipeTags.ts`, `src/lib/recipeFilter.ts`)

- **Tags bleiben Strings** am Rezept. `TAG_GROUPS` ordnet sie in Küche, Gerichtart, Zubereitung, Eigenschaften und Quelle, mit Symbol (Emoji) und Aliasen. `normalizeTags` führt Schreibweisen zusammen („Tacos“ → „Taco“, „Proteinreich“ → „High-Protein“) und lässt „Asiatisch“ neben einer konkreten asiatischen Küche weg. Unbekannte Tags landen unter „Weitere Tags“.
- **Küchen:** `CUISINES` (Deutsch … Afrikanisch) mit Kachelfarbe. `detectCuisines` erkennt eine Küche per Stichwort (Name → Beschreibung → Zutaten). Das läuft einmalig für alle Rezepte (`tidyRecipeTagsIfNeeded`, Marker `tidiedTags-v1`); der Import räumt nur Tags auf und übernimmt die Küche aus der Datei.
- **Facetten:** `tag:<Tag>`, `diaet:vegan`, `zeit:20|45` (aus `nominalDuration`), `fav` (`Recipe.favorite`), `vorrat` (eine Baukasten-Basis hat genug Portionen). Innerhalb einer Gruppe ODER, zwischen Gruppen UND. `filterRecipes` zählt je Facette die Treffer im Kontext der übrigen Auswahl, leere Kombinationen werden ausgegraut.
- Suchtext und aktive Filter liegen im `sessionStorage`, damit „Rezept öffnen → zurück“ die Auswahl behält. Aufgeklappte Dubletten und nachgeladene Rezepte merkt sich `useEntryState` je Verlaufseintrag.
- **Zurück** (`src/lib/useHashRoute.ts`): `navigateBack` geht immer zur vorherigen Seite im Verlauf, die übergebene Seite ist nur der Ersatz ohne Vorgängerin. Weiterleitungen nutzen `navigateReplace`, gespeicherte oder gelöschte Formulare `navigateBackTo`.
- **Zurück-Taste bei offenem Fenster** (`src/lib/useCloseRequest.ts`): Auf Android schließt sie nur das oberste Fenster, ohne den Verlauf zu berühren (`CloseWatcher` des Browsers). `Sheet` bringt das mit; ein eigener Vollbild-Dialog ruft `useCloseRequest(onClose)` selbst auf.

## Rezepttypen

`Recipe.kind`: **Gericht** (`dish`, Standard), **Baustein** (`component`, fertig auf den Teller: Reis, Sauce, Beilage), **Kochbasis** (`base`, wird mitgekocht: Geschmackswürfel, Currypaste, Brühe) und **Tafel** (`platter`, z. B. Raclette, Fondue, Tapas). Eine Tafel verweist in `components` auf andere Rezepte (`portionsPerServing` = Portionen des Bausteins je Person) und hat eigene Zutaten pro Portion. Die Einkaufsliste rechnet die Zutaten der Bausteine mit (eine Ebene tief, keine verschachtelten Tafeln). Beispiel-Tafel: `src/seed/tafel.ts` (`seedTafelIfNeeded`).

**Kochbasen** (`src/lib/cookingBases.ts`, `src/db/cookingBases.ts`): Bausteine mit `alsoBase` (z. B. Pesto) stehen in beiden Listen. Nennt ein Gericht eine Kochbasis als Zutat, verknüpft `linkCookingBases` beide über einen Vorratseintrag (`prep-base-<Rezept-ID>`, gezählt in Würfeln/Portionen) mit `usablePrepBases` und `coveredByPrepBaseId` – Einkaufsliste, Planer und Abbuchung laufen damit wie bei Baukasten-Basen. Läuft nach jedem Import; vorhandene Daten sortiert `sortCookingBasesIfNeeded` einmalig um. Kochbasen erscheinen nicht in der Bauküche und nicht in der Rezeptauswahl des Planers.

## Einkaufsliste (`src/lib/shoppingList.ts`)

1. Zutaten aller ungekochten Mahlzeiten im Zeitraum, skaliert mit `servings / recipe.servings`.
2. Add-on-Zutaten × gebuchte Add-on-Portionen.
3. Zutaten mit `coveredByPrepBaseId` entfallen, wenn `allocatePrep` die Basis für diese Mahlzeit abdeckt (separat als „Nicht kaufen“ angezeigt).
4. Zusammenführen nach normalisiertem Namen + Einheit (kg→g, l→ml), Gruppierung nach `SHOPPING_CATEGORIES`.
5. Abhak-Status liegt in `shoppingChecks` (Schlüssel = Name|Einheit) und wird über `pushChanges` (`src/db/sync.ts`) an den Sync-Adapter gereicht.
6. **Eigene Artikel** (`ShoppingExtra`, Dexie-Tabelle `shoppingExtras` ab Version 4, synchronisiert als `shopping_extras`): Freitext oder Foto eines handgeschriebenen Zettels (Data-URL, max. 1600 px). Unabhängig vom Zeitraum; bleiben stehen, bis sie abgehakt und über „Erledigte entfernen“ weich gelöscht werden (das Foto wird dabei verworfen). Zugriff über `src/db/shoppingExtras.ts`.
7. **Verknüpfung mit dem Plan:** `ShoppingListItem.mealIds` nennt die Mahlzeiten hinter einem Eintrag. Die Einkaufsliste springt damit zu `#/planner/:datum/meal/:mealId` (Detailansicht offen). Umgekehrt zeigt `MealShoppingSection` in der Detailansicht die Einträge der Mahlzeit (Mengen der ganzen Kalenderwoche) mit denselben Zeilen (`ShoppingItemRow`). In der Wochenübersicht ist der Einkaufswagen nur ein Info-Symbol; übernommen und entfernt wird in der Detailansicht oder gesammelt über „Woche auf die Einkaufsliste“.
8. **„Schon da?“** (`src/lib/shoppingStock.ts`): Einträge, die als „Ist da“ angetippt sind, als Produkt mit Bestand im Vorrat liegen oder als Gewürz „Da“ im Regal stehen, wandern in einen eigenen Abschnitt unter der Liste – sichtbar, mit dem Namen aus dem Vorrat und „Doch kaufen“ (`ShoppingCheck.buyFor` = Mahlzeiten, für die das gilt). Der Abgleich (`isSameFood`, `isSameSpice`) ist strenger als der für „% aus Vorrat“. Abgehaktes und eigene Artikel bleiben, wo sie sind; vorgekochte Basen regelt Punkt 3.

## Rezept-Import/-Export

`parseRecipeImport` (`src/lib/recipeValidation.ts`) akzeptiert ein einzelnes Rezept, ein Array, `{ recipes: [...] }` oder einen kompletten Snapshot. Jedes Rezept wird normalisiert (fehlende Felder bekommen Defaults) und fachlich geprüft (Namen, Dauern, unbekannte Abhängigkeiten, Zyklen, Add-on-Verweise). Ungültige Rezepte werden übersprungen und gemeldet.

`importRecipes` plant den Import mit `planRecipeImport` (`src/lib/recipeDuplicates.ts`): gleiche ID aktualisiert das Rezept, ein schon vorhandenes Bild bleibt dabei erhalten; ein anderes Rezept mit gleichem Namen (Vergleich ohne Groß-/Kleinschreibung, Umlaute, Satzzeichen und Klammerzusätze) gilt als Dublette und wird übersprungen. Ein optionales `images: { [rezeptId]: url }` in der Importdatei ergänzt Bilder vorhandener Rezepte (z. B. der eingebauten), die noch keins haben. Die Rezeptliste weist auf bereits vorhandene Dubletten hin.

### Rezeptbilder

`Recipe.imageUrl` (optional) ist eine http(s)-URL – beim Import das Bild der Quelle – oder ein eigenes Foto als `data:image/jpeg`-URL, das `imageFileToDataUrl` beim Auswählen auf max. 1024 px verkleinert. Ohne Bild oder wenn das Bild nicht lädt, zeigt `RecipeImage` einen aus dem Namen erzeugten SVG-Platzhalter (`src/lib/recipeImages.ts`). Das Feld liegt im JSONB-Datensatz, Schema und Dexie-Version bleiben unverändert.

## Routing

Hash-basiert (`#/planner/:montag`, `#/shopping/:von/:bis`, `#/vault` (Vorrat), `#/recipes`, `#/recipes/new`, `#/recipes/:id`, `#/recipes/:id/edit`, …) – ohne Server-Rewrites, ideal für statisches Hosting und PWA.

## Bauküche (Baukasten-Prinzip)

Gerichte bestehen aus fünf Slots: **Basis, Protein, Gemüse, Sauce, Finish** (Finish optional). Der Baustein-Katalog ist statisch (`src/seed/modules.ts`, stabile IDs `b-*`, `p-*`, `v-*`, `s-*`, `f-*`); jeder Baustein trägt Küchen, Geschmack/Textur, Diät, Allergene, Nährwerte und Kosten pro Portion, Garmethode mit Vorbereitungs- und Garzeit, Einkaufszutaten und Radar-Stichworte. `prepItemId` verknüpft ihn optional mit einem vorgekochten Baustein im Vorrat.

- **Match-Score** (`src/lib/combo.ts`, `flavorMatch`): Anteil der dominanten Küche + Abdeckung durch die zwei stärksten Küchen + Bonus für Säure/Crunch/Umami/Frische/Cremigkeit, minus Strafpunkte aus Konfliktregeln (Fermentiertes + Milchiges, Fisch + Käse/Sahne, doppelte Schärfe ab Schärfegrad 2, zu cremig, zu süß, keine Säure, kein Crunch, Stilbruch). Label: reine Küche, „A-B-Fusion“ oder „Freestyle“.
- **Fokus** (Ausgewogen, High Protein, Ballaststoffe, Budget) sortiert die Karussells und skaliert Mengen (High Protein: Protein ×1,35, Basis ×0,85; Ballaststoffe: Gemüse ×1,4).
- **1-Tap-Swap** (`swapOptions`): Alternativen im Slot nach Passender/Vegan/Allergenfrei/Günstiger mit Score-Veränderung.
- **Kühlschrank-Radar** (`fridgeSuggestions`): Slots mit Treffern werden auf Treffer beschränkt, alle Kombinationen bewertet (Match + 14 je verbrauchter Zutat − 5 je fehlendem Pflicht-Baustein), dann das beste Finish ergänzt. Stichworte lassen sich aus dem Vorrat übernehmen.
- **Koch-Modus** (`src/lib/comboCook.ts`): Handarbeit läuft nacheinander (zuerst für die längsten Garzeiten), Garzeiten parallel und so spät wie möglich, damit alles gleichzeitig fertig ist. Schritte bekommen „Während der Reis quillt“-Hinweise; der Garzeit-Anker ist der Baustein mit der längsten Garzeit. Timer über `useCookSession`.
- **Einkauf** (`src/lib/comboShopping.ts`): bündelt Zutaten mehrerer Kombis; vorgekochte Bausteine mit genug Portionen entfallen, Zutaten mit passendem Vorratsnamen werden markiert.
- **Batch-Split** (`batchSplit`): Protein und Sauce für drei Tage, Basis wechselt (Bowl → Wrap → Salat).
- **Zufallsteller** (`randomPicks`): zieht mehrere zufällige vollständige Kombis und nimmt die mit dem besten Match; die aktuelle Kombi wird nicht wiederholt. Gewürfelt wird nur aus `rollPool` (`src/lib/pantry.ts`): erst Ernährung, dann „Aus Vorrat“; fehlt ein Pflicht-Slot im Vorrat, wird dort möglichst mit vorhandenen Zutaten gewürfelt und der Slot genannt, ein fehlendes Finish entfällt.
- **Teilen** (`src/lib/comboShare.ts`): `#/build/c/<code>`, Code = Slot-IDs, Portionen, Schärfe, Fokus mit `~` getrennt.
- **Persistenz:** `SavedCombo` in Dexie-Tabelle `savedCombos` (Version 3), synchronisiert als `saved_combos`. Der aktuelle Entwurf liegt nur lokal (`localStorage`); die frühere lokale Radar-Auswahl wird einmalig in die „Ist da“-Liste übernommen.
- **Eigene Bausteine:** `CustomBlock` (IDs `cb-…`) in Dexie-Tabelle `customBlocks` (Version 8), synchronisiert als `custom_blocks`. `useBlockCatalog()` liefert Grund-Katalog + eigene Bausteine; alle Bauküche-Ansichten, Planer und Einkaufsliste lesen darüber. Im Rezept markiert „Als Baustein markieren“ ein Rezept für die Bauküche (eigener Baustein mit `recipeId`, Vorschlag aus `blockDraftFromRecipe`).
- **Design:** Kreideweiß `#FAF8F5`, Olivgrün `#243B2E`, Terrakotta `#E06D53` (Aktionen), Zitrus `#E9C46A` (Match-Badges) als Tailwind-Tokens `chalk`, `olive`, `terra`, `citrus`; Display-Schrift Fraunces (`font-display`, lokal gebündelt), Sans für Mengen und Timer.

## Standard-Portionen

Ein gemeinsamer Wert des Haushalts in der synchronisierten Tabelle `settings` (Zeile `household`, Dexie v4, remote `app_settings`; Zugriff über `src/db/preferences.ts`), einstellbar unter Optionen → Essen & Planer. Startwert für Bauküche (Entwurf übernimmt neue Werte einmal je Änderung über `baseServings`), neue Mahlzeiten im Planer, Rezeptansicht von Gerichten und Tafeln (Bausteine zeigen ihre Rezeptmenge) und neue Rezepte. Lesen über `useDefaultServings`.

## Ernährungs-Vorfilter pro Person (`src/lib/diet.ts`)

Optionen → Ernährung: Alles, Vegetarisch oder Vegan, nur für die Person dieses Geräts (`useMyDiet`). Vorgefiltert werden Rezeptbibliothek, Rezeptauswahl im Planer (auch Vorspeisen), Bauküche (Entwurf übernimmt neue Werte einmal je Änderung über `baseDiet`), Rezeptbuch, Teller-Vorschläge im Kühlschrank und Verweise auf passende Gerichte in Vorrat und Rezeptansicht. In Listen mit eigener Auswahl ist der Filter abwählbar. **Nicht** gefiltert werden Wochenplan, Einkaufsliste, Koch-Modus und die Rezeptauswahl in Editoren – was andere im Haushalt einplanen, bleibt sichtbar. Bei Rezepten fallen Basen mit Fleisch oder Fisch heraus, dazu umgebaute Gerichte mit vegetarischer Basis und dem Tag „Original mit Fleisch“ (`recipeFitsDiet`). Rezepte mit Fleisch oder Fisch in der Basis tragen weder diesen Tag noch „Vegetarisch“ (`withDietTags`, `saveRecipe`).

## Vorspeise im Planer (`src/lib/starters.ts`)

Unter jedem eingetragenen Gericht (mit oder ohne Rezept, auch Bauküche-Teller) ergänzt „Vorspeise hinzufügen“ (eingerückt) eine Vorspeise im selben Slot – als Rezept oder frei nur mit Namen. Die Vorspeise ist eine normale `PlannedMeal` mit `starterForMealId` = ID der Hauptspeise; Einkaufsliste, Vorrat, Kochen und „Gekocht“ wirken je Gericht. `groupStarters` zeigt sie eingerückt unter ihrer Hauptspeise; fehlt die Hauptspeise, steht sie für sich. Wandert die Hauptspeise an einen anderen Tag/Slot (Detailansicht → „Verschieben“, `MealDayField`; gespeichert von `savePlannedMeal`), ziehen ihre Vorspeisen mit. Eine Vorspeise lässt sich auch einzeln verschieben und steht dann für sich. Vorschauen in der Detailansicht rechnen mit `applyMealDraft`, also schon mit dem neuen Tag.

Die Auswahl filtert standardmäßig auf Vorspeisen (`classifyCourse`: zuerst `Recipe.course`, sonst Tags wie Salat, Suppe, Snack, Dip); der Filter ist abwählbar, um ein beliebiges Gericht als Vorspeise zu nehmen. `Recipe.course` lässt sich im Rezept-Editor setzen.

**Mengen:** Gehören Vor- und Hauptspeise zusammen, verkleinert `portionShares` beide, damit sie zusammen etwa eine normale Mahlzeit ergeben: Hauptspeise 75 %, Vorspeisen-Rezept 75 % (die Portion ist schon klein), normales Gericht als Vorspeise 25 % (`DEFAULT_COURSE_SHARES`). Die Anteile stellt der Haushalt unter Optionen → Essen & Planer ein (`AppSettings.courseShares`, synchronisiert; lesen über `useCourseShares`). Der Anteil einer Mahlzeit wird nur berechnet, nie gespeichert – `servings` bleibt die Personenzahl, und ohne Vorspeise gilt wieder die volle Menge. Er wirkt auf Einkaufsliste, Vorrats-Reservierung, Abbuchen beim Kochen, Rezeptansicht (`#/recipes/:id/meal/:mealId`) und Bauküche-Kochmodus. Freie Gerichte bleiben unverändert, weil ihre Mengen von Hand für die ganze Mahlzeit eingetragen sind.

Alt: Am 2026-12-21 gab es kurz feste Menüs (Tabelle `menus`, `PlannedMeal.menuId`/`menuCourse`). Die Oberfläche dafür ist entfernt; Tabelle und Sync bleiben, damit keine Daten verloren gehen, und alte Menü-Einträge im Plan werden als Vorspeise unter ihrer Hauptspeise angezeigt.

## Änderungsvorschläge

*Optionen → Vorschlag machen* (`SuggestionCard`, `src/db/suggestions.ts`) schreibt anonym in die Supabase-Tabelle `change_suggestions`. Sie gehört nicht zum Sync: Die App darf nur einreichen, nicht lesen; ein Trigger begrenzt auf 30 pro Stunde. Der Workflow `collect-suggestions.yml` hängt neue Einträge auf `main` an `docs/AENDERUNGSVORSCHLAEGE.md` an (`scripts/collect-suggestions.mjs`, entschärft HTML/Markdown) und setzt `collected_at`. Er läuft bei jedem Push auf `main` und stündlich; der Zeitplan greift nur, wenn `main` der Standard-Branch des Repos ist.

Server ist der im Build hinterlegte (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`), sonst der auf dem Gerät eingerichtete. Zeigt der auf einen eigenen Server statt auf Supabase, sammelt der Workflow von dort nichts ein, solange `SUPABASE_DB_URL` nicht dorthin zeigt.
