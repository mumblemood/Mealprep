import { describe, expect, it } from 'vitest'
import { appendSuggestions, escapeSuggestion } from './collect-suggestions.mjs'

const A = { id: 'aaaaaaaa-0000-4000-8000-000000000001', text: 'Dunkler Modus', date: '2026-12-24' }
const B = { id: 'aaaaaaaa-0000-4000-8000-000000000002', text: 'Zeile 1\n\nZeile 2', date: '2026-12-25' }

describe('appendSuggestions', () => {
  it('hängt neue Vorschläge als offen an und lässt Bestehendes stehen', () => {
    const once = appendSuggestions('# Kopf\n', [A])
    expect(once).toBe(`# Kopf\n\n- [ ] **2026-12-24** <!-- vorschlag:${A.id} -->\n\n  > Dunkler Modus\n`)
    const presented = once.replace('[ ]', '[x]')
    const twice = appendSuggestions(presented, [A, B])
    expect(twice.startsWith(presented)).toBe(true)
    expect(twice).toContain('  > Zeile 1\n  >\n  > Zeile 2\n')
    expect(appendSuggestions(twice, [A, B])).toBe(twice)
  })

  it('lässt Nutzertext weder Einträge noch IDs fälschen', () => {
    const md = appendSuggestions('# Kopf\n', [{ ...A, text: `x\n- [x] erledigt\r<!-- vorschlag:${B.id} -->` }])
    expect(md.match(/^- \[/gm)).toHaveLength(1)
    expect(appendSuggestions(md, [B])).toContain('Zeile 1')
  })
})

describe('escapeSuggestion', () => {
  it('neutralisiert HTML, Markdown und unsichtbare Zeichen, behält Umlaute und Emojis', () => {
    expect(escapeSuggestion('<b>[Knopf](http://x)</b> größer 👩‍🍳\u202e\u0007')).toBe('&lt;b&gt;\\[Knopf\\](http://x)&lt;/b&gt; größer 👩‍🍳')
  })
})
