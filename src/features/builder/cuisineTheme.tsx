import { CUISINE_LABELS, type Cuisine } from '../../types'
import type { FlavorMatch } from '../../lib/combo'

/**
 * Stimmungen je Küche für den Hintergrund des Tellers: ruhiger Farbverlauf
 * und ein Spruch. Bei Fusionen gehen beide Küchen von links nach rechts ineinander über.
 */
export interface CuisineTheme {
  from: string
  to: string
  ink: string
  tagline: string
}

export const CUISINE_THEMES: Record<Cuisine, CuisineTheme> = {
  mediterran: {
    from: '#DCEBF3',
    to: '#F6ECCF',
    ink: '#3E77A3',
    tagline: 'Sonne, Zitrone, Olivenöl',
  },
  asiatisch: {
    from: '#F8DED6',
    to: '#FBF1E2',
    ink: '#C8432F',
    tagline: 'Umami, Crunch und ein Hauch Schärfe',
  },
  mexikanisch: {
    from: '#FCD9BF',
    to: '#F9D3DE',
    ink: '#D1495B',
    tagline: 'Limette, Rauch und Fiesta',
  },
  indisch: {
    from: '#FCE6B4',
    to: '#F6D3E2',
    ink: '#B5375E',
    tagline: 'Gewürze, die tanzen',
  },
  orientalisch: {
    from: '#D3EDE8',
    to: '#F5E6C2',
    ink: '#1E7F74',
    tagline: 'Sesam, Granatapfel und Gewürzbasar',
  },
  heimisch: {
    from: '#E4EED9',
    to: '#F4EBDD',
    ink: '#6B8E4E',
    tagline: 'Ehrlich, knusprig, gemütlich',
  },
}

const FREESTYLE: CuisineTheme = {
  from: '#FFFFFF',
  to: '#F3EEE6',
  ink: '#B9AE9C',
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
  return (
    <div key={match.label} aria-hidden className="pointer-events-none absolute inset-0 animate-[fade_600ms_ease-out]">
      <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${a.from}, ${b === a ? a.to : b.from})` }} />
    </div>
  )
}
