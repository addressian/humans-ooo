import { useEffect, useId, useRef, useState } from 'react'

export function MoreMenu({ survival, observation }: { survival: string; observation: string }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const rows = [
    survival ? { key: 'survival', label: '续命指数', value: survival } : null,
    observation ? { key: 'note', label: '碳基生物观察笔记', value: observation } : null,
  ].filter((row): row is { key: string; label: string; value: string } => row !== null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointer = (event: PointerEvent) => {
      const root = rootRef.current
      if (!root || !(event.target instanceof Node) || root.contains(event.target)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={rootRef}>
      <button
        type="button"
        className="more-btn"
        aria-label="更多"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" fill="currentColor" />
          <circle cx="12" cy="12" r="1.8" fill="currentColor" />
          <circle cx="19" cy="12" r="1.8" fill="currentColor" />
        </svg>
      </button>
      <div className="more-pop" id={panelId} role="dialog" aria-label="更多" hidden={!open}>
        {rows.map((row) => (
          <div className="egg" key={row.key}>
            <p className="k">{row.label}</p>
            <p className="v">{row.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
