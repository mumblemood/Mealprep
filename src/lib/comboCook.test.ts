import { describe, expect, it } from 'vitest'
import { BUILDING_BLOCKS } from '../seed/modules'
import { comboCookPlan } from './comboCook'

const blocks = (...ids: string[]) => ids.map((id) => BUILDING_BLOCKS.find((b) => b.id === id)!)

describe('comboCookPlan', () => {
  const plan = comboCookPlan(blocks('b-jasminreis', 'p-tofu', 'v-gurke', 's-erdnuss', 'f-sesam'), 2)

  it('legt Garzeiten so, dass alles gleichzeitig fertig ist', () => {
    const cooks = plan.steps.filter((s) => s.kind === 'cook')
    for (const c of cooks) expect(c.start + c.duration).toBe(plan.totalMinutes)
    expect(plan.anchor?.id).toBe('b-jasminreis')
  })

  it('erledigt Handarbeit während der Reis quillt', () => {
    const sauce = plan.steps.find((s) => s.id === 's-erdnuss-prep')!
    expect(sauce.whileText).toBe('Während der Reis quillt')
  })

  it('endet mit dem Anrichten und skaliert Mengen', () => {
    expect(plan.steps.at(-1)!.kind).toBe('serve')
    expect(plan.steps.find((s) => s.id === 'b-jasminreis-cook')!.amount).toBe('150 g roh')
  })

  it('Handarbeit überschneidet sich nicht', () => {
    const preps = plan.steps.filter((s) => s.kind === 'prep').sort((a, b) => a.start - b.start)
    for (let n = 1; n < preps.length; n++) expect(preps[n]!.start).toBeGreaterThanOrEqual(preps[n - 1]!.start + preps[n - 1]!.duration)
  })

  it('kündigt den Ofen an', () => {
    const p = comboCookPlan(blocks('b-suesskartoffel', 'p-kichererbsen', 'v-spinat', 's-tahini'), 1)
    expect(p.steps[0]!.id).toBe('oven')
    expect(p.format).toBe('bowl')
  })
})
