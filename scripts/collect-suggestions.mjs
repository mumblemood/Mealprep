// Hängt neue Änderungsvorschläge an docs/AENDERUNGSVORSCHLAEGE.md an.
// Aufruf: node scripts/collect-suggestions.mjs <neue.json> <ziel.md>
// neue.json: [{ "id": uuid, "text": string, "date": "YYYY-MM-DD" }]
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Nutzertext entschärfen: kein HTML, kein Markdown, keine Steuer- oder unsichtbaren Zeichen. */
export function escapeSuggestion(text) {
  return text
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[^\P{C}\n\u200d]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_[\]#|~]/g, '\\$&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Ergänzt nur Vorschläge, deren ID noch nicht in der Datei steht; Bestehendes bleibt unverändert. */
export function appendSuggestions(markdown, suggestions) {
  const fresh = suggestions.filter((s) => !markdown.includes(`<!-- vorschlag:${s.id} -->`))
  if (fresh.length === 0) return markdown
  const entries = fresh.map(({ id, text, date }) => {
    const quote = escapeSuggestion(text).split('\n').map((line) => `  > ${line}`.trimEnd())
    return [`- [ ] **${date}** <!-- vorschlag:${id} -->`, '', ...quote].join('\n')
  })
  return `${markdown.trimEnd()}\n\n${entries.join('\n\n')}\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source, target] = process.argv.slice(2)
  const before = readFileSync(target, 'utf8')
  writeFileSync(target, appendSuggestions(before, JSON.parse(readFileSync(source, 'utf8'))))
}
