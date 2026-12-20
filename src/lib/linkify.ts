/** Ein Textstück: entweder normaler Text oder ein erkannter Link. */
export type TextSegment = { type: 'text'; text: string } | { type: 'link'; text: string; href: string }

const URL_RE = /https?:\/\/[^\s<>"]+/g
/** Satzzeichen am Ende gehören meist zum Satz, nicht zur URL. */
const TRAILING_PUNCT = /[.,;:!?)\]}'"»“”]+$/

/** Zerlegt Text in normale Abschnitte und http(s)-Links. */
export function linkify(text: string): TextSegment[] {
  const out: TextSegment[] = []
  let last = 0
  for (const m of text.matchAll(URL_RE)) {
    let url = m[0]
    // Schließende Klammer behalten, wenn die URL selbst eine öffnende enthält (z. B. Wikipedia).
    const trail = url.match(TRAILING_PUNCT)?.[0] ?? ''
    if (trail) {
      let keep = 0
      if (trail.startsWith(')') && url.slice(0, -trail.length).includes('(')) keep = 1
      url = url.slice(0, url.length - trail.length + keep)
    }
    const start = m.index
    if (start > last) out.push({ type: 'text', text: text.slice(last, start) })
    out.push({ type: 'link', text: url, href: url })
    last = start + url.length
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) })
  return out
}

/** Kurze Anzeige für einen Link: Host ohne „www.“, z. B. „youtube.com“. */
export function linkLabel(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return href
  }
}
