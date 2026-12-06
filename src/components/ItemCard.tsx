import type { NewsItem } from '../data/types'
import { formatPublished } from '../format'

export function ItemCard({ item, timeZone }: { item: NewsItem; timeZone: string }) {
  return (
    <li className="item">
      <div className="item-kicker">
        <span className="rank">{String(item.rank).padStart(2, '0')}</span>
        {item.tags.length > 0 && (
          <span className="tags">
            {item.tags.map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </span>
        )}
        <span className="heat">{item.heat.label}</span>
      </div>
      <h2 className="item-title">{item.title}</h2>
      <p className="item-time">{formatPublished(item.published_at, timeZone)}</p>
      <p className="summary">{item.summary}</p>
      {item.sources.length > 0 && (
        <p className="sources">
          <span className="sources-label">来源</span>
          {item.sources.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
              {source.name}
              <span aria-hidden="true"> ↗</span>
              <span className="sr-only">（新窗口打开）</span>
            </a>
          ))}
        </p>
      )}
    </li>
  )
}
