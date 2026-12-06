import { MoreMenu } from './MoreMenu'

export function Header({
  mode,
  survival,
  observation,
}: {
  mode: 'issue' | 'history'
  survival: string
  observation: string
}) {
  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <span className="brand-mark" aria-hidden="true" />
        人类续命指南
      </a>
      <nav className="nav" aria-label="站点">
        {mode === 'history' ? <a href="#/">今日</a> : <a href="#/history">往期</a>}
        {mode === 'issue' && <MoreMenu survival={survival} observation={observation} />}
      </nav>
    </header>
  )
}
