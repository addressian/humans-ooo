import { useMemo, type MouseEvent } from 'react'
import { resolveDisplay, summaryParagraphs, type DisplayItem } from '../data/editorial'
import { visibleHotPlatforms } from '../data/hotList'
import type { Issue } from '../data/types'
import { monthDay, monthDayFromIso } from '../format'
import { HotList } from './HotList'

function jumpTo(event: MouseEvent<HTMLAnchorElement>, elementId: string) {
  event.preventDefault()
  const target = document.getElementById(elementId)
  if (!target) return
  const bar = document.querySelector('.topbar')
  const offset = (bar instanceof HTMLElement ? bar.getBoundingClientRect().height : 52) + 8
  const top = window.scrollY + target.getBoundingClientRect().top - offset
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' })
}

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

export function IssueView({ issue, archive }: { issue: Issue; archive: boolean }) {
  const display = useMemo(() => resolveDisplay(issue), [issue])
  const hotPlatforms = useMemo(() => visibleHotPlatforms(issue.hot_list), [issue])
  const showStories = display.items.length > 0
  const showHot = hotPlatforms.length > 0

  return (
    <article className="issue">
      {archive && (
        <p className="banner">
          正在查看往期。<a href="#/">回到最新</a>
        </p>
      )}
      <header className="mast">
        <h1>{monthDay(issue.issue_id)}</h1>
      </header>
      {!showStories && !showHot && <p className="empty">本期没有条目。</p>}
      {(showStories || showHot) && (
        <section className="brief" aria-labelledby="brief-h">
          <h2 id="brief-h">速览</h2>
          <ol>
            {display.items.map((item, index) => (
              <li key={item.id}>
                <a href={`#item-${item.id}`} onClick={(event) => jumpTo(event, `item-${item.id}`)}>
                  <span className="n" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span>{item.brief}</span>
                </a>
              </li>
            ))}
            {showHot && (
              <li>
                <a href="#hot-list" onClick={(event) => jumpTo(event, 'hot-list')}>
                  <span className="n" aria-hidden="true">
                    →
                  </span>
                  <span>24 小时热榜</span>
                </a>
              </li>
            )}
          </ol>
        </section>
      )}
      {showStories && (
        <div className="stories">
          {display.items.map((item) => (
            <Story key={item.id} item={item} />
          ))}
        </div>
      )}
      {showHot && <HotList platforms={hotPlatforms} />}
      {(display.coverage || display.limits) && (
        <footer className="colophon">
          {display.coverage && <p>{display.coverage}</p>}
          {display.limits && <p>{display.limits}</p>}
        </footer>
      )}
    </article>
  )
}
