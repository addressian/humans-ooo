import { useEffect, useState } from 'react'

export type IssueTab = 'recommend' | 'hot' | 'repos'

const ISSUE_TABS: readonly IssueTab[] = ['recommend', 'hot', 'repos']

export type Route =
  | { readonly name: 'latest'; readonly tab: IssueTab }
  | { readonly name: 'history' }
  | { readonly name: 'issue'; readonly issueId: string; readonly tab: IssueTab }

function tabFromSegment(segment: string | undefined): IssueTab {
  switch (segment) {
    case 'hot':
      return 'hot'
    case 'repos':
      return 'repos'
    default:
      return 'recommend'
  }
}

export function parseHash(hash: string): Route {
  const path = hash.startsWith('#') ? hash.slice(1) : hash
  if (path === '/history') return { name: 'history' }
  if (path === '' || path === '/' || path === 'hot' || path === '/hot' || path === 'repos' || path === '/repos') {
    const segment = path === '/hot' ? 'hot' : path === '/repos' ? 'repos' : path
    return { name: 'latest', tab: tabFromSegment(segment === '/' || segment === '' ? undefined : segment) }
  }
  const issue = /^\/issues\/(\d{4}-\d{2}-\d{2})(?:\/(hot|repos))?$/.exec(path)
  if (issue?.[1]) return { name: 'issue', issueId: issue[1], tab: tabFromSegment(issue[2]) }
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
    switch (tab) {
      case 'recommend':
        return `#/issues/${issueId}`
      case 'hot':
        return `#/issues/${issueId}/hot`
      case 'repos':
        return `#/issues/${issueId}/repos`
      default: {
        const neverTab: never = tab
        return neverTab
      }
    }
  }
  switch (tab) {
    case 'recommend':
      return '#/'
    case 'hot':
      return '#hot'
    case 'repos':
      return '#repos'
    default: {
      const neverTab: never = tab
      return neverTab
    }
  }
}

/** Arrow keys move between the visible issue tabs. Home and End jump to the ends. */
export function nextIssueTab(current: IssueTab, key: string, tabs: readonly IssueTab[] = ISSUE_TABS): IssueTab | null {
  if (tabs.length === 0) return null
  const index = tabs.indexOf(current)
  const at = index >= 0 ? index : 0
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return tabs[(at + 1) % tabs.length] ?? null
    case 'ArrowLeft':
    case 'ArrowUp':
      return tabs[(at - 1 + tabs.length) % tabs.length] ?? null
    case 'Home':
      return tabs[0] ?? null
    case 'End':
      return tabs[tabs.length - 1] ?? null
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
