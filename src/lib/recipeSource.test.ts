import { describe, expect, it } from 'vitest'
import { descriptionWithoutSource, hasSource, parseSourceFromDescription, recipeSource, sourceUrlKey } from './recipeSource'

describe('parseSourceFromDescription', () => {
  it('liest „Quelle: Name, URL“ am Ende', () => {
    const p = parseSourceFromDescription('Würziges Curry. Quelle: Life by Mike G, https://lifebymikeg.com/blogs/x')
    expect(p.source).toEqual({ name: 'Life by Mike G', url: 'https://lifebymikeg.com/blogs/x' })
    expect(p.text).toBe('Würziges Curry.')
  })

  it('nimmt die letzte Quelle, wenn das Wort vorher schon vorkommt', () => {
    const p = parseSourceFromDescription('Die Quelle jedoch verbrannt. Quelle: Middle Eats (Obi & Salma), https://middleeats.co.uk/a/')
    expect(p.source).toEqual({ name: 'Middle Eats (Obi & Salma)', url: 'https://middleeats.co.uk/a/' })
    expect(p.text).toBe('Die Quelle jedoch verbrannt.')
  })

  it('liest „Nach einem Rezept von …“', () => {
    const p = parseSourceFromDescription('Bowl mit Tofu. Nach einem Rezept von Ethan Chlebowski (Cookwell).')
    expect(p.source).toEqual({ name: 'Ethan Chlebowski (Cookwell)' })
    expect(p.text).toBe('Bowl mit Tofu.')
  })

  it('ohne Angabe: keine Quelle, Text unverändert', () => {
    expect(parseSourceFromDescription('Einfach lecker.')).toEqual({ text: 'Einfach lecker.' })
  })

  it('nur ein Link: Name aus dem Host', () => {
    expect(parseSourceFromDescription('Quelle: https://www.example.org/r').source).toEqual({ name: 'example.org', url: 'https://www.example.org/r' })
  })
})

describe('recipeSource', () => {
  it('gesetzte Quelle hat Vorrang, Link aus der Beschreibung wird ergänzt', () => {
    expect(recipeSource({ description: 'x', source: { name: 'Oma' } })).toEqual({ name: 'Oma' })
    expect(recipeSource({ description: 'Quelle: Oma, https://oma.de', source: { name: 'Oma' } })).toEqual({ name: 'Oma', url: 'https://oma.de' })
    expect(hasSource({ description: 'nichts' })).toBe(false)
  })

  it('Anzeige-Text ohne Quellensatz, Link-Schlüssel vergleichbar', () => {
    expect(descriptionWithoutSource({ description: 'A. Quelle: B, https://b.de' })).toBe('A.')
    expect(sourceUrlKey({ description: 'Quelle: B, https://www.B.de/x/?utm_source=1' })).toBe('b.de/x')
    expect(sourceUrlKey({ description: 'Quelle: Y, https://www.youtube.com/watch?v=AbC&si=x' })).toBe('youtube.com/watch?v=AbC')
    expect(sourceUrlKey({ description: 'Quelle: Y, https://www.youtube.com/watch?v=AbC' })).not.toBe(sourceUrlKey({ description: 'Quelle: Y, https://youtube.com/watch?v=XyZ' }))
    expect(sourceUrlKey({ description: '', source: { name: 'B', url: 'http://b.de/x' } })).toBe('b.de/x')
  })
})
