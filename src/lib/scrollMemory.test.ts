import { describe, expect, it } from 'vitest'
import { ScrollStore, readEntryState } from './scrollMemory'

function memoryStorage() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe('ScrollStore', () => {
  it('merkt sich Positionen pro Verlaufseintrag', () => {
    const store = new ScrollStore()
    store.set('a', 812.4)
    store.set('b', -5)
    expect(store.get('a')).toBe(812)
    expect(store.get('b')).toBe(0)
    expect(store.get('c')).toBeUndefined()
  })

  it('übersteht ein Neuladen über sessionStorage', () => {
    const storage = memoryStorage()
    const first = new ScrollStore(storage)
    first.set('liste', 1500)
    first.persist()
    expect(new ScrollStore(storage).get('liste')).toBe(1500)
  })

  it('ignoriert kaputte gespeicherte Daten', () => {
    const storage = memoryStorage()
    storage.setItem('mm-scroll-positions', '{kaputt')
    expect(new ScrollStore(storage).get('x')).toBeUndefined()
  })

  it('begrenzt die Anzahl gemerkter Einträge', () => {
    const store = new ScrollStore()
    for (let i = 0; i < 150; i++) store.set(`k${i}`, i)
    expect(store.get('k0')).toBeUndefined()
    expect(store.get('k149')).toBe(149)
  })
})

describe('readEntryState', () => {
  it('liest nur gültige Einträge', () => {
    expect(readEntryState(null)).toBeUndefined()
    expect(readEntryState({ foo: 1 })).toBeUndefined()
    expect(readEntryState({ scrollKey: 'k', trail: ['#/recipes'] })).toEqual({ scrollKey: 'k', trail: ['#/recipes'] })
    expect(readEntryState({ scrollKey: 'k' })).toEqual({ scrollKey: 'k', trail: [] })
  })
  it('versteht Einträge älterer App-Versionen', () => {
    expect(readEntryState({ scrollKey: 'k', prevHash: '#/recipes' })).toEqual({ scrollKey: 'k', trail: ['#/recipes'] })
  })
})
