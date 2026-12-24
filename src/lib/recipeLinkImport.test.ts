import { describe, expect, it } from 'vitest'
import {
  cleanText,
  findRecipeNode,
  guessCategory,
  guessLane,
  ingredientDiet,
  isRecipeTextFile,
  isVideoLink,
  matchingRecipes,
  sharedRecipeLink,
  sharedRecipeText,
  minutesInText,
  normalizeRecipeLink,
  parseIngredientLine,
  parseIsoDuration,
  parseYield,
  recipeFromPage,
  recipeFromText,
} from './recipeLinkImport'
import { validateRecipe } from './recipeValidation'

let n = 0
const opts = { newId: () => `r${++n}`, defaultServings: 2, now: '2026-12-21T00:00:00.000Z' }

describe('Hilfsfunktionen', () => {
  it('erkennt Mengen, Brüche und Einheiten', () => {
    expect(parseIngredientLine('200 g Feta')).toEqual({ name: 'Feta', amount: 200, unit: 'g' })
    expect(parseIngredientLine('200g Feta')).toEqual({ name: 'Feta', amount: 200, unit: 'g' })
    expect(parseIngredientLine('1 ½ cups flour')).toEqual({ name: 'flour', amount: 360, unit: 'ml' })
    expect(parseIngredientLine('1/2 tsp salt')).toEqual({ name: 'salt', amount: 0.5, unit: 'TL' })
    expect(parseIngredientLine('2-3 EL Olivenöl')).toEqual({ name: 'Olivenöl', amount: 3, unit: 'EL' })
    expect(parseIngredientLine('1 (14 oz) can black beans')).toEqual({ name: 'black beans', amount: 1, unit: 'Dose' })
    expect(parseIngredientLine('2 Zwiebeln')).toEqual({ name: 'Zwiebeln', amount: 2, unit: 'Stk' })
    expect(parseIngredientLine('1 lb ground beef')).toEqual({ name: 'ground beef', amount: 454, unit: 'g' })
    expect(parseIngredientLine('Salz und Pfeffer')).toEqual({ name: 'Salz und Pfeffer' })
    expect(parseIngredientLine('3 cloves garlic, minced')).toEqual({ name: 'garlic, minced', amount: 3, unit: 'Zehe' })
  })

  it('liest Dauer, Portionen und Text', () => {
    expect(parseIsoDuration('PT1H30M')).toBe(90)
    expect(parseIsoDuration('PT20M')).toBe(20)
    expect(parseIsoDuration('foo')).toBeUndefined()
    expect(parseYield(['4', '4 servings'])).toBe(4)
    expect(parseYield('Für 6 Personen')).toBe(6)
    expect(parseYield(undefined)).toBeUndefined()
    expect(cleanText('Tom &amp; Jerry&#39;s <b>Pasta</b>&nbsp;')).toBe("Tom & Jerry's Pasta")
    expect(cleanText('&amp;#39;x')).toBe("'x")
    expect(minutesInText('10–12 Minuten backen')).toBe(12)
    expect(minutesInText('simmer for 1 hour')).toBe(60)
    expect(minutesInText('Zwiebel schneiden')).toBeUndefined()
  })

  it('schätzt Kategorie, Spur und Fleisch', () => {
    expect(guessCategory('Zwiebeln')).toBe('Gemüse')
    expect(guessCategory('Parmesan')).toBe('Kühlregal')
    expect(guessCategory('frisch gehackter Schnittlauch')).toBe('Gemüse')
    expect(guessCategory('Rinderhack')).toBe('Kühlregal')
    expect(guessCategory('Mehl')).toBe('Trockenvorrat')
    expect(guessCategory('Salz')).toBe('Gewürze')
    expect(guessLane('Im Ofen bei 200 °C backen')).toBe('oven')
    expect(guessLane('In der Pfanne anbraten')).toBe('stove')
    expect(guessLane('Zwiebeln fein würfeln')).toBe('prep')
    expect(ingredientDiet('500 g Hähnchenbrust')).toBe('meat')
    expect(ingredientDiet('chickpeas')).toBe('vegan')
    expect(ingredientDiet('Hühnerbrühe')).toBe('meat')
    expect(ingredientDiet('Fleischtomaten')).toBe('vegan')
    expect(ingredientDiet('bacon')).toBe('meat')
  })

  it('prüft Links', () => {
    expect(isVideoLink('https://www.youtube.com/watch?v=abc')).toBe(true)
    expect(isVideoLink('https://youtu.be/abc')).toBe(true)
    expect(isVideoLink('https://www.chefkoch.de/rezepte/1')).toBe(false)
    expect(normalizeRecipeLink('chefkoch.de/rezepte/1')).toBe('https://chefkoch.de/rezepte/1')
    expect(normalizeRecipeLink('Schau mal: https://example.com/x lecker')).toBe('https://example.com/x')
    expect(normalizeRecipeLink('kein link')).toBeUndefined()
  })
})

describe('findRecipeNode', () => {
  it('findet Rezepte in @graph und mit @type-Liste', () => {
    const recipe = { '@type': ['Recipe', 'NewsArticle'], name: 'X' }
    expect(findRecipeNode([{ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage' }, recipe] }])).toBe(recipe)
    expect(findRecipeNode([[{ '@type': 'Organization' }], { '@type': 'Recipe', name: 'Y' }])?.name).toBe('Y')
    expect(findRecipeNode([{ '@type': 'WebPage' }])).toBeUndefined()
  })
})

describe('recipeFromPage', () => {
  const page = {
    url: 'https://www.example.com/rezepte/chili',
    meta: { 'og:site_name': 'Beispielküche', 'og:image': 'https://www.example.com/og.jpg' },
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Recipe',
            name: 'Chili con Carne',
            description: 'Würzig &amp; schnell.',
            image: [{ '@type': 'ImageObject', url: 'https://www.example.com/chili.jpg' }],
            author: { '@type': 'Person', name: 'Anna' },
            recipeYield: ['4', '4 Portionen'],
            totalTime: 'PT45M',
            recipeCuisine: 'Mexican',
            recipeIngredient: ['500 g Rinderhackfleisch', '2 Zwiebeln', '1 Dose Kidneybohnen', '400 ml Rinderbrühe', 'Salz'],
            recipeInstructions: [
              { '@type': 'HowToSection', name: 'Vorbereiten', itemListElement: [{ '@type': 'HowToStep', text: 'Zwiebeln würfeln.' }] },
              { '@type': 'HowToStep', text: 'Hack in der Pfanne 8 Minuten anbraten.' },
              { '@type': 'HowToStep', text: 'Alles 30 Minuten köcheln lassen.' },
            ],
          },
        ],
      },
    ],
  }

  it('baut ein gültiges Rezept mit Fleisch in der Basis, Quelle und Bild', () => {
    const res = recipeFromPage(page, opts)
    expect(res).toBeDefined()
    const r = res!.recipe
    expect(validateRecipe(r)).toEqual([])
    expect(r.name).toBe('Chili con Carne')
    expect(r.description).toBe('Würzig & schnell.')
    expect(r.servings).toBe(4)
    expect(r.imageUrl).toBe('https://www.example.com/chili.jpg')
    expect(r.source).toEqual({ name: 'Anna (Beispielküche)', url: 'https://www.example.com/rezepte/chili' })
    expect(r.ingredients.map((i) => i.name)).toEqual(['Rinderhackfleisch', 'Zwiebeln', 'Kidneybohnen', 'Rinderbrühe', 'Salz'])
    expect(r.ingredients[0]).toMatchObject({ amount: 500, unit: 'g', category: 'Kühlregal' })
    expect(r.ingredients[3]).toMatchObject({ amount: 400, unit: 'ml', category: 'Trockenvorrat' })
    expect(r.ingredients.find((i) => i.name === 'Salz')).toMatchObject({ amount: 1, unit: 'Prise', category: 'Gewürze' })
    expect(r.optionalAddons).toEqual([])
    expect(res!.notes.join()).toContain('mit Fleisch')
    expect(r.tags).not.toContain('Original mit Fleisch')
    expect(r.tags).toContain('Mexikanisch')
    expect(r.tags).not.toContain('Vegetarisch')
    expect(r.baseDiet).toBe('meat')
    expect(r.steps.map((s) => [s.title, s.lane, s.startMinute, s.durationMinutes])).toEqual([
      ['Vorbereiten', 'prep', 0, 15],
      ['Hack in der Pfanne 8 Minuten anbraten', 'stove', 15, 8],
      ['Alles 30 Minuten köcheln lassen', 'stove', 23, 30],
    ])
    expect(r.steps[2]!.dependsOn).toEqual([r.steps[1]!.id])
  })

  it('erkennt vegane Rezepte, Textanleitungen und fehlende Angaben', () => {
    const res = recipeFromPage(
      {
        url: 'https://blog.example.org/dal',
        meta: {},
        jsonld: [{ '@type': 'Recipe', name: 'Dal', recipeIngredient: ['200 g rote Linsen', '1 Dose Kokosmilch'], recipeInstructions: '1. Linsen waschen.\n2. 20 Minuten kochen.' }],
      },
      opts,
    )!
    expect(res.recipe.baseDiet).toBe('vegan')
    expect(res.recipe.servings).toBe(2)
    expect(res.recipe.tags).toContain('Vegetarisch')
    expect(res.recipe.source?.name).toBe('blog.example.org')
    expect(res.recipe.steps.map((s) => s.description)).toEqual(['Linsen waschen.', '20 Minuten kochen.'])
    expect(res.notes.some((x) => x.includes('Portionen'))).toBe(true)
    expect(res.notes.some((x) => x.includes('Bild'))).toBe(true)
  })

  it('liefert nichts ohne Rezeptdaten', () => {
    expect(recipeFromPage({ url: 'https://x.de', meta: {}, jsonld: [{ '@type': 'WebPage' }] }, opts)).toBeUndefined()
  })
})

describe('Teilen und Dubletten', () => {
  it('liest geteilte Links aus url oder text', () => {
    expect(sharedRecipeLink('?url=https%3A%2F%2Fa.de%2Fr')).toBe('https://a.de/r')
    expect(sharedRecipeLink('?title=Chili&text=Lecker%3A%20https%3A%2F%2Fb.de%2Fchili')).toBe('https://b.de/chili')
    expect(sharedRecipeLink('?foo=1')).toBeUndefined()
    const recipe = encodeURIComponent('Dal\nZutaten:\n200 g Linsen\nhttps://x.de')
    expect(sharedRecipeText(`?text=${recipe}`)).toContain('Linsen')
    expect(sharedRecipeLink(`?text=${recipe}`)).toBeUndefined()
    expect(sharedRecipeText('?text=Guck%20mal%20https%3A%2F%2Fa.de')).toBeUndefined()
  })

  it('findet Rezepte mit gleichem Namen oder Link', () => {
    const base = { description: '', baseDiet: 'vegetarian' as const, servings: 2, tags: [], ingredients: [], optionalAddons: [], usablePrepBases: [], steps: [], updatedAt: '' }
    const recipes = [
      { ...base, id: 'a', name: 'Chili con Carne' },
      { ...base, id: 'b', name: 'Anders', source: { name: 'X', url: 'https://www.x.de/chili/' } },
      { ...base, id: 'c', name: 'Dal' },
    ]
    expect(matchingRecipes({ name: 'chili con carne', description: '', source: { name: 'X', url: 'https://x.de/chili' } }, recipes).map((r) => r.id)).toEqual(['a', 'b'])
  })
})

describe('recipeFromText', () => {
  it('liest deutschen Text mit Überschriften', () => {
    const text = `Linsen-Dal

Cremig und schnell.
Für 4 Personen

Zutaten:
- 200 g rote Linsen
- 1 Dose Kokosmilch
Für das Topping:
- Koriander 1 Bund
- 150 g Hähnchenbrust

Zubereitung:
1. Linsen waschen und
abtropfen lassen.
2. Mit Kokosmilch 20 Minuten köcheln.
Quelle: Oma Erna`
    const res = recipeFromText(text, opts)!
    const r = res.recipe
    expect(validateRecipe(r)).toEqual([])
    expect(r.name).toBe('Linsen-Dal')
    expect(r.description).toBe('Cremig und schnell.')
    expect(r.servings).toBe(4)
    expect(r.ingredients.map((i) => [i.name, i.amount, i.unit])).toEqual([
      ['rote Linsen', 200, 'g'],
      ['Kokosmilch', 1, 'Dose'],
      ['Koriander', 1, 'Bund'],
      ['Hähnchenbrust', 150, 'g'],
    ])
    expect(r.optionalAddons).toEqual([])
    expect(r.baseDiet).toBe('meat')
    expect(r.steps.map((s) => s.description)).toEqual(['Linsen waschen und abtropfen lassen.', 'Mit Kokosmilch 20 Minuten köcheln.'])
    expect(r.steps[1]!.durationMinutes).toBe(20)
    expect(r.source).toEqual({ name: 'Oma Erna' })
    expect(res.notes.some((n) => n.startsWith('Der Text') || n.startsWith('Kein Bild'))).toBe(true)
  })

  it('liest Markdown mit Video-Quelle', () => {
    const text = `### 3. Pilz-Rahmsauce
* **Quelle:** [Video](https://www.youtube.com/watch?v=abcdefghijk)
**Zutaten:**
* 250 g Champignons
* 200 ml Sahne
**Zubereitung:**
1. Pilze in der Pfanne 5 Minuten anbraten.
2. Sahne dazu und einkochen.`
    const r = recipeFromText(text, opts)!.recipe
    expect(r.name).toBe('Pilz-Rahmsauce')
    expect(r.source).toEqual({ name: 'youtube.com', url: 'https://www.youtube.com/watch?v=abcdefghijk' })
    expect(r.imageUrl).toBe('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg')
    expect(r.ingredients).toHaveLength(2)
    expect(r.steps).toHaveLength(2)
    expect(r.baseDiet).toBe('vegetarian')
  })

  it('verteilt Zeilen ohne Überschriften nach Form', () => {
    const text = `Pancakes
2 eggs
1 cup milk
150 g flour
Whisk everything until smooth and let rest for 10 minutes.
Fry small pancakes in a hot pan.`
    const r = recipeFromText(text, opts)!.recipe
    expect(r.ingredients.map((i) => i.name)).toEqual(['eggs', 'milk', 'flour'])
    expect(r.steps).toHaveLength(2)
    expect(r.servings).toBe(2)
  })

  it('liefert nichts bei Text ohne Rezept', () => {
    expect(recipeFromText('Hallo', opts)).toBeUndefined()
  })
})

describe('recipeFromText: gegliedertes Markdown', () => {
  // Erfundenes Rezept im Format der eigenen Markdown-Dateien
  const text = `# Geschmorte Ofenkeule mit Biersoße & Stampf-Guide

*Nach dem Video „Butterzart von allein!“ von Kim – Testküche*

---

## Zutatenliste

### Keule & Biersoße
* **1,5 kg** Lammkeule, Schweineschulter oder Ochsenbacken
* **2** Zwiebeln
* **1 EL** Tomatenmark (beim Anrösten darf es ruhig etwas mehr sein, ca. ½ EL als Richtwert)
* **500 ml** Rinderbrühe (alternativ Kalbsbrühe)
* **10** Korianderkörner
* **Außerdem:** Neutrales Öl zum Anbraten, Salz, optional Pilze, ca. 2 Knoblauchzehen, ggf. Speisestärke zum Binden.

### Stampf-Varianten (Beilagen-Guide)
* **Basis-Zutaten:** Pastinaken, Kartoffeln (ca. 2 pro Topf, je nach Größe)
* **Zum Würzen:** Salz
* **Optional:** Walnussöl, Croûtons

---

## Zubereitung

### 1. Fleisch anbraten
* Fleisch salzen.
* Im Bräter mit Öl **kräftig** anrösten.

### 2. Schmoren
* Von der Hitze nehmen und mit Brühe auffüllen.
* Bei **160 °C im Ofen** ca. **2 bis 2,5 Stunden** schmoren.

### 3. Anrichten
* Stampf auf den Teller geben und Soße angießen.

---

## Tipps & Tricks

* **Warum Keule?** Sie bleibt saftig.
* **Zubereitung am Vortag:** Mit 1 Schuss Sojasauce abschmecken.`

  const read = () => recipeFromText(text, opts)!

  it('liest Name, Beschreibung und Quelle', () => {
    const { recipe: r } = read()
    expect(validateRecipe(r)).toEqual([])
    expect(r.name).toBe('Geschmorte Ofenkeule mit Biersoße & Stampf-Guide')
    expect(r.description).toBe('Nach dem Video „Butterzart von allein!“ von Kim – Testküche')
    expect(r.source).toEqual({ name: 'Testküche (Kim)' })
  })

  it('übernimmt Zutaten ohne Zwischenüberschriften und teilt Sammelzeilen auf', () => {
    const { recipe: r } = read()
    expect(r.ingredients.map((i) => [i.name, i.amount, i.unit, i.category])).toEqual([
      ['Lammkeule, Schweineschulter oder Ochsenbacken', 1.5, 'kg', 'Kühlregal'],
      ['Zwiebeln', 2, 'Stk', 'Gemüse'],
      ['Tomatenmark (beim Anrösten darf es ruhig etwas mehr sein, ca. ½ EL als Richtwert)', 1, 'EL', 'Trockenvorrat'],
      ['Rinderbrühe (alternativ Kalbsbrühe)', 500, 'ml', 'Trockenvorrat'],
      ['Korianderkörner', 10, 'Stk', 'Gewürze'],
      ['Neutrales Öl zum Anbraten', 0, '', 'Trockenvorrat'],
      ['Salz', 1, 'Prise', 'Gewürze'],
      ['Pilze (optional)', 0, '', 'Gemüse'],
      ['Knoblauchzehen', 2, 'Stk', 'Gemüse'],
      ['Speisestärke zum Binden (optional)', 0, '', 'Trockenvorrat'],
    ])
  })

  it('lässt Fleisch in der Basis und macht aus Varianten ein Add-on', () => {
    const { recipe: r } = read()
    expect(r.optionalAddons.map((a) => [a.name, a.ingredients.map((i) => [i.name, i.amount, i.unit])])).toEqual([
      [
        'Stampf-Varianten',
        [
          ['Pastinaken', 0, ''],
          ['Kartoffeln (ca. 2 pro Topf, je nach Größe)', 0, ''],
          ['Salz', 0, ''],
          ['Walnussöl (optional)', 0, ''],
          ['Croûtons (optional)', 0, ''],
        ],
      ],
    ])
  })

  it('fasst jeden nummerierten Abschnitt zu einem Schritt zusammen', () => {
    const { recipe: r } = read()
    expect(r.steps.map((s) => [s.title, s.lane])).toEqual([
      ['Fleisch anbraten', 'stove'],
      ['Schmoren', 'oven'],
      ['Anrichten', 'finish'],
    ])
    expect(r.steps[0]!.description).toBe('• Fleisch salzen.\n• Im Bräter mit Öl kräftig anrösten.')
    expect(r.steps[1]!.durationMinutes).toBe(150)
    expect(r.steps[2]!.description).toBe('Stampf auf den Teller geben und Soße angießen.')
  })

  it('hebt Tipps getrennt auf', () => {
    expect(read().recipe.tips).toBe('Warum Keule? Sie bleibt saftig.\nZubereitung am Vortag: Mit 1 Schuss Sojasauce abschmecken.')
  })

  it('behält nummerierte Schritte unter Zwischenüberschriften einzeln', () => {
    const r = recipeFromText(
      '# Kuchen\n\n## Zutaten\n- 200 g Mehl\n\n## Zubereitung\n\n### Für den Teig\n1. Mehl sieben.\n2. Alles verrühren.\n\n### Für den Guss\n1. Zucker schmelzen.',
      opts,
    )!.recipe
    expect(r.steps.map((s) => s.description)).toEqual(['Mehl sieben.', 'Alles verrühren.', 'Zucker schmelzen.'])
  })

  it('weist auf mehrere Rezepte in einem Text hin', () => {
    const one = '# A\n## Zutaten\n- 200 g Mehl\n## Zubereitung\n1. Backen.\n'
    expect(recipeFromText(one, opts)!.notes.join()).not.toContain('mehrere Rezepte')
    expect(recipeFromText(one + one.replace('# A', '# B'), opts)!.notes.join()).toContain('mehrere Rezepte')
  })

  it('liest Kopfzeilen mit Portionen, Tags und Videolink, auch im Codeblock', () => {
    const { recipe: r, notes } = recipeFromText(
      '```markdown\n# Ofengemüse\n\n*Nach dem Video „Alles vom Blech“ von Testküche*\n\n* **Quelle:** [Video](https://www.youtube.com/watch?v=abcdefghijk)\n* **Portionen:** 3\n* **Tags:** Schnell, Italienisch\n\n## Zutatenliste\n* **400 g** Karotten\n\n## Zubereitung\n### 1. Backen\n* 30 Minuten im Ofen backen.\n```',
      opts,
    )!
    expect(r.name).toBe('Ofengemüse')
    expect(r.servings).toBe(3)
    expect(r.tags).toEqual(expect.arrayContaining(['Schnell', 'Italienisch']))
    expect(r.source).toEqual({ name: 'Testküche', url: 'https://www.youtube.com/watch?v=abcdefghijk' })
    expect(r.imageUrl).toContain('abcdefghijk')
    expect(r.description).toBe('Nach dem Video „Alles vom Blech“ von Testküche')
    expect(r.steps).toHaveLength(1)
    expect(notes).toEqual([])
  })
})

describe('recipeFromText: Kopfblock', () => {
  const read = (head: string, ingredient = '**400 g** Karotten') =>
    recipeFromText(`# Test\n\n*Nach dem Video „X“ von Testküche*\n\n${head}\n\n## Zutatenliste\n* ${ingredient}\n\n## Zubereitung\n### 1. Backen\n* Im Ofen backen.`, opts)!.recipe

  it('liest Typ, Gang, Quelle und Video', () => {
    const r = read('* **Typ:** Kochbasis\n* **Gang:** Vorspeise\n* **Quelle:** Andere Küche\n* **Video:** https://www.youtube.com/watch?v=abcdefghijk')
    expect(r.kind).toBe('base')
    expect(r.course).toBe('starter')
    expect(r.source).toEqual({ name: 'Andere Küche', url: 'https://www.youtube.com/watch?v=abcdefghijk' })
    expect(r.description).toBe('Nach dem Video „X“ von Testküche')
  })

  it('übernimmt die Ernährung, wo die Zutaten nichts anderes sagen', () => {
    expect(read('* **Ernährung:** Vegan').baseDiet).toBe('vegan')
    expect(read('* **Ernährung:** Vegetarisch').baseDiet).toBe('vegetarian')
    expect(read('* **Ernährung:** Vegan', '**100 g** Butter').baseDiet).toBe('vegetarian')
    expect(read('* **Ernährung:** Mit Fleisch')).toMatchObject({ baseDiet: 'meat', tags: [] })
    expect(read('* **Ernährung:** Mit Fisch')).toMatchObject({ baseDiet: 'fish', tags: [] })
    expect(read('* **Ernährung:** Vegetarisch').tags).toContain('Vegetarisch')
  })
})

describe('recipeFromText: Fleisch und Fisch erkennen', () => {
  const diet = (...ingredients: string[]) =>
    recipeFromText(`Test\nZutaten:\n${ingredients.map((i) => `- ${i}`).join('\n')}\nZubereitung:\n1. Kochen.`, opts)!.recipe.baseDiet

  it.each([
    ['200 g Lachsfilet', 'fish'],
    ['400 g weißes Fischfilet', 'fish'],
    ['2 EL Fischsauce', 'fish'],
    ['500 ml Fischfond', 'fish'],
    ['500 ml Hühnerbrühe', 'meat'],
    ['500 g Hackfleisch (alternativ Tofu)', 'meat'],
    ['250 g Champignons (alternativ Hackfleisch)', 'vegan'],
    ['500 ml Gemüsebrühe oder Hühnerbrühe', 'vegan'],
    ['3 cloves garlic, minced', 'vegan'],
    ['1 Rolle Flammkuchenteig', 'vegan'],
    ['200 g veganes Hack', 'vegan'],
    ['4 Hühnereier', 'vegetarian'],
    ['1 TL Salz (für das Hähnchen)', 'vegan'],
    ['1 TL Salz zum Würzen des Steaks', 'vegan'],
    ['4 Salsiccia-Würste', 'meat'],
    ['1 EL Olivenöl', 'vegan'],
  ])('%s → %s', (line, expected) => {
    expect(diet(line)).toBe(expected)
  })

  it('ordnet Fleisch mit Fisch als Fleisch ein', () => {
    expect(diet('200 g Garnelen', '100 g Chorizo')).toBe('meat')
  })
})

describe('isRecipeTextFile', () => {
  it('unterscheidet Rezepttext von JSON-Dateien', () => {
    expect(isRecipeTextFile('rezept.md', '# Suppe')).toBe(true)
    expect(isRecipeTextFile('rezept.TXT', 'Suppe')).toBe(true)
    expect(isRecipeTextFile('rezepte.json', '{"recipes":[]}')).toBe(false)
    expect(isRecipeTextFile('rezepte.txt', ' [{"name":"A"}]')).toBe(false)
    expect(isRecipeTextFile('kaputt.json', '# Suppe')).toBe(false)
  })
})
