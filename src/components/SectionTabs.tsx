import type { KeyboardEvent } from 'react'
import type { Section } from '../data/types'

export function SectionTabs({
  sections,
  activeId,
  onChange,
}: {
  sections: Section[]
  activeId: string
  onChange: (id: string) => void
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = sections.findIndex((section) => section.id === activeId)
    if (index < 0) return
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % sections.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + sections.length) % sections.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = sections.length - 1
    else return
    event.preventDefault()
    const section = sections[next]
    if (!section) return
    onChange(section.id)
    document.getElementById(`tab-${section.id}`)?.focus()
  }

  return (
    <div className="tabs" role="tablist" aria-label="栏目" onKeyDown={onKeyDown}>
      {sections.map((section) => {
        const selected = section.id === activeId
        return (
          <button
            key={section.id}
            id={`tab-${section.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`panel-${section.id}`}
            tabIndex={selected ? 0 : -1}
            className={selected ? 'tab is-selected' : 'tab'}
            onClick={() => onChange(section.id)}
          >
            {section.title}
            <span className="tab-count">{section.items.length}</span>
          </button>
        )
      })}
    </div>
  )
}
