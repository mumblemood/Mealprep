import { useEffect, useState } from 'react'
import { installScrollMemory, readEntryState } from './scrollMemory'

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

export function routeHash(route: Route, ...params: string[]): string {
  return '#/' + [route, ...params].map(encodeURIComponent).join('/')
}

export function navigate(route: Route, ...params: string[]): void {
  window.location.hash = routeHash(route, ...params).slice(1)
}

/**
 * „Zurück“-Knopf in der App: Kam der Nutzer genau von dieser Seite, geht es per
 * Verlauf zurück (inkl. alter Scrollposition), sonst normal dorthin navigieren.
 */
export function navigateBack(route: Route, ...params: string[]): void {
  const target = routeHash(route, ...params)
  const prev = readEntryState(history.state)?.prevHash
  if (prev !== undefined && parseHashKey(prev) === parseHashKey(target)) history.back()
  else navigate(route, ...params)
}

function parseHashKey(hash: string): string {
  const { route, params } = parseHash(hash)
  return [route, ...params].join('/')
}

/** Minimaler Hash-Router – funktioniert offline & auf statischem Hosting ohne Rewrites. */
export function useHashRoute(): Location {
  const [loc, setLoc] = useState<Location>(() => parseHash(window.location.hash))
  useEffect(() => {
    const memory = installScrollMemory()
    const onChange = (e: HashChangeEvent) => {
      setLoc(parseHash(window.location.hash))
      memory.onHashChange(e)
    }
    window.addEventListener('hashchange', onChange)
    return () => {
      window.removeEventListener('hashchange', onChange)
      memory.dispose()
    }
  }, [])
  return loc
}
