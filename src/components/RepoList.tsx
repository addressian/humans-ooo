import { useState } from 'react'
import {
  failedSourceLabels,
  formatDelta,
  formatStars,
  groupReposBySource,
  homeEntry,
  otherEntries,
  periodShort,
  periodTitle,
  rankChip,
  repoDomId,
  repoListDate,
  sourceWindowLabel,
  staleSourceNote,
  visibleRepoLists,
} from '../data/repos'
import type { RepoItem, RepoList as RepoListData, RepoPeriod, Repos } from '../data/types'

function RepoAvatar({ owner }: { owner: string }) {
  const [failed, setFailed] = useState(false)
  if (failed || owner.length === 0) return <span className="av" aria-hidden="true" />
  return (
    <img
      className="av"
      src={`https://github.com/${encodeURIComponent(owner)}.png`}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

function RepoCard({ list, item }: { list: RepoListData; item: RepoItem }) {
  const entry = homeEntry(item)
  if (!entry) return null
  const delta = formatDelta(entry.delta, entry.delta_approx, list.period)
  const chips = otherEntries(list, item)
  return (
    <section className="repo" id={repoDomId(item.full_name)}>
      <RepoAvatar owner={item.owner} />
      <div className="rb">
        <h2 className="rn">
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            <span className="rk" aria-hidden="true">
              {entry.rank}
            </span>
            <span>
              <span className="own">{item.owner}/</span>
              {item.name}
            </span>
          </a>
        </h2>
        <p className="rd">
          {item.description_origin === 'readme' && <span className="from">README 简述：</span>}
          {item.description}
        </p>
        <div className="rm">
          {item.language && <span className="lang">{item.language}</span>}
          <span className="stars">{formatStars(entry.stars_total, entry.stars_approx)}</span>
          {delta && <span className="heat">{delta}</span>}
        </div>
        {chips.length > 0 && (
          <p className="rx">
            <span className="sr-only">也上榜：</span>
            {chips.map(({ source, entry: chip }) => (
              <span key={source.id} className={source.stale ? 'tag stale' : 'tag'}>
                {rankChip(source, chip.rank)}
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  )
}

function PeriodSwitch({
  periods,
  active,
  onSelect,
}: {
  periods: readonly RepoPeriod[]
  active: RepoPeriod
  onSelect: (period: RepoPeriod) => void
}) {
  return (
    <nav className="periods" aria-label="榜单周期">
      {periods.map((period) => (
        <button key={period} type="button" aria-pressed={period === active} onClick={() => onSelect(period)}>
          {periodShort(period)}
        </button>
      ))}
    </nav>
  )
}

export function RepoList({
  repos,
  issueId,
  initialPeriod,
}: {
  repos: Repos
  issueId: string
  initialPeriod?: RepoPeriod
}) {
  const lists = visibleRepoLists(repos)
  const [period, setPeriod] = useState<RepoPeriod | null>(initialPeriod ?? null)
  const active = lists.find((list) => list.period === period) ?? lists[0]
  if (!active) return null

  const groups = groupReposBySource(active)
  const failed = failedSourceLabels(active)
  const carried = active.as_of !== issueId
  return (
    <>
      {lists.length > 1 && (
        <PeriodSwitch periods={lists.map((list) => list.period)} active={active.period} onSelect={setPeriod} />
      )}
      <p className="repo-note">
        <span className="hot-window">{periodTitle(active.period)}</span>
        {repoListDate(active.as_of)}
        {carried ? ' · 这一期沿用这一天的榜单' : ''}
        {' · 各来源前 10 名，同一仓库只出现一次，其他来源的排名标在下面'}
      </p>
      {groups.map((group) => (
        <div className="repo-group" key={group.source.id}>
          <h3>
            <a href={group.source.url} target="_blank" rel="noopener noreferrer">
              {group.source.label}
            </a>
            <span className="cnt">
              · {sourceWindowLabel(group.source.id, active.period)} · {group.items.length}
            </span>
            {group.source.stale && <span className="tag stale">已过期</span>}
          </h3>
          {group.source.stale && <p className="stale-note">{staleSourceNote(group.source, active.as_of, issueId)}</p>}
          {group.items.map((item) => (
            <RepoCard key={item.full_name} list={active} item={item} />
          ))}
        </div>
      ))}
      {failed.length > 0 && <p className="repo-note">{failed.join('、')}这次没取到。</p>}
    </>
  )
}
