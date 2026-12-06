import { useCallback, useEffect, useRef, useState } from 'react'
import { Header } from './components/Header'
import { HistoryView } from './components/HistoryView'
import { IssueView } from './components/IssueView'
import { PullToRefresh } from './components/PullToRefresh'
import type { DataSource } from './data/DataSource'
import { readIndex, readLastIssue, saveIndex, saveIssue } from './data/issueCache'
import type { Issue, IssueIndex } from './data/types'
import { errorMessage, latestIssueId } from './format'
import { routeKey, useHashRoute, type Route } from './route'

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

function Status({
  title,
  detail,
  onRetry,
}: {
  title: string
  detail?: string
  onRetry?: () => void
}) {
  return (
    <div className="status">
      <h1>{title}</h1>
      {detail && <p>{detail}</p>}
      {onRetry && (
        <button type="button" className="button" onClick={onRetry}>
          重试
        </button>
      )}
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
  const [refreshError, setRefreshError] = useState<string | null>(null)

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
      if (refresh) setRefreshError(null)
      try {
        const next = await source.loadIndex()
        if (token !== indexToken.current) return
        saveIndex(next)
        setIndex(next)
        setIndexFromCache(false)
        setIndexError(null)
      } catch (error) {
        if (token !== indexToken.current) return
        if (refresh && indexRef.current) {
          setRefreshError('刷新失败，仍显示当前内容。')
          return
        }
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
      if (refresh) setRefreshError(null)
      try {
        const next = nextRoute.name === 'issue' ? await source.loadIssue(nextRoute.issueId) : await source.loadLatest()
        if (token !== issueToken.current) return
        saveIssue(next)
        setIssue(next)
        setIssueFromCache(false)
        setIssueError(null)
        setLoadedFor(key)
      } catch (error) {
        if (token !== issueToken.current) return
        if (keepVisible && issueRef.current && loadedForRef.current === key) {
          setRefreshError('刷新失败，仍显示当前内容。')
          return
        }
        const cached = readLastIssue()
        const canUse =
          cached !== null && (nextRoute.name === 'latest' || cached.issue_id === nextRoute.issueId)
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

  useEffect(() => {
    if (route.name === 'history') return
    void loadIssue(route, false)
  }, [loadIssue, route])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    if (route.name === 'history') {
      document.title = '往期 · 人类退休办'
      return
    }
    if (issue && loadedFor === routeKey(route)) {
      const series = issue.title ?? '每日科技动态'
      document.title = `${series} · ${issue.issue_id} · 人类退休办`
      return
    }
    document.title = '人类退休办'
  }, [issue, loadedFor, route])

  const onRefresh = useCallback(() => {
    if (route.name === 'history') {
      void loadIndex(true)
      return
    }
    void loadIssue(route, true)
  }, [loadIndex, loadIssue, route])

  const key = routeKey(route)
  const issueReady = issue !== null && loadedFor === key && route.name !== 'history'
  const showingCache = route.name === 'history' ? indexFromCache : issueFromCache
  const hasContent = route.name === 'history' ? index !== null : issueReady
  const latestId = index ? latestIssueId(index.issues) : null
  const archive = route.name === 'issue' && latestId !== null && issue?.issue_id !== latestId

  let body
  switch (route.name) {
    case 'history':
      if (index) body = <HistoryView index={index} />
      else if (!indexLoading && indexError) body = <Status title="往期加载失败" detail={indexError} onRetry={onRefresh} />
      else body = <Status title="正在加载…" />
      break
    case 'latest':
    case 'issue':
      if (issueReady && issue) body = <IssueView key={issue.issue_id} issue={issue} archive={archive} />
      else if (issueError && loadedFor === key) body = <Status title="这一期加载失败" detail={issueError} onRetry={onRefresh} />
      else body = <Status title="正在加载…" />
      break
    default: {
      const neverRoute: never = route
      body = neverRoute
      break
    }
  }

  const headerMode = route.name === 'history' ? 'history' : 'issue'

  return (
    <>
      <a className="skip" href="#content">
        跳到正文
      </a>
      <Header refreshing={refreshing} onRefresh={onRefresh} mode={headerMode} />
      <PullToRefresh onRefresh={onRefresh} refreshing={refreshing}>
        <main id="content" aria-busy={refreshing}>
          {hasContent && (showingCache || !online) && (
            <p className="offline" role="status">
              {showingCache ? '网络不可用，正在显示上次打开的内容。' : '你目前离线，显示的是已缓存的内容。'}
            </p>
          )}
          {refreshError && (
            <p className="refresh-error" role="alert">
              {refreshError}
            </p>
          )}
          {body}
        </main>
      </PullToRefresh>
    </>
  )
}
