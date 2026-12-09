import { useEffect, useMemo, type KeyboardEvent } from 'react'
import { resolveDisplay, summaryParagraphs, type DisplayItem } from '../data/editorial'
import { visibleHotPlatforms } from '../data/hotList'
import { visibleRepoLists } from '../data/repos'
import type { Issue } from '../data/types'
import { monthDayFromIso } from '../format'
import { nextIssueTab, type IssueTab } from '../route'
import { HotList } from './HotList'
import { jumpTo } from './jumpTo'
import { RepoList } from './RepoList'

function Story({ item }: { item: DisplayItem }) {
  return (
    <section className="story" id={`item-${item.id}`}>
      <h2>{item.title}</h2>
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
      <div className="story-meta">
        {item.tag && <span className="tag">{item.tag}</span>}
        <time dateTime={item.item.published_at}>{monthDayFromIso(item.item.published_at)}</time>
        {item.item.heat.score > 0 && <span className="heat">{item.item.heat.label}</span>}
      </div>
      {item.item.sources.length > 0 && (
        <p className="sources">
          <span className="sources-label">来源</span>
          {item.item.sources.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
              {source.name}
            </a>
          ))}
        </p>
      )}
    </section>
  )
}

function RecommendPane({ items }: { items: DisplayItem[] }) {
  if (items.length === 0) return <p className="empty">本期没有条目。</p>
  return (
    <>
      <section className="brief" aria-labelledby="brief-h">
        <h2 id="brief-h">速览</h2>
        <ol>
          {items.map((item, index) => (
            <li key={item.id}>
              <a href={`#item-${item.id}`} onClick={(event) => jumpTo(event, `item-${item.id}`)}>
                <span className="n" aria-hidden="true">
                  {index + 1}
                </span>
                <span>{item.brief}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>
      <div className="stories">
        {items.map((item) => (
          <Story key={item.id} item={item} />
        ))}
      </div>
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
          <RecommendPane items={display.items} />
        </div>
      ) : (
        <RecommendPane items={display.items} />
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
