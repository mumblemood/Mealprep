import { useEffect, useState } from 'react'

export const ROUTES = ['build', 'vault', 'recipes', 'planner', 'shopping', 'settings'] as const
export type Route = (typeof ROUTES)[number]

export interface Location {
  route: Route
  /** Weitere Pfadsegmente, z. B. `#/recipes/abc/edit` → `['abc', 'edit']`. */
  params: string[]
}

export function parseHash(hash: string): Location {
  const [name = '', ...params] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const route = (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'build'
  return { route, params: route === name ? params : [] }
}

export function navigate(route: Route, ...params: string[]): void {
  window.location.hash = '/' + [route, ...params].map(encodeURIComponent).join('/')
}

/** Minimaler Hash-Router – funktioniert offline & auf statischem Hosting ohne Rewrites. */
export function useHashRoute(): Location {
  const [loc, setLoc] = useState<Location>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setLoc(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return loc
}
