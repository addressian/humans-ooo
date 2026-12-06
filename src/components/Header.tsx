export function Header({
  refreshing,
  onRefresh,
  mode,
}: {
  refreshing: boolean
  onRefresh: () => void
  mode: 'issue' | 'history'
}) {
  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <span className="brand-mark" aria-hidden="true" />
        人类退休办
      </a>
      <div className="topbar-actions">
        <button type="button" className="button" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? '刷新中' : '刷新'}
        </button>
        {mode === 'history' ? (
          <a className="button" href="#/">
            今日
          </a>
        ) : (
          <a className="button" href="#/history">
            往期
          </a>
        )}
      </div>
    </header>
  )
}
