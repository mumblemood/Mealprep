import { useEffect, useState } from 'react'

export const ROUTES = ['vault', 'recipes', 'planner', 'shopping', 'settings'] as const
export type Route = (typeof ROUTES)[number]

function parse(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split('/')[0] ?? ''
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'vault'
}

/** Minimaler Hash-Router – funktioniert offline & auf statischem Hosting ohne Rewrites. */
export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parse(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return [route, (r) => { window.location.hash = `/${r}` }]
}
