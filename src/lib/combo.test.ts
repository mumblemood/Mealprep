import { describe, expect, it } from 'vitest'
import { BUILDING_BLOCKS, DEFAULT_PICKS } from '../seed/modules'
import { SLOTS } from '../types'
import {
  adaptPicksToDiet,
  batchSplit,
  catalogForDiet,
  comboDiet,
  fitsDiet,
  comboCost,
  comboNutrition,
  flavorMatch,
  fridgeSuggestions,
  isComplete,
  matchForPicks,
  matchesFridge,
  pickedBlocks,
  randomPicks,
  rankForFocus,
  swapOptions,
  tagsFromStock,
} from './combo'

const C = BUILDING_BLOCKS
const blocks = (...ids: string[]) => ids.map((id) => C.find((b) => b.id === id)!)

describe('Katalog', () => {
  it('hat eindeutige IDs und jeden Slot mehrfach besetzt', () => {
    expect(new Set(C.map((b) => b.id)).size).toBe(C.length)
    for (const slot of SLOTS) expect(C.filter((b) => b.slot === slot).length).toBeGreaterThanOrEqual(5)
    for (const b of C) expect(b.fridgeTags.length).toBeGreaterThan(0)
  })
  it('Standard-Kombi ist vollständig', () => {
    expect(isComplete(DEFAULT_PICKS, C)).toBe(true)
  })
})

describe('flavorMatch', () => {
  it('bewertet eine stimmige mediterran-orientalische Bowl hoch', () => {
    const m = matchForPicks(DEFAULT_PICKS, C)
    expect(m.score).toBeGreaterThanOrEqual(85)
    expect(m.label).toMatch(/Orientalisch|Mediterran/)
    expect(m.warnings.filter((w) => w.severity === 'conflict')).toHaveLength(0)
  })

  it('warnt vor Kimchi + Sahne und senkt den Score', () => {
    const good = flavorMatch(blocks('b-jasminreis', 'p-tofu', 'v-kimchi', 's-erdnuss', 'f-sesam'))
    const bad = flavorMatch(blocks('b-jasminreis', 'p-tofu', 'v-kimchi', 's-sahne', 'f-sesam'))
    expect(bad.warnings.some((w) => w.severity === 'conflict' && w.text.includes('Kimchi'))).toBe(true)
    expect(bad.score).toBeLessThan(good.score - 15)
  })

  it('warnt bei doppelter Schärfe erst ab Schärfegrad 2', () => {
    const b = blocks('b-jasminreis', 'p-tofu', 'v-kimchi', 's-gochujang')
    expect(flavorMatch(b, 1).warnings.some((w) => w.text.startsWith('Sehr scharf'))).toBe(false)
    expect(flavorMatch(b, 3).warnings.some((w) => w.text.startsWith('Sehr scharf'))).toBe(true)
  })

  it('benennt Fusionen', () => {
    const m = flavorMatch(blocks('b-wrap', 'p-bohnen', 'v-mais', 's-pico'))
    expect(m.label).toBe('Mexikanisch')
  })

  it('ist ohne Auswahl offen', () => {
    expect(flavorMatch([]).score).toBe(0)
  })
})

describe('Nährwerte & Fokus', () => {
  it('High Protein erhöht den Proteinanteil', () => {
    const b = pickedBlocks(DEFAULT_PICKS, C)
    const normal = comboNutrition(b)
    const hp = comboNutrition(b, 'protein')
    expect(hp.protein).toBeGreaterThan(normal.protein)
    expect(hp.protein / hp.kcal).toBeGreaterThan(normal.protein / normal.kcal)
    expect(comboCost(b)).toBeGreaterThan(0)
  })

  it('Budget sortiert billige Proteine nach vorn', () => {
    const ranked = rankForFocus(C.filter((b) => b.slot === 'protein'), 'budget')
    expect(ranked[0]!.costPerPortion).toBeLessThanOrEqual(ranked[ranked.length - 1]!.costPerPortion)
    expect(ranked.at(-1)!.id).toBe('p-lachs')
  })
})

describe('swapOptions', () => {
  const picks = { base: 'b-jasminreis', protein: 'p-lachs', veg: 'v-gurke', sauce: 's-teriyaki' }
  it('liefert vegane Alternativen ohne den aktuellen Baustein', () => {
    const opts = swapOptions(picks, 'protein', 'vegan', C)
    expect(opts.length).toBeGreaterThan(0)
    expect(opts.every((o) => o.block.diet === 'vegan' && o.block.id !== 'p-lachs')).toBe(true)
  })
  it('günstiger sortiert nach Ersparnis', () => {
    const opts = swapOptions(picks, 'protein', 'cheaper', C)
    expect(opts.every((o) => o.costDelta < 0)).toBe(true)
    expect(opts[0]!.costDelta).toBeLessThanOrEqual(opts.at(-1)!.costDelta)
  })
  it('allergenfrei filtert Allergene', () => {
    expect(swapOptions(picks, 'sauce', 'allergenFree', C).every((o) => o.block.allergens.length === 0)).toBe(true)
  })
})

describe('Kühlschrank-Radar', () => {
  it('erkennt Stichworte unscharf', () => {
    expect(matchesFridge(blocks('p-haehnchen')[0]!, ['Hähnchen'])).toBe(true)
    expect(matchesFridge(blocks('v-paprika')[0]!, ['spinat'])).toBe(false)
  })

  it('verbraucht vorhandene Zutaten und nennt Ergänzungen', () => {
    const s = fridgeSuggestions(['spinat', 'feta', 'kichererbsen'], C)
    expect(s).toHaveLength(3)
    const first = s[0]!
    expect(first.used.length).toBeGreaterThanOrEqual(2)
    expect(first.missing.every((b) => !['v-spinat', 'p-feta', 'p-kichererbsen'].includes(b.id))).toBe(true)
    expect(isComplete(first.picks, C)).toBe(true)
  })

  it('übernimmt Stichworte aus dem Vorrat', () => {
    expect(tagsFromStock(['Tofu natur', 'Basmati'], C)).toContain('tofu')
  })
})

describe('batchSplit', () => {
  it('serviert dreimal unterschiedlich', () => {
    const days = batchSplit(DEFAULT_PICKS, C)
    expect(days.map((d) => d.title)).toEqual(['Bowl', 'Wrap', 'Salat'])
    expect(days[1]!.picks.protein).toBe(DEFAULT_PICKS.protein)
    expect(days[2]!.picks.base).toBe('b-blattsalat')
  })
})

/** Deterministischer Zufall für Tests (Mulberry32). */
function seeded(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('randomPicks', () => {
  it('liefert immer eine vollständige Kombi aus dem Katalog', () => {
    const rnd = seeded(7)
    for (let i = 0; i < 30; i++) {
      const picks = randomPicks(C, 1, { random: rnd })
      expect(isComplete(picks, C)).toBe(true)
      for (const [slot, id] of Object.entries(picks)) expect(C.find((b) => b.id === id)?.slot).toBe(slot)
    }
  })
  it('nimmt aus mehreren Würfen den besten Match', () => {
    const scores = Array.from({ length: 20 }, (_, i) => matchForPicks(randomPicks(C, 1, { random: seeded(i), tries: 8 }), C).score)
    const single = Array.from({ length: 20 }, (_, i) => matchForPicks(randomPicks(C, 1, { random: seeded(i), tries: 1 }), C).score)
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
    expect(avg(scores)).toBeGreaterThan(avg(single))
  })
  it('wiederholt die aktuelle Kombi nicht', () => {
    const rnd = seeded(3)
    for (let i = 0; i < 20; i++) {
      const picks = randomPicks(C, 1, { random: rnd, avoid: DEFAULT_PICKS })
      expect(picks).not.toEqual(DEFAULT_PICKS)
    }
  })
  it('behält den Teller, wenn der Filter nur diese eine Kombi hergibt', () => {
    const only = { base: 'b-quinoa', protein: 'p-tofu', veg: 'v-gurke', sauce: 's-tahini' }
    const small = C.filter((b) => Object.values(only).includes(b.id))
    expect(randomPicks(small, 1, { random: seeded(5), avoid: only })).toEqual(only)
  })
  it('bringt Abwechslung', () => {
    const rnd = seeded(11)
    const seen = new Set(Array.from({ length: 10 }, () => JSON.stringify(randomPicks(C, 1, { random: rnd }))))
    expect(seen.size).toBeGreaterThan(5)
  })
})

describe('Küchen für den Hintergrund', () => {
  it('liefert eine Küche bzw. zwei bei Fusion', () => {
    expect(flavorMatch(blocks('b-wrap', 'p-bohnen', 'v-mais', 's-pico')).cuisines).toEqual(['mexikanisch'])
    const fusion = flavorMatch(blocks('b-jasminreis', 'p-tofu', 'v-granatapfel', 's-tahini', 'f-sesam'))
    expect(fusion.label).toBe('Orientalisch-Asiatisch-Fusion')
    expect(fusion.cuisines).toEqual(['orientalisch', 'asiatisch'])
    expect(flavorMatch([]).cuisines).toEqual([])
  })
})

describe('Ernährungs-Filter', () => {
  it('vegetarisch schließt vegan ein, vegan schließt Ei und Käse aus', () => {
    const [feta, tofu, lachs] = blocks('p-feta', 'p-tofu', 'p-lachs')
    expect(fitsDiet(tofu!, 'vegetarian')).toBe(true)
    expect(fitsDiet(feta!, 'vegetarian')).toBe(true)
    expect(fitsDiet(feta!, 'vegan')).toBe(false)
    expect(fitsDiet(lachs!, 'vegetarian')).toBe(false)
    expect(fitsDiet(lachs!, 'all')).toBe(true)
  })

  it('lässt in jedem Pflicht-Slot noch Auswahl übrig', () => {
    for (const diet of ['vegetarian', 'vegan'] as const) {
      const cat = catalogForDiet(C, diet)
      for (const slot of SLOTS) expect(cat.filter((b) => b.slot === slot).length).toBeGreaterThanOrEqual(3)
    }
  })

  it('ordnet Teller als vegan, vegetarisch oder gemischt ein', () => {
    expect(comboDiet(blocks('b-quinoa', 'p-tofu', 'v-gurke'))).toBe('vegan')
    expect(comboDiet(blocks('b-quinoa', 'p-feta', 'v-gurke'))).toBe('vegetarian')
    expect(comboDiet(blocks('b-quinoa', 'p-lachs', 'v-gurke'))).toBe('all')
  })

  it('ersetzt nur unpassende Bausteine und lässt ein unpassendes Finish weg', () => {
    const picks = { base: 'b-quinoa', protein: 'p-haehnchen', veg: 'v-gurke' }
    const sauce = C.find((b) => b.slot === 'sauce' && b.diet === 'vegetarian')!
    const nonVeganFinish = C.find((b) => b.slot === 'finish' && b.diet !== 'vegan')
    const input = { ...picks, sauce: sauce.id, ...(nonVeganFinish ? { finish: nonVeganFinish.id } : {}) }
    const out = adaptPicksToDiet(input, C, 'vegan')
    expect(out.base).toBe('b-quinoa')
    expect(out.veg).toBe('v-gurke')
    expect(C.find((b) => b.id === out.protein)?.diet).toBe('vegan')
    expect(C.find((b) => b.id === out.sauce)?.diet).toBe('vegan')
    if (nonVeganFinish) expect(out.finish).toBeUndefined()
    expect(isComplete(out, C)).toBe(true)
    expect(adaptPicksToDiet(input, C, 'all')).toBe(input)
  })

  it('Zufallsteller aus gefiltertem Katalog bleibt im Filter', () => {
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 20; i++) {
      const picks = randomPicks(catalogForDiet(C, 'vegan'), 1, { random })
      expect(comboDiet(pickedBlocks(picks, C))).toBe('vegan')
    }
  })
})
