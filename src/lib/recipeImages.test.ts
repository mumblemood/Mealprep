import { describe, expect, it } from 'vitest'
import { isRecipeImageUrl, recipeImageSrc, recipeInitials, recipePlaceholderImage } from './recipeImages'

describe('isRecipeImageUrl', () => {
  it('akzeptiert http(s)- und Bild-Data-URLs', () => {
    expect(isRecipeImageUrl('https://images.example.com/a.jpg')).toBe(true)
    expect(isRecipeImageUrl('http://example.com/b.png')).toBe(true)
    expect(isRecipeImageUrl('data:image/jpeg;base64,AAAA')).toBe(true)
  })

  it('lehnt alles andere ab', () => {
    expect(isRecipeImageUrl('javascript:alert(1)')).toBe(false)
    expect(isRecipeImageUrl('data:text/html,<b>x</b>')).toBe(false)
    expect(isRecipeImageUrl('kein link')).toBe(false)
    expect(isRecipeImageUrl(42)).toBe(false)
  })
})

describe('Platzhalter', () => {
  it('bildet Initialen ohne Füllwörter', () => {
    expect(recipeInitials('Gemüse-Korma')).toBe('GK')
    expect(recipeInitials('Spätzle mit Muskatkürbis & Hirtenkäse')).toBe('SM')
    expect(recipeInitials('')).toBe('?')
  })

  it('erzeugt ein stabiles SVG je Name', () => {
    const a = recipePlaceholderImage('Linsen-Dal')
    expect(a).toMatch(/^data:image\/svg\+xml/)
    expect(a).toBe(recipePlaceholderImage('Linsen-Dal'))
    expect(a).not.toBe(recipePlaceholderImage('Falafel'))
  })

  it('nimmt das Rezeptbild, sonst den Platzhalter', () => {
    expect(recipeImageSrc({ name: 'X', imageUrl: 'https://a.b/c.jpg' })).toBe('https://a.b/c.jpg')
    expect(recipeImageSrc({ name: 'X' })).toMatch(/^data:image\/svg\+xml/)
    expect(recipeImageSrc({ name: 'X', imageUrl: 'javascript:x' })).toMatch(/^data:image\/svg\+xml/)
  })
})
