import { describe, expect, it } from 'vitest'
import { DEFAULT_FEATURES, effectiveFeatures, listedKinds, normalizeFeatures, routeAllowed, startRoute, visibleRecipeKinds } from './features'

const off = (...keys: (keyof typeof DEFAULT_FEATURES)[]) => ({ ...DEFAULT_FEATURES, ...Object.fromEntries(keys.map((k) => [k, false])) })

describe('Funktionsschalter', () => {
  it('ist anfangs komplett an', () => {
    expect(Object.values(DEFAULT_FEATURES).every(Boolean)).toBe(true)
    expect(normalizeFeatures(undefined)).toEqual(DEFAULT_FEATURES)
  })

  it('liest Gespeichertes und ignoriert Unbekanntes', () => {
    const f = normalizeFeatures({ vault: false, platters: 'nein', alt: false })
    expect(f.vault).toBe(false)
    expect(f.platters).toBe(true)
    expect('alt' in f).toBe(false)
  })

  it('schaltet Unterschalter mit dem Hauptschalter ab', () => {
    const f = effectiveFeatures(off('builder', 'vault'))
    expect([f.fridgeRadar, f.comboBook, f.effects]).toEqual([false, false, false])
    expect([f.locations, f.batchDetails, f.bulkIntake, f.useSoonHints]).toEqual([false, false, false, false])
    expect(f.platters).toBe(true)
  })

  it('legt ausgeblendete Rezepttypen zu den Gerichten', () => {
    expect(visibleRecipeKinds(DEFAULT_FEATURES)).toEqual(['dish', 'component', 'base', 'platter'])
    expect(listedKinds('dish', DEFAULT_FEATURES)).toEqual(['dish'])
    const noPlatter = off('platters')
    expect(visibleRecipeKinds(noPlatter)).toEqual(['dish', 'component', 'base'])
    expect(listedKinds('dish', noPlatter)).toEqual(['dish', 'platter'])
    expect(listedKinds('platter', noPlatter)).toEqual(['dish', 'platter'])
    expect(listedKinds('component', off('componentRecipes', 'platters'))).toEqual(['dish', 'component', 'base', 'platter'])
  })

  it('wählt Startseite und sperrt ausgeschaltete Routen', () => {
    expect(startRoute(DEFAULT_FEATURES)).toBe('build')
    expect(startRoute(off('builder'))).toBe('planner')
    const f = effectiveFeatures(off('builder', 'vault'))
    expect(routeAllowed('build', [], f)).toBe(false)
    expect(routeAllowed('build', ['cook', 'abc'], f)).toBe(true)
    expect(routeAllowed('vault', [], f)).toBe(false)
    expect(routeAllowed('planner', [], f)).toBe(true)
    // Kühlschrank ist in den Vorrat umgezogen: alter Link folgt dem Vorrat-Schalter
    expect(routeAllowed('build', ['radar'], effectiveFeatures(off('fridgeRadar')))).toBe(true)
    expect(routeAllowed('build', ['radar'], f)).toBe(false)
  })
})
