import type { CSSProperties } from 'react'
import { CUISINE_LABELS, type Cuisine } from '../../types'
import type { FlavorMatch } from '../../lib/combo'

/**
 * Stimmungen je Küche für den Hintergrund des Tellers: Farbverlauf, Muster und
 * ein Spruch. Bei Fusionen werden beide Küchen von links nach rechts überblendet.
 */
export interface CuisineTheme {
  from: string
  to: string
  ink: string
  /** SVG-Kachel (ohne `<svg>`-Hülle), 40 × 40. */
  tile: string
  tagline: string
}

const svg = (body: string, ink: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40' fill='none' stroke='${ink}' fill-opacity='1'>${body}</svg>`)}")`

export const CUISINE_THEMES: Record<Cuisine, CuisineTheme> = {
  mediterran: {
    from: '#DCEBF3',
    to: '#F6ECCF',
    ink: '#3E77A3',
    // Azulejo-Kachel
    tile: "<rect x='4' y='4' width='32' height='32' rx='2' stroke-width='1.2'/><circle cx='20' cy='20' r='7' stroke-width='1.2'/><path d='M20 4v9M20 27v9M4 20h9M27 20h9' stroke-width='1.2'/>",
    tagline: 'Sonne, Zitrone, Olivenöl',
  },
  asiatisch: {
    from: '#F8DED6',
    to: '#FBF1E2',
    ink: '#C8432F',
    // Seigaiha-Wellen
    tile: "<path d='M0 40a20 20 0 0 1 40 0M6 40a14 14 0 0 1 28 0M12 40a8 8 0 0 1 16 0M-20 20a20 20 0 0 1 40 0M20 20a20 20 0 0 1 40 0' stroke-width='1.1'/>",
    tagline: 'Umami, Crunch und ein Hauch Schärfe',
  },
  mexikanisch: {
    from: '#FCD9BF',
    to: '#F9D3DE',
    ink: '#D1495B',
    // Zickzack wie ein Sarape
    tile: "<path d='M0 12l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6M0 30l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6' stroke-width='1.4'/><circle cx='20' cy='21' r='1.6' fill='#2A9D8F' stroke='none'/>",
    tagline: 'Limette, Rauch und Fiesta',
  },
  indisch: {
    from: '#FCE6B4',
    to: '#F6D3E2',
    ink: '#B5375E',
    // Mandala-Punkte
    tile: "<circle cx='20' cy='20' r='9' stroke-width='1'/><circle cx='20' cy='20' r='3' fill='#E09F3E' stroke='none'/>" +
      [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<circle cx='${(20 + 13 * Math.cos((a * Math.PI) / 180)).toFixed(1)}' cy='${(20 + 13 * Math.sin((a * Math.PI) / 180)).toFixed(1)}' r='1.3' fill='#B5375E' stroke='none'/>`).join(''),
    tagline: 'Gewürze, die tanzen',
  },
  orientalisch: {
    from: '#D3EDE8',
    to: '#F5E6C2',
    ink: '#1E7F74',
    // Achtzackiger Stern
    tile: "<path d='M20 6l4 6h7v7l6 4-6 4v7h-7l-4 6-4-6H9v-7l-6-4 6-4v-7h7z' stroke-width='1.1'/><circle cx='20' cy='23' r='3' fill='#D4A537' stroke='none'/>",
    tagline: 'Sesam, Granatapfel und Gewürzbasar',
  },
  heimisch: {
    from: '#E4EED9',
    to: '#F4EBDD',
    ink: '#6B8E4E',
    // Vichy-Karo
    tile: "<path d='M0 10h40M0 30h40M10 0v40M30 0v40' stroke-width='5' stroke-opacity='.35'/>",
    tagline: 'Ehrlich, knusprig, gemütlich',
  },
}

const FREESTYLE: CuisineTheme = {
  from: '#FFFFFF',
  to: '#F3EEE6',
  ink: '#B9AE9C',
  tile: "<circle cx='10' cy='10' r='1.4' fill='#B9AE9C' stroke='none'/><circle cx='30' cy='30' r='1.4' fill='#B9AE9C' stroke='none'/>",
  tagline: 'Freestyle – alles darf, nichts muss',
}

export function themesFor(match: FlavorMatch): [CuisineTheme, CuisineTheme] {
  const [a, b] = match.cuisines
  const first = a ? CUISINE_THEMES[a] : FREESTYLE
  return [first, b ? CUISINE_THEMES[b] : first]
}

export function fusionTagline(match: FlavorMatch): string {
  const [a, b] = match.cuisines
  if (a && b) return `${CUISINE_LABELS[a]} trifft ${CUISINE_LABELS[b]}`
  return themesFor(match)[0].tagline
}

/** Hintergrund-Ebenen; per `key` auf das Label neu montiert, damit er weich überblendet. */
export function CuisineBackdrop({ match }: { match: FlavorMatch }) {
  const [a, b] = themesFor(match)
  const pattern = (t: CuisineTheme, side: 'left' | 'right'): CSSProperties => ({
    backgroundImage: svg(t.tile, t.ink),
    backgroundSize: '40px 40px',
    opacity: 0.22,
    maskImage: a === b ? 'radial-gradient(circle at 50% 35%, transparent 32%, black 70%)' : `linear-gradient(to ${side === 'left' ? 'right' : 'left'}, black 15%, transparent 70%)`,
  })
  return (
    <div key={match.label} aria-hidden className="pointer-events-none absolute inset-0 animate-[fade_600ms_ease-out]">
      <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${a.from}, ${b === a ? a.to : b.from})` }} />
      <div className="absolute inset-0" style={pattern(a, 'left')} />
      {b !== a && <div className="absolute inset-0" style={pattern(b, 'right')} />}
    </div>
  )
}
