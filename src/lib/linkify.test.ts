import { describe, expect, it } from 'vitest'
import { linkify, linkLabel } from './linkify'

describe('linkify', () => {
  it('lässt Text ohne Link unverändert', () => {
    expect(linkify('Nur Text.')).toEqual([{ type: 'text', text: 'Nur Text.' }])
  })

  it('erkennt die Quell-URL am Ende der Beschreibung', () => {
    const url = 'https://app.cookwell.com/recipe/15-minute-burger'
    expect(linkify(`Lecker. Quelle: Ethan Chlebowski, ${url}`)).toEqual([
      { type: 'text', text: 'Lecker. Quelle: Ethan Chlebowski, ' },
      { type: 'link', text: url, href: url },
    ])
  })

  it('schneidet Satzzeichen am Ende ab', () => {
    const segs = linkify('Siehe https://youtu.be/abcdefghijk. Danach')
    expect(segs[1]).toEqual({ type: 'link', text: 'https://youtu.be/abcdefghijk', href: 'https://youtu.be/abcdefghijk' })
    expect(segs[2]).toEqual({ type: 'text', text: '. Danach' })
  })

  it('behält Klammern, die zur URL gehören', () => {
    const url = 'https://de.wikipedia.org/wiki/Raclette_(Gericht)'
    expect(linkify(`(${url})`)[1]).toEqual({ type: 'link', text: url, href: url })
  })

  it('findet mehrere Links und ignoriert andere Schemata', () => {
    const segs = linkify('a https://x.de b http://y.de javascript:alert(1)')
    expect(segs.filter((s) => s.type === 'link').map((s) => s.text)).toEqual(['https://x.de', 'http://y.de'])
  })
})

describe('linkLabel', () => {
  it('zeigt den Host ohne www', () => {
    expect(linkLabel('https://www.youtube.com/watch?v=abc')).toBe('youtube.com')
  })
})
