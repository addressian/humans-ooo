import { useCallback, useEffect, useRef, useState } from 'react'
import { Header } from './components/Header'
import { HistoryView } from './components/HistoryView'
import { IssueView } from './components/IssueView'
import { PullToRefresh } from './components/PullToRefresh'
import { survivalLabel } from './data/survival'
import type { DataSource } from './data/DataSource'
import { resolveDisplay } from './data/editorial'
import { readIndex, readLastIssue, saveIndex, saveIssue } from './data/issueCache'
import type { Issue, IssueIndex } from './data/types'
import { errorMessage, latestIssueId, monthDay } from './format'
import { issueTabHref, routeKey, useHashRoute, type Route } from './route'

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

function OfflineStatus({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="status">
      <h2>断网了，AI 暂时找不到你。</h2>
      <p>连上网再试一次，它就又能找到你了。</p>
      <button type="button" onClick={onRetry}>
        再试一次
      </button>
    </div>
  )
}

export function App({ source }: { source: DataSource }) {
  const route = useHashRoute()
  const online = useOnline()
  const [issue, setIssue] = useState<Issue | null>(null)
  const [issueFromCache, setIssueFromCache] = useState(false)
  const [issueError, setIssueError] = useState<string | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [index, setIndex] = useState<IssueIndex | null>(null)
  const [indexFromCache, setIndexFromCache] = useState(false)
  const [indexError, setIndexError] = useState<string | null>(null)
  const [indexLoading, setIndexLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const issueRef = useRef(issue)
  const loadedForRef = useRef(loadedFor)
  const indexRef = useRef(index)
  const issueToken = useRef(0)
  const indexToken = useRef(0)
  const refreshingJobs = useRef(0)
  issueRef.current = issue
  loadedForRef.current = loadedFor
  indexRef.current = index

  const beginRefresh = useCallback(() => {
    refreshingJobs.current += 1
    setRefreshing(true)
  }, [])

  const endRefresh = useCallback(() => {
    refreshingJobs.current = Math.max(0, refreshingJobs.current - 1)
    if (refreshingJobs.current === 0) setRefreshing(false)
  }, [])

  const loadIndex = useCallback(
    async (refresh: boolean) => {
      const token = ++indexToken.current
      if (refresh) beginRefresh()
      else setIndexLoading(true)
      try {
        const next = await source.loadIndex({ fresh: refresh })
        if (token !== indexToken.current) return
        saveIndex(next)
        setIndex(next)
        setIndexFromCache(false)
        setIndexError(null)
      } catch (error) {
        if (token !== indexToken.current) return
        if (refresh && indexRef.current) return
        const cached = readIndex()
        if (cached) {
          setIndex(cached)
          setIndexFromCache(true)
          setIndexError(null)
          return
        }
        setIndexError(errorMessage(error))
      } finally {
        if (token === indexToken.current) setIndexLoading(false)
        if (refresh) endRefresh()
      }
    },
    [beginRefresh, endRefresh, source],
  )

  const loadIssue = useCallback(
    async (nextRoute: Exclude<Route, { name: 'history' }>, refresh: boolean) => {
      const key = routeKey(nextRoute)
      const token = ++issueToken.current
      const keepVisible = refresh || loadedForRef.current === key
      if (keepVisible) beginRefresh()
      else {
        setLoadedFor(null)
        setIssueError(null)
        setIssueFromCache(false)
      }
      try {
        const next =
          nextRoute.name === 'issue'
            ? await source.loadIssue(nextRoute.issueId, { fresh: refresh })
            : await source.loadLatest({ fresh: refresh })
        if (token !== issueToken.current) return
        saveIssue(next)
        setIssue(next)
        setIssueFromCache(false)
        setIssueError(null)
        setLoadedFor(key)
      } catch (error) {
        if (token !== issueToken.current) return
        if (keepVisible && issueRef.current && loadedForRef.current === key) return
        const cached = readLastIssue()
        const canUse = cached !== null && (nextRoute.name === 'latest' || cached.issue_id === nextRoute.issueId)
        if (canUse && cached) {
          setIssue(cached)
          setIssueFromCache(true)
          setIssueError(null)
          setLoadedFor(key)
          return
        }
        setIssue(null)
        setIssueFromCache(false)
        setIssueError(errorMessage(error))
        setLoadedFor(key)
      } finally {
        if (keepVisible) endRefresh()
      }
    },
    [beginRefresh, endRefresh, source],
  )

  useEffect(() => {
    void loadIndex(false)
  }, [loadIndex])

  const key = routeKey(route)

  // The tab lives on the route but not in the key, so switching 推荐/热榜 does not refetch.
  useEffect(() => {
    if (route.name === 'history') return
    void loadIssue(route, false)
  }, [loadIssue, key])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    if (route.name === 'history') {
      document.title = '人类续命指南 · 往期'
      return
    }
    if (issue && loadedFor === routeKey(route)) {
      document.title = `人类续命指南 · ${monthDay(issue.issue_id)}`
      return
    }
    document.title = '人类续命指南'
  }, [issue, loadedFor, route])

  const onRefresh = useCallback(() => {
    if (route.name === 'history') {
      void loadIndex(true)
      return
    }
    void loadIssue(route, true)
  }, [loadIndex, loadIssue, route])

  const issueReady = issue !== null && loadedFor === key && route.name !== 'history'
  const showingCache = route.name === 'history' ? indexFromCache : issueFromCache
  const hasContent = route.name === 'history' ? index !== null : issueReady
  const offlineCopy = !online || showingCache

  let body
  switch (route.name) {
    case 'history':
      if (index) body = <HistoryView index={index} />
      else if (!indexLoading && indexError) body = <OfflineStatus onRetry={onRefresh} />
      else body = <p className="loading">正在加载…</p>
      break
    case 'latest':
    case 'issue':
      if (issueReady && issue) {
        const latestId = index ? latestIssueId(index.issues) : null
        const archive = route.name === 'issue' && latestId !== null && latestId !== issue.issue_id
        body = (
          <IssueView
            key={issue.issue_id}
            issue={issue}
            archive={archive}
            tab={route.tab}
            recommendHref={issueTabHref(route.name, route.name === 'issue' ? route.issueId : undefined, 'recommend')}
            hotHref={issueTabHref(route.name, route.name === 'issue' ? route.issueId : undefined, 'hot')}
            reposHref={issueTabHref(route.name, route.name === 'issue' ? route.issueId : undefined, 'repos')}
          />
        )
      } else if (issueError && loadedFor === key) body = <OfflineStatus onRetry={onRefresh} />
      else body = <p className="loading">正在加载…</p>
      break
    default: {
      const neverRoute: never = route
      body = neverRoute
      break
    }
  }

  const menuIssue = issueReady && issue ? issue : null
  const menu = menuIssue ? resolveDisplay(menuIssue) : null
  const survival = menu ? survivalLabel(menu.flags) : ''
  const observation = menu?.observation ?? ''
  const shownIssueId = route.name === 'issue' ? route.issueId : issue?.issue_id
  const latestId = index ? latestIssueId(index.issues) : null
  const titleHref =
    !shownIssueId || route.name === 'latest' || (latestId !== null && latestId === shownIssueId)
      ? '#/'
      : `#/issues/${shownIssueId}`

  return (
    <>
      <a className="skip" href="#content">
        跳到正文
      </a>
      <Header
        mode={route.name === 'history' ? 'history' : 'issue'}
        survival={survival}
        observation={observation}
        issueId={issue?.issue_id ?? null}
        titleHref={titleHref}
      />
      <PullToRefresh onRefresh={onRefresh} refreshing={refreshing} online={online}>
        <main id="content" aria-busy={refreshing}>
          {hasContent && offlineCopy && (
            <p className="banner" role="status">
              断网了，AI 暂时找不到你。先给你看上次存下的这期。
            </p>
          )}
          {body}
        </main>
      </PullToRefresh>
    </>
  )
}
