import { describe, expect, it } from 'vitest'
import type { Spice } from '../types'
import { groupSpicesByLetter, nextSpiceStock, parseSpiceInput, shelfLetter, spiceKey, spicesToRestock } from './spices'

const spice = (name: string, stock: Spice['stock'] = 'full'): Spice => ({ id: spiceKey(name), name, stock, createdAt: '', updatedAt: '' })

describe('Gewürzregal-Logik', () => {
  it('sortiert alphabetisch wie im Supermarkt, Umlaute beim Grundbuchstaben', () => {
    const shelves = groupSpicesByLetter(['Zimt', 'Kümmel', 'anis', 'Kurkuma', 'Öl-Mix', 'Oregano', 'Kardamom', '5-Gewürz'].map((n) => spice(n)))
    expect(shelves.map((s) => s.letter)).toEqual(['#', 'A', 'K', 'O', 'Z'])
    expect(shelves.find((s) => s.letter === 'K')!.spices.map((s) => s.name)).toEqual(['Kardamom', 'Kümmel', 'Kurkuma'])
    expect(shelves.find((s) => s.letter === 'O')!.spices.map((s) => s.name)).toEqual(['Öl-Mix', 'Oregano'])
  })

  it('erkennt Dubletten unabhängig von Groß/Klein, Umlauten und Leerzeichen', () => {
    expect(spiceKey('  Kreuz  KÜMMEL ')).toBe(spiceKey('kreuz kummel'))
    expect(parseSpiceInput('zimt, Zimt\n- Muskatnuss; kurkuma,,')).toEqual(['Zimt', 'Muskatnuss', 'Kurkuma'])
    expect(shelfLetter('Ärger-Mix')).toBe('A')
  })

  it('schaltet den Füllstand reihum und listet Nachkäufe', () => {
    expect(nextSpiceStock('full')).toBe('low')
    expect(nextSpiceStock('low')).toBe('empty')
    expect(nextSpiceStock('empty')).toBe('full')
    expect(spicesToRestock([spice('Zimt', 'empty'), spice('Anis', 'low'), spice('Salz')]).map((s) => s.name)).toEqual(['Anis', 'Zimt'])
  })
})
