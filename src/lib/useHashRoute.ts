import { useEffect, useState } from 'react'
import { installScrollMemory, newScrollKey, readEntryState } from './scrollMemory'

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
 * Aktuelle Seite im Verlauf ersetzen, statt eine neue anzuhängen – für Weiterleitungen
 * und erledigte Formulare, auf denen „Zurück“ sonst wieder landen würde.
 */
export function navigateReplace(route: Route, ...params: string[]): void {
  const oldURL = window.location.href
  const trail = readEntryState(history.state)?.trail ?? []
  history.replaceState({ scrollKey: newScrollKey(), trail }, '', routeHash(route, ...params))
  // replaceState meldet sich nicht selbst beim Router
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: window.location.href }))
}

/**
 * Zur letzten Seite im Verlauf zurück, die `matches` erfüllt (inkl. alter Scrollposition).
 * Gibt es keine, ersetzt die angegebene Seite die aktuelle.
 */
export function navigateBackTo(matches: (page: Location) => boolean, route: Route, ...params: string[]): void {
  const trail = readEntryState(history.state)?.trail ?? []
  const index = trail.findLastIndex((hash) => matches(parseHash(hash)))
  if (index >= 0) history.go(index - trail.length)
  else navigateReplace(route, ...params)
}

/**
 * „Zurück“-Knopf in der App: immer zur vorherigen Seite, egal welche das war. Die angegebene
 * Seite gilt nur, wenn es keine gibt (z. B. direkt über einen Link eingestiegen).
 */
export function navigateBack(route: Route, ...params: string[]): void {
  navigateBackTo(() => true, route, ...params)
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
