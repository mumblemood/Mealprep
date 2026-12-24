import { TAG_GROUPS, MEAT_ORIGINAL_TAG, VEGETARIAN_TAG, type TagGroupId } from './recipeTags'

/**
 * Skill (Prompt) für die Gemini-App: Aus einem YouTube-Link wird ein Rezept in
 * dem Markdown-Format, das „Text einfügen“ und „Datei importieren“ lesen.
 * Die erlaubten Tags kommen aus `recipeTags.ts`, damit Prompt und Bibliothek
 * nicht auseinanderlaufen. Das Beispiel wird im Test durch den echten Import
 * geschickt.
 */

/** Gemini erlaubt nur Kleinbuchstaben und Bindestriche. */
export const GEMINI_SKILL_NAME = 'youtube-rezept-exportieren'

/** Höchstens 1024 Zeichen (Vorgabe von Gemini). */
export const GEMINI_SKILL_DESCRIPTION =
  'Extrahiert aus einem YouTube-Kochvideo das vollständige Rezept mit Zutaten, Schritten, Tipps und Tags und gibt es als Markdown für den Import in die App Bauküche aus. Verwenden, wenn ein YouTube-Link zu einem Kochvideo geschickt wird oder ein Rezept aus einem Video für die Bauküche exportiert werden soll.'

/** Tags, die die App selbst aus „Ernährung“ und Vorrat ableitet. */
const APP_TAGS = new Set([VEGETARIAN_TAG, MEAT_ORIGINAL_TAG, 'Baukasten'])

function tagList(id: TagGroupId): string {
  const group = TAG_GROUPS.find((g) => g.id === id)
  return (group?.tags ?? [])
    .map((t) => t.tag)
    .filter((t) => !APP_TAGS.has(t))
    .join(', ')
}

/** Erfundenes Rezept als Formatvorlage im Prompt. */
export const GEMINI_EXAMPLE_RECIPE = `# Ofenkürbis mit Linsen und Joghurt

*Nach dem Video „Kürbis, aber richtig!“ von Beispielküche*

* **Portionen:** 4
* **Typ:** Gericht
* **Gang:** Hauptspeise
* **Ernährung:** Vegetarisch
* **Tags:** Orientalisch, Hauptgericht, Ofen, Meal-Prep
* **Quelle:** Beispielküche
* **Video:** https://www.youtube.com/watch?v=abcdefghijk

---

## Zutatenliste

### Ofenkürbis
* **1 kg** Hokkaido-Kürbis
* **3 EL** Olivenöl
* **1 TL** Kreuzkümmel, gemahlen
* **1 TL** Salz

### Linsen und Joghurt
* **250 g** Berglinsen
* **600 ml** Gemüsebrühe
* **200 g** Joghurt
* **0,5 Bund** Petersilie
* Pfeffer

---

## Zubereitung

### 1. Kürbis rösten
* Den Backofen auf 200 °C Umluft vorheizen.
* Den Kürbis in Spalten schneiden, mit Olivenöl, Kreuzkümmel und Salz mischen und im Ofen 30 Minuten rösten.

### 2. Linsen garen
* Die Linsen in der Gemüsebrühe im Topf 25 Minuten köcheln lassen, bis sie weich sind, aber noch Biss haben.

### 3. Anrichten
* Joghurt auf Teller streichen, Linsen und Kürbis darauf verteilen und mit gehackter Petersilie und Pfeffer servieren.

---

## Tipps & Tricks

* **Schale dranlassen:** Hokkaido muss nicht geschält werden, die Schale wird im Ofen weich.
* **Linsen erst am Ende salzen:** So bleiben sie gleichmäßig zart.`

/** Anweisungen des Skills – auch ohne Skill als normaler Prompt brauchbar. */
export const GEMINI_SKILL_INSTRUCTIONS = `Du liest aus einem YouTube-Kochvideo das vollständige Rezept aus und gibst es so aus, dass die App „Bauküche“ es importieren kann.

## Vorgehen

1. Nimm den YouTube-Link aus der Nachricht. Fehlt er, frage danach und warte.
2. Werte das ganze Video aus: gesprochener Text, Einblendungen und die Videobeschreibung. Weichen Mengen voneinander ab, gilt die Videobeschreibung.
3. Kannst du den Inhalt des Videos nicht abrufen, sag das in einem Satz und gib kein Rezept aus. Rate niemals anhand des Titels und ersetze das Video nicht durch ein ähnliches Rezept.
4. Schreibe das Rezept auf Deutsch in das Format unten. Übersetze fremdsprachige Videos und rechne Maße um (Cups, oz, lb, °F in g, ml, °C).
5. Prüfe das Ergebnis mit der Checkliste und gib es aus.

## Ausgabe

- Gib nur das Rezept aus, in einem einzigen Markdown-Codeblock, ohne Text davor oder danach. So lässt es sich mit einem Tipp kopieren.
- Zeigt das Video mehrere eigenständige Gerichte, gib für jedes einen eigenen Codeblock aus. Saucen und Beilagen, die zum Gericht gehören, bleiben als eigene Zutatengruppe im selben Rezept.
- Keine Quellenmarker, Zeitstempel, Fußnoten oder Emojis im Rezept.

## Kopfangaben

- **Titel:** kurzer deutscher Name des Gerichts, nicht der Videotitel.
- **Zeile darunter:** *Nach dem Video „Originaltitel“ von Kanalname*
- **Portionen:** nur eine ganze Zahl. Nennt das Video keine, schätze sie aus den Mengen und erwähne das unter Tipps & Tricks.
- **Typ:** Gericht, Baustein oder Kochbasis. Gericht = vollständige Mahlzeit. Baustein = fertige Komponente für den Teller, z. B. Sauce, Beilage, Brot. Kochbasis = wird nur mitgekocht, z. B. Gewürzpaste, Brühe.
- **Gang:** Vorspeise oder Hauptspeise. Passt keins von beiden, lass die Zeile weg.
- **Ernährung:** Mit Fleisch, Mit Fisch, Vegetarisch oder Vegan, so wie im Video gekocht.
- **Tags:** 2 bis 6 Stück, durch Komma getrennt, nur aus diesen Listen und genau so geschrieben:
  - Küche (höchstens 2): ${tagList('kueche')}
  - Gerichtart: ${tagList('art')}
  - Zubereitung: ${tagList('zubereitung')}
  - Eigenschaften: ${tagList('eigenschaft')}
- **Quelle:** Name des Kanals.
- **Video:** vollständiger Link in der Form https://www.youtube.com/watch?v=VIDEO-ID, ohne Zusätze wie &t= oder ?si=.

## Zutaten

- Jede Zutat steht in einer eigenen Zeile: * **Menge Einheit** Zutat. Keine Sammelzeilen wie „Außerdem: Salz, Öl, Pfeffer“.
- Einheiten: g, kg, ml, l, EL, TL, Prise, Bund, Dose, Pck, Zehe, Scheibe, Glas, Handvoll, Kopf, Stange, Zweig, Becher. Bei Stückzahlen nur die Zahl: * **2** Zwiebeln
- Nur eine Zahl pro Menge, Dezimalzahlen mit Komma. Bei Spannen nimm den höheren Wert.
- Alternativen und Zustand kommen hinter den Namen: * **750 ml** Rinderbrühe (alternativ Kalbsbrühe)
- Nennt das Video keine Menge, schätze eine übliche Menge und liste alle geschätzten Mengen unter Tipps & Tricks auf. Nur bei Salz, Pfeffer und Garnitur darf die Menge fehlen.
- Gruppiere mit ### nur, wenn das Gericht mehrere Teile hat, z. B. Fleisch, Sauce, Topping.
- Alles, was man weglassen kann (Varianten, optionale Beilagen), kommt in eine eigene Gruppe, deren Überschrift mit „Optional:“ beginnt. Pflichtzutaten stehen nie in einer Gruppe mit „Optional“, „Variante“, „Alternativ“ oder „Beilage“ in der Überschrift.
- Jede Zutat aus den Schritten steht auch in der Zutatenliste.

## Zubereitung

- Alle Schritte in Kochreihenfolge, jeder als ### Nummer. Kurzer Titel, darunter Stichpunkte in ganzen Sätzen. Lass nichts aus, was das Video zeigt.
- Ein Schritt = ein Arbeitsgang an einem Ort. Trenne Vorbereiten, Herd, Ofen und Ruhen in eigene Schritte.
- Nenne in jedem Schritt die Dauer als Zahl mit „Minuten“ oder „Stunden“, die Hitze und das Gerät (Ofen, Pfanne, Topf). Die App baut daraus Zeitplan und Timer. Zeiten, die das Video nicht nennt, schätzt du mit „ca.“.
- Nenne jede Dauer nur einmal und nur die Zeit, die der Schritt wirklich braucht. Die App zählt alle Zeiten eines Schritts zusammen, also keine Haltbarkeiten oder Vergleichszeiten („statt 60 Minuten“) in den Schritten.
- Sag dazu, woran man erkennt, dass der Schritt fertig ist, wenn das Video es zeigt.

## Tipps & Tricks

- Jeder Tipp als * **Stichwort:** Erklärung.
- Übernimm alles Nützliche aus dem Video: Begründungen, typische Fehler und Rettung, Varianten, Ersatzzutaten, Vorbereiten, Aufbewahren und Aufwärmen.
- Erfinde keine Tipps, die nicht im Video vorkommen.

## Format

Halte dich genau an dieses Beispiel. Übernimm nur den Aufbau, nicht den Inhalt:

\`\`\`markdown
${GEMINI_EXAMPLE_RECIPE}
\`\`\`

## Checkliste vor der Ausgabe

- Überschriften heißen genau „Zutatenliste“, „Zubereitung“ und „Tipps & Tricks“.
- Alle Zutaten haben eine eigene Zeile und eine Menge.
- Alle Tags stehen in den Listen oben.
- Der Videolink ist der Link des Nutzers.
- Es steht nichts außerhalb des Codeblocks.`

/** Datei für „Skills → Erstellen → Hochladen“ in der Gemini-Web-App. */
export function geminiSkillFile(): string {
  return `---\nname: ${GEMINI_SKILL_NAME}\ndescription: ${JSON.stringify(GEMINI_SKILL_DESCRIPTION)}\n---\n\n${GEMINI_SKILL_INSTRUCTIONS}\n`
}

/** Einmal-Prompt ohne Skill: Anweisungen und Link in einer Nachricht. */
export function geminiOneTimePrompt(videoUrl: string): string {
  return `${GEMINI_SKILL_INSTRUCTIONS}\n\n## Auftrag\n\nLies das Rezept aus diesem Video aus: ${videoUrl.trim()}`
}
