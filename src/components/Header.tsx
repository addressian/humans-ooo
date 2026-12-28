import { headerDate } from '../format'

function openArchive() {
  window.location.hash = '#/history'
}

export function Header({
  mode,
  issueId,
  titleHref,
}: {
  mode: 'issue' | 'history'
  issueId: string | null
  titleHref: string
}) {
  const date = issueId ? headerDate(issueId) : null

  return (
    <header className="topbar">
      <div className="mast-id">
        <button
          type="button"
          className="mast-date"
          aria-label={date ? `${date.label}，往期` : '往期'}
          onClick={openArchive}
        >
          <span className="mast-day" aria-hidden="true">
            {date?.day ?? '\u00a0'}
          </span>
          <span className="mast-month" aria-hidden="true">
            {date?.month ?? '\u00a0'}
          </span>
        </button>
        <span className="mast-rule" aria-hidden="true" />
        <a className="mast-title" href={titleHref}>
          人类续命指南
        </a>
      </div>
      <nav className="nav" aria-label="站点">
        {mode === 'issue' ? <a href="#/history">往期</a> : <a href="#/">看最新</a>}
      </nav>
    </header>
  )
}
