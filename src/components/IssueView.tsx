import { useEffect, useMemo, type KeyboardEvent } from 'react'
import { resolveDisplay, summaryParagraphs, type DisplayIssue, type DisplayItem } from '../data/editorial'
import { visibleHotPlatforms } from '../data/hotList'
import { issueLayout } from '../data/layout'
import { visibleRepoLists } from '../data/repos'
import { survivalLabel } from '../data/survival'
import type { Issue } from '../data/types'
import { monthDayFromIso } from '../format'
import { nextIssueTab, type IssueTab } from '../route'
import { HotList } from './HotList'
import { RepoList } from './RepoList'

function Story({ item, lead }: { item: DisplayItem; lead: boolean }) {
  const news = item.item
  const source = news.sources[0]
  return (
    <details className={lead ? 'story lead' : 'story'} id={`item-${item.id}`}>
      <summary>
        <h3>{item.title}</h3>
        {item.brief !== item.title && <span className="dek">{item.brief}</span>}
        <span className="story-meta">
          {item.tag && <span className="tag">{item.tag}</span>}
          {source && <span className="from">{source.name}</span>}
          <time dateTime={news.published_at}>{monthDayFromIso(news.published_at)}</time>
          <span className="more" aria-hidden="true" />
        </span>
      </summary>
      <div className="story-full">
        {summaryParagraphs(item.summary).map((paragraph, index) => (
          <p className="body" key={`${item.id}-${index}`}>
            {paragraph}
          </p>
        ))}
        {item.note && (
          <p className="ed">
            <strong>编注</strong> {item.note}
          </p>
        )}
        {news.heat.score > 0 && <span className="heat">{news.heat.label}</span>}
        {news.sources.length > 0 && (
          <p className="sources">
            <span className="sources-label">来源</span>
            {news.sources.map((entry) => (
              <a key={entry.url} href={entry.url} target="_blank" rel="noopener noreferrer">
                {entry.name}
              </a>
            ))}
          </p>
        )}
      </div>
    </details>
  )
}

function RecommendPane({ issue, display }: { issue: Issue; display: DisplayIssue }) {
  const layout = useMemo(() => issueLayout(issue, display.items), [issue, display])
  if (display.items.length === 0) return <p className="empty">本期没有条目。</p>
  return (
    <>
      <aside className="observation" aria-label="碳基生物观察笔记">
        {display.observation && <p>{display.observation}</p>}
        <p className="observation-meta">
          共 {display.items.length} 条 · 续命指数：{survivalLabel(display.flags)}
        </p>
      </aside>
      <section className="group" aria-labelledby="picks-h">
        <h2 id="picks-h">{layout.groups.length > 0 ? '先看这几条' : '本期内容'}</h2>
        {layout.picks.map((item) => (
          <Story key={item.id} item={item} lead />
        ))}
      </section>
      {layout.groups.map((group, index) => (
        <section className="group" key={group.title} aria-labelledby={`group-${index}`}>
          <h2 id={`group-${index}`}>
            {group.title} <span className="cnt">{group.items.length}</span>
          </h2>
          {group.items.map((item) => (
            <Story key={item.id} item={item} lead={false} />
          ))}
        </section>
      ))}
    </>
  )
}

const TAB_LABEL: Record<IssueTab, string> = {
  recommend: '推荐',
  hot: '热榜',
  repos: '热门仓库',
}

function tabDomId(tab: IssueTab): string {
  switch (tab) {
    case 'recommend':
      return 'tab-recommend'
    case 'hot':
      return 'tab-hot'
    case 'repos':
      return 'tab-repos'
    default: {
      const neverTab: never = tab
      return neverTab
    }
  }
}

function panelDomId(tab: IssueTab): string {
  switch (tab) {
    case 'recommend':
      return 'panel-recommend'
    case 'hot':
      return 'panel-hot'
    case 'repos':
      return 'panel-repos'
    default: {
      const neverTab: never = tab
      return neverTab
    }
  }
}

function IssueTabs({
  tab,
  tabs,
  hrefs,
}: {
  tab: IssueTab
  tabs: readonly IssueTab[]
  hrefs: Record<IssueTab, string>
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIssueTab(tab, event.key, tabs)
    if (!next) return
    event.preventDefault()
    const target = document.getElementById(tabDomId(next))
    if (!(target instanceof HTMLAnchorElement)) return
    target.focus()
    if (next !== tab) target.click()
  }

  return (
    <div className="tabs" role="tablist" aria-label="本期" onKeyDown={onKeyDown}>
      {tabs.map((id) => (
        <a
          key={id}
          id={tabDomId(id)}
          role="tab"
          href={hrefs[id]}
          aria-selected={tab === id}
          aria-controls={panelDomId(id)}
          tabIndex={tab === id ? 0 : -1}
        >
          {TAB_LABEL[id]}
        </a>
      ))}
    </div>
  )
}

export function IssueView({
  issue,
  archive,
  tab,
  recommendHref,
  hotHref,
  reposHref,
}: {
  issue: Issue
  archive: boolean
  tab: IssueTab
  recommendHref: string
  hotHref: string
  reposHref: string
}) {
  const display = useMemo(() => resolveDisplay(issue), [issue])
  const hotPlatforms = useMemo(() => visibleHotPlatforms(issue.hot_list), [issue])
  const repoLists = useMemo(() => visibleRepoLists(issue.repos), [issue])
  const showHot = hotPlatforms.length > 0
  const showRepos = repoLists.length > 0
  const showTabs = showHot || showRepos
  const tabs: IssueTab[] = ['recommend']
  if (showHot) tabs.push('hot')
  if (showRepos) tabs.push('repos')
  const active: IssueTab = tab === 'hot' && showHot ? 'hot' : tab === 'repos' && showRepos ? 'repos' : 'recommend'

  useEffect(() => {
    if (tab !== 'repos' || showRepos) return
    const current = window.location.hash
    const already =
      current === recommendHref || (recommendHref === '#/' && (current === '' || current === '#' || current === '#/'))
    if (already) return
    window.location.hash = recommendHref
  }, [recommendHref, showRepos, tab])
  const windowHours = issue.hot_list?.window_hours ?? 24
  const hrefs: Record<IssueTab, string> = {
    recommend: recommendHref,
    hot: hotHref,
    repos: reposHref,
  }

  let panel
  switch (active) {
    case 'hot':
      panel = (
        <div className="tab-panel" role="tabpanel" id="panel-hot" aria-labelledby="tab-hot">
          <HotList platforms={hotPlatforms} windowHours={windowHours} />
        </div>
      )
      break
    case 'repos':
      panel = (
        <div className="tab-panel" role="tabpanel" id="panel-repos" aria-labelledby="tab-repos">
          {issue.repos && <RepoList repos={issue.repos} issueId={issue.issue_id} />}
        </div>
      )
      break
    case 'recommend':
      panel = showTabs ? (
        <div className="tab-panel" role="tabpanel" id="panel-recommend" aria-labelledby="tab-recommend">
          <RecommendPane issue={issue} display={display} />
        </div>
      ) : (
        <RecommendPane issue={issue} display={display} />
      )
      break
    default: {
      const neverTab: never = active
      panel = neverTab
      break
    }
  }

  return (
    <article className="issue">
      {archive && (
        <p className="banner">
          正在查看往期。<a href="#/">回到最新</a>
        </p>
      )}
      {showTabs && <IssueTabs tab={active} tabs={tabs} hrefs={hrefs} />}
      {panel}
      {(display.coverage || display.limits) && (
        <footer className="colophon">
          {display.coverage && <p>{display.coverage}</p>}
          {display.limits && <p>{display.limits}</p>}
        </footer>
      )}
    </article>
  )
}
