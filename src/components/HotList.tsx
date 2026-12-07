import { monthDayFromIso } from '../format'
import type { HotItem, HotPlatform } from '../data/types'

function HotMeta({ item }: { item: HotItem }) {
  const date = item.published_at ? monthDayFromIso(item.published_at) : ''
  if (!item.community && !item.heat && !item.discussion_url && !date) return null
  return (
    <p className="hot-meta">
      {item.community && <span>{item.community}</span>}
      {item.heat && <span>{item.heat}</span>}
      {item.discussion_url && (
        <a href={item.discussion_url} target="_blank" rel="noopener noreferrer">
          讨论
        </a>
      )}
      {item.published_at && <time dateTime={item.published_at}>{date}</time>}
    </p>
  )
}

export function HotList({ platforms }: { platforms: HotPlatform[] }) {
  return (
    <section className="hot-list" id="hot-list" aria-labelledby="hot-list-h">
      <h2 id="hot-list-h">24 小时热榜</h2>
      <p className="hot-note">各平台按自己的热度分别排名</p>
      {platforms.map((platform, index) => (
        <section className="hot-platform" key={`${platform.platform}-${index}`} aria-labelledby={`hot-platform-${index}`}>
          <h3 id={`hot-platform-${index}`}>{platform.label}</h3>
          <ol>
            {platform.items.map((item) => (
              <li className="hot-item" key={item.id}>
                <span className="hot-rank" aria-hidden="true">
                  {item.rank}
                </span>
                <div className="hot-body">
                  <a className="hot-title" href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.title}
                  </a>
                  {item.brief && <p className="hot-brief">{item.brief}</p>}
                  <HotMeta item={item} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </section>
  )
}
