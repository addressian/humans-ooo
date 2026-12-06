import type { IssueIndex } from '../data/types'
import { monthDay } from '../format'

export function HistoryView({ index }: { index: IssueIndex }) {
  const entries = [...index.issues].sort((a, b) => b.issue_id.localeCompare(a.issue_id))

  return (
    <section className="history">
      <h1>往期</h1>
      <p className="meta">共 {entries.length} 期</p>
      {entries.length === 0 ? (
        <p className="empty">还没有往期。</p>
      ) : (
        <ol className="history-list">
          {entries.map((entry, position) => (
            <li key={entry.issue_id}>
              <a href={`#/issues/${entry.issue_id}`}>
                <span className="history-line">
                  <span className="history-date">{monthDay(entry.issue_id)}</span>
                  {position === 0 && <span className="pill">最新</span>}
                </span>
                <span className="history-title">{entry.title}</span>
                {entry.sections && entry.sections.length > 0 && (
                  <span className="history-sections">
                    {entry.sections.map((section) => `${section.title} ${section.item_count}`).join(' · ')}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
