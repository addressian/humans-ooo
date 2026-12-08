import { useEffect, useState } from 'react'

export type IssueTab = 'recommend' | 'hot'

export type Route =
  | { readonly name: 'latest'; readonly tab: IssueTab }
  | { readonly name: 'history' }
  | { readonly name: 'issue'; readonly issueId: string; readonly tab: IssueTab }

export function parseHash(hash: string): Route {
  const path = hash.startsWith('#') ? hash.slice(1) : hash
  if (path === '/history') return { name: 'history' }
  if (path === '' || path === '/' || path === 'hot' || path === '/hot') {
    const tab: IssueTab = path === 'hot' || path === '/hot' ? 'hot' : 'recommend'
    return { name: 'latest', tab }
  }
  const issue = /^\/issues\/(\d{4}-\d{2}-\d{2})(\/hot)?$/.exec(path)
  if (issue?.[1]) return { name: 'issue', issueId: issue[1], tab: issue[2] ? 'hot' : 'recommend' }
  return { name: 'latest', tab: 'recommend' }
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

export function issueTabHref(name: 'latest' | 'issue', issueId: string | undefined, tab: IssueTab): string {
  if (name === 'issue' && issueId) {
    return tab === 'hot' ? `#/issues/${issueId}/hot` : `#/issues/${issueId}`
  }
  return tab === 'hot' ? '#hot' : '#/'
}

/** Arrow keys move between the two issue tabs. Home and End jump to the ends. */
export function nextIssueTab(current: IssueTab, key: string): IssueTab | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return current === 'recommend' ? 'hot' : 'recommend'
    case 'ArrowLeft':
    case 'ArrowUp':
      return current === 'hot' ? 'recommend' : 'hot'
    case 'Home':
      return 'recommend'
    case 'End':
      return 'hot'
    default:
      return null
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
