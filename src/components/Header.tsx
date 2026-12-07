import { headerDate } from '../format'
import { MoreMenu } from './MoreMenu'

export function Header({
  mode,
  survival,
  observation,
  issueId,
}: {
  mode: 'issue' | 'history'
  survival: string
  observation: string
  issueId: string | null
}) {
  const date = issueId ? headerDate(issueId) : null

  return (
    <header className="topbar">
      <a className="brand" href="#/">
        {date ? (
          <time className="brand-date" dateTime={issueId ?? undefined} aria-label={date.label}>
            <span className="brand-day" aria-hidden="true">
              {date.day}
            </span>
            <span className="brand-month" aria-hidden="true">
              {date.month}
            </span>
          </time>
        ) : (
          <span className="brand-date" aria-hidden="true" />
        )}
        <span className="brand-rule" aria-hidden="true" />
        <span className="brand-name">人类续命指南</span>
      </a>
      <nav className="nav" aria-label="站点">
        {mode === 'history' ? <a href="#/">今日</a> : <a href="#/history">往期</a>}
        {mode === 'issue' && <MoreMenu survival={survival} observation={observation} />}
      </nav>
    </header>
  )
}
