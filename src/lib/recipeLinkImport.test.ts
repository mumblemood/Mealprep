import { describe, expect, it } from 'vitest'
import {
  cleanText,
  findRecipeNode,
  guessCategory,
  guessLane,
  isMeatIngredient,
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
    expect(guessCategory('Mehl')).toBe('Trockenvorrat')
    expect(guessCategory('Salz')).toBe('Gewürze')
    expect(guessLane('Im Ofen bei 200 °C backen')).toBe('oven')
    expect(guessLane('In der Pfanne anbraten')).toBe('stove')
    expect(guessLane('Zwiebeln fein würfeln')).toBe('prep')
    expect(isMeatIngredient('500 g Hähnchenbrust')).toBe(true)
    expect(isMeatIngredient('chickpeas')).toBe(false)
    expect(isMeatIngredient('Hühnerbrühe')).toBe(false)
    expect(isMeatIngredient('Fleischtomaten')).toBe(false)
    expect(isMeatIngredient('bacon')).toBe(true)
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

  it('baut ein gültiges Rezept mit Fleisch-Add-on, Quelle und Bild', () => {
    const res = recipeFromPage(page, opts)
    expect(res).toBeDefined()
    const r = res!.recipe
    expect(validateRecipe(r)).toEqual([])
    expect(r.name).toBe('Chili con Carne')
    expect(r.description).toBe('Würzig & schnell.')
    expect(r.servings).toBe(4)
    expect(r.imageUrl).toBe('https://www.example.com/chili.jpg')
    expect(r.source).toEqual({ name: 'Anna (Beispielküche)', url: 'https://www.example.com/rezepte/chili' })
    expect(r.ingredients.map((i) => i.name)).toEqual(['Zwiebeln', 'Kidneybohnen', 'Gemüsebrühe (Original: Rinderbrühe)', 'Salz'])
    expect(r.ingredients.find((i) => i.name === 'Salz')).toMatchObject({ amount: 1, unit: 'Prise', category: 'Gewürze' })
    expect(r.optionalAddons).toHaveLength(1)
    expect(r.optionalAddons[0]!.ingredients[0]).toMatchObject({ name: 'Rinderhackfleisch', amount: 125, unit: 'g' })
    expect(r.tags).toContain('Original mit Fleisch')
    expect(r.tags).toContain('Mexikanisch')
    expect(r.tags).not.toContain('Vegetarisch')
    expect(r.baseDiet).toBe('vegetarian')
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
    ])
    expect(r.optionalAddons[0]!.ingredients[0]).toMatchObject({ name: 'Hähnchenbrust', amount: 37.5 })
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
