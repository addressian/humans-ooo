import { monthDayFromIso } from '../format'
import { hotTitleParts } from '../data/hotList'
import type { HotItem, HotPlatform } from '../data/types'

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
    <li className="hot-card" id={`hot-item-${item.id}`}>
      <span className="n" aria-hidden="true">
        {item.rank}
      </span>
      <div>
        <h3>
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            <HotTitleText text={item.title} />
          </a>
        </h3>
        {item.brief && <p className="dek">{item.brief}</p>}
        {(item.heat || item.community || date || item.discussion_url) && (
          <p className="story-meta">
            {item.heat && <span className="hot-heat">{item.heat}</span>}
            {item.community && <span className="hot-community">{item.community}</span>}
            {date && <time dateTime={item.published_at}>{date}</time>}
            {item.discussion_url && (
              <a href={item.discussion_url} target="_blank" rel="noopener noreferrer">
                看讨论
              </a>
            )}
          </p>
        )}
      </div>
    </li>
  )
}

export function HotList({ platforms, windowHours }: { platforms: HotPlatform[]; windowHours: number }) {
  return (
    <>
      <p className="hot-note">
        <span className="hot-window">{windowHours} 小时</span>
        各平台按自己的热度分别排名
      </p>
      {platforms.map((platform, index) => (
        <section className="group" key={`${platform.platform}-${index}`} aria-labelledby={`hot-platform-${index}`}>
          <h2 id={`hot-platform-${index}`}>{platform.label}</h2>
          <ol className="hot-list">
            {platform.items.map((item) => (
              <HotCard key={item.id} item={item} />
            ))}
          </ol>
        </section>
      ))}
    </>
  )
}
