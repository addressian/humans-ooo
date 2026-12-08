import { monthDayFromIso } from '../format'
import { hotTitleParts } from '../data/hotList'
import type { HotItem, HotPlatform } from '../data/types'
import { jumpTo } from './jumpTo'

function HotTitleText({ text }: { text: string }) {
  return hotTitleParts(text).map((part, index) =>
    part.keep ? (
      <span className="keep-token" key={`${index}-${part.text}`}>
        {part.text}
      </span>
    ) : (
      part.text
    ),
  )
}

function HotCard({ item }: { item: HotItem }) {
  const date = item.published_at ? monthDayFromIso(item.published_at) : ''
  return (
    <section className="story hot-card" id={`hot-item-${item.id}`}>
      <h2>
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          <HotTitleText text={item.title} />
        </a>
      </h2>
      {item.brief && <p className="body">{item.brief}</p>}
      {(item.heat || date) && (
        <div className="story-meta">
          {item.heat && <span className="heat hot-heat">{item.heat}</span>}
          {date && <time dateTime={item.published_at}>{date}</time>}
        </div>
      )}
      {item.community && <p className="hot-community">{item.community}</p>}
      <p className="sources">
        <span className="sources-label">来源</span>
        {item.discussion_url && (
          <a href={item.discussion_url} target="_blank" rel="noopener noreferrer">
            讨论
          </a>
        )}
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          原文
        </a>
      </p>
    </section>
  )
}

export function HotList({ platforms, windowHours }: { platforms: HotPlatform[]; windowHours: number }) {
  return (
    <>
      <p className="hot-note">
        <span className="hot-window">{windowHours} 小时</span>
        各平台按自己的热度分别排名
      </p>
      <section className="brief" aria-labelledby="hot-brief-h">
        <h2 id="hot-brief-h">速览</h2>
        {platforms.map((platform, index) => (
          <div className="hot-group" key={`${platform.platform}-${index}`}>
            <h3 id={`hot-platform-${index}`}>{platform.label}</h3>
            <ol>
              {platform.items.map((item) => (
                <li key={item.id}>
                  <a href={`#hot-item-${item.id}`} onClick={(event) => jumpTo(event, `hot-item-${item.id}`)}>
                    <span className="n" aria-hidden="true">
                      {item.rank}
                    </span>
                    <span>
                      <HotTitleText text={item.title} />
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
      <div className="stories">
        {platforms.flatMap((platform) => platform.items.map((item) => <HotCard key={item.id} item={item} />))}
      </div>
    </>
  )
}
