import { useState } from 'react'
import type { Issue } from '../data/types'
import { formatGenerated, splitIssueDate } from '../format'
import { ItemCard } from './ItemCard'
import { SectionTabs } from './SectionTabs'

export function IssueView({ issue, archive }: { issue: Issue; archive: boolean }) {
  const [sectionId, setSectionId] = useState(() => issue.sections[0]?.id ?? '')
  const section = issue.sections.find((item) => item.id === sectionId) ?? issue.sections[0]
  const { weekday, day } = splitIssueDate(issue.issue_id, issue.timezone)
  const series = issue.title ?? '每日科技动态'
  const windowLabel = section?.window?.label ?? issue.window.label ?? `${issue.window.start} – ${issue.window.end}`

  return (
    <article className="issue">
      {archive && (
        <p className="archive-banner">
          正在查看往期。<a href="#/">回到最新</a>
        </p>
      )}
      <header className="issue-hero">
        <div className="date-badge" aria-hidden="true">
          <span className="date-week">{weekday}</span>
          <span className="date-day">{day}</span>
        </div>
        <p className="kicker">{series}</p>
        <h1>
          {series} · {issue.issue_id}
        </h1>
        <p className="meta">
          {formatGenerated(issue.generated_at, issue.timezone)} 生成 · {issue.timezone}
        </p>
        {issue.lead && <p className="lead">{issue.lead}</p>}
        {issue.coverage && (
          <details className="fold">
            <summary>检索说明</summary>
            <p>{issue.coverage}</p>
          </details>
        )}
        {issue.limitations && (
          <details className="fold">
            <summary>覆盖限制</summary>
            <p>{issue.limitations}</p>
          </details>
        )}
      </header>
      {issue.sections.length === 0 || !section ? (
        <p className="empty">这期还没有栏目。</p>
      ) : (
        <>
          <SectionTabs sections={issue.sections} activeId={section.id} onChange={setSectionId} />
          <p className="window">时间范围：{windowLabel}</p>
          <div role="tabpanel" id={`panel-${section.id}`} aria-labelledby={`tab-${section.id}`}>
            {section.note && <p className="section-note">{section.note}</p>}
            {section.items.length === 0 ? (
              <p className="empty">这一栏还没有条目。</p>
            ) : (
              <ol className="item-list">
                {section.items.map((item) => (
                  <ItemCard key={item.id} item={item} timeZone={issue.timezone} />
                ))}
              </ol>
            )}
            {section.footer && (
              <details className="fold">
                <summary>补充</summary>
                <p>{section.footer}</p>
              </details>
            )}
          </div>
        </>
      )}
    </article>
  )
}
