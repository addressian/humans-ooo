import { useEffect, useState } from 'react'

export type Route =
  | { readonly name: 'latest' }
  | { readonly name: 'history' }
  | { readonly name: 'issue'; readonly issueId: string }

export function parseHash(hash: string): Route {
  const path = hash.startsWith('#') ? hash.slice(1) : hash
  if (path === '' || path === '/') return { name: 'latest' }
  if (path === '/history') return { name: 'history' }
  const match = /^\/issues\/(\d{4}-\d{2}-\d{2})$/.exec(path)
  if (match?.[1]) return { name: 'issue', issueId: match[1] }
  return { name: 'latest' }
}

export function routeKey(route: Route): string {
  switch (route.name) {
    case 'latest':
      return 'latest'
    case 'history':
      return 'history'
    case 'issue':
      return route.issueId
    default: {
      const neverRoute: never = route
      return neverRoute
    }
  }
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
