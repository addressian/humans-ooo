import { useMemo, type KeyboardEvent } from 'react'
import { resolveDisplay, summaryParagraphs, type DisplayItem } from '../data/editorial'
import { visibleHotPlatforms } from '../data/hotList'
import type { Issue } from '../data/types'
import { monthDay, monthDayFromIso } from '../format'
import { nextIssueTab, type IssueTab } from '../route'
import { HotList } from './HotList'
import { jumpTo } from './jumpTo'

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

function IssueTabs({
  tab,
  recommendHref,
  hotHref,
}: {
  tab: IssueTab
  recommendHref: string
  hotHref: string
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextIssueTab(tab, event.key)
    if (!next) return
    event.preventDefault()
    const target = document.getElementById(next === 'hot' ? 'tab-hot' : 'tab-recommend')
    if (!(target instanceof HTMLAnchorElement)) return
    target.focus()
    if (next !== tab) target.click()
  }

  return (
    <div className="tabs" role="tablist" aria-label="本期" onKeyDown={onKeyDown}>
      <a
        id="tab-recommend"
        role="tab"
        href={recommendHref}
        aria-selected={tab === 'recommend'}
        aria-controls="panel-recommend"
        tabIndex={tab === 'recommend' ? 0 : -1}
      >
        推荐
      </a>
      <a
        id="tab-hot"
        role="tab"
        href={hotHref}
        aria-selected={tab === 'hot'}
        aria-controls="panel-hot"
        tabIndex={tab === 'hot' ? 0 : -1}
      >
        热榜
      </a>
    </div>
  )
}

export function IssueView({
  issue,
  archive,
  tab,
  recommendHref,
  hotHref,
}: {
  issue: Issue
  archive: boolean
  tab: IssueTab
  recommendHref: string
  hotHref: string
}) {
  const display = useMemo(() => resolveDisplay(issue), [issue])
  const hotPlatforms = useMemo(() => visibleHotPlatforms(issue.hot_list), [issue])
  const showHot = hotPlatforms.length > 0
  const hotTab = showHot && tab === 'hot'
  const windowHours = issue.hot_list?.window_hours ?? 24

  return (
    <article className="issue">
      {archive && (
        <p className="banner">
          正在查看往期。<a href="#/">回到最新</a>
        </p>
      )}
      <header className="mast">
        <h1>{monthDay(issue.issue_id)}</h1>
        {showHot && <IssueTabs tab={tab} recommendHref={recommendHref} hotHref={hotHref} />}
      </header>
      {hotTab ? (
        <div className="tab-panel" role="tabpanel" id="panel-hot" aria-labelledby="tab-hot">
          <HotList platforms={hotPlatforms} windowHours={windowHours} />
        </div>
      ) : showHot ? (
        <div className="tab-panel" role="tabpanel" id="panel-recommend" aria-labelledby="tab-recommend">
          <RecommendPane items={display.items} />
        </div>
      ) : (
        <RecommendPane items={display.items} />
      )}
      {(display.coverage || display.limits) && (
        <footer className="colophon">
          {display.coverage && <p>{display.coverage}</p>}
          {display.limits && <p>{display.limits}</p>}
        </footer>
      )}
    </article>
  )
}
