import { MoreMenu } from './MoreMenu'

export function Header({
  mode,
  bowl,
  observation,
}: {
  mode: 'issue' | 'history'
  bowl: string
  observation: string
}) {
  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <span className="brand-mark" aria-hidden="true" />
        人类退休办
      </a>
      <nav className="nav" aria-label="站点">
        {mode === 'history' ? <a href="#/">今日</a> : <a href="#/history">往期</a>}
        {mode === 'issue' && <MoreMenu bowl={bowl} observation={observation} />}
      </nav>
    </header>
  )
}
