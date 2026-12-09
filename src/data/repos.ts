import { monthDay, weekdayShort } from '../format.ts'
import type { RepoEntry, RepoItem, RepoList, RepoPeriod, RepoSource, Repos } from './types.ts'

const PERIODS: readonly RepoPeriod[] = ['daily', 'weekly', 'monthly']

const PERIOD_TITLE: Record<RepoPeriod, string> = {
  daily: '今日榜',
  weekly: '本周榜',
  monthly: '本月榜',
}

const PERIOD_SHORT: Record<RepoPeriod, string> = {
  daily: '今日',
  weekly: '本周',
  monthly: '本月',
}

/** Window words the approved mock prints on each source. Unknown sources use 今日 / 本周 / 本月. */
const SOURCE_WINDOW: Record<string, Partial<Record<RepoPeriod, string>>> = {
  'github-trending': { daily: '今日', weekly: '本周', monthly: '本月' },
  'oss-today': { daily: '24 小时', weekly: '7 天', monthly: '本月' },
  gittrend: { daily: '当日榜', weekly: '本周', monthly: '本月' },
}

export interface RepoGroup {
  source: RepoSource
  items: RepoItem[]
}

export function isRepoPeriod(value: string): value is RepoPeriod {
  return value === 'daily' || value === 'weekly' || value === 'monthly'
}

export function periodTitle(period: RepoPeriod): string {
  return PERIOD_TITLE[period]
}

export function periodShort(period: RepoPeriod): string {
  return PERIOD_SHORT[period]
}

export function sourceWindowLabel(sourceId: string, period: RepoPeriod): string {
  return SOURCE_WINDOW[sourceId]?.[period] ?? PERIOD_SHORT[period]
}

/** 12月9日（周三）. */
export function repoListDate(date: string): string {
  return `${monthDay(date)}（${weekdayShort(date)}）`
}

function formatExact(value: number): string {
  return Math.trunc(value).toLocaleString('en-US')
}

/** Rounded figures such as 9.8k. Exact counts stay with formatExact. */
export function formatCompact(value: number): string {
  const abs = Math.abs(Math.trunc(value))
  if (abs >= 1_000_000) return `${trimTenths(abs / 1_000_000)}m`
  if (abs >= 1000) return `${trimTenths(abs / 1000)}k`
  return String(abs)
}

function trimTenths(value: number): string {
  const tenths = Math.round(value * 10)
  const whole = Math.trunc(tenths / 10)
  const frac = Math.abs(tenths % 10)
  return frac === 0 ? String(whole) : `${whole}.${frac}`
}

export function formatStars(total: number, approx: boolean): string {
  return approx ? `★ ≈${formatCompact(total)}` : `★ ${formatExact(total)}`
}

export function formatDelta(delta: number | null, approx: boolean, period: RepoPeriod): string | null {
  if (delta === null) return null
  const number = approx ? `≈+${formatCompact(delta)}` : `+${formatExact(delta)}`
  return `${number} ${PERIOD_SHORT[period]}`
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function visibleItems(list: RepoList): RepoItem[] {
  if (!Array.isArray(list.items)) return []
  const sources = (Array.isArray(list.sources) ? list.sources : []).filter((source) => source && text(source.id))
  const byId = new Map(sources.map((source) => [source.id, source]))
  const fresh = new Set(sources.filter((source) => source.status !== 'failed' && source.stale !== true).map((source) => source.id))
  const items: RepoItem[] = []
  for (const item of list.items) {
    if (!item || !text(item.full_name) || !text(item.owner) || !text(item.name) || !text(item.url) || !text(item.description)) {
      continue
    }
    if (!text(item.home_source) || !Array.isArray(item.entries) || item.entries.length === 0) continue
    const homeSource = byId.get(item.home_source)
    if (!homeSource || homeSource.status === 'failed') continue
    const home = item.entries.find((entry) => entry && entry.source === item.home_source)
    if (!home || typeof home.rank !== 'number') continue
    if (fresh.size > 0 && !fresh.has(item.home_source)) {
      const listedOnFresh = item.entries.some((entry) => entry && fresh.has(entry.source))
      if (listedOnFresh) continue
    }
    items.push(item)
  }
  return items
}

/** Lists worth showing, daily then weekly then monthly. Empty and broken lists are dropped. */
export function visibleRepoLists(repos: Repos | undefined): RepoList[] {
  if (!repos || !Array.isArray(repos.lists)) return []
  const seen = new Set<RepoPeriod>()
  const lists: RepoList[] = []
  for (const list of repos.lists) {
    if (!list || !isRepoPeriod(list.period) || seen.has(list.period)) continue
    const items = visibleItems(list)
    if (items.length === 0) continue
    seen.add(list.period)
    lists.push({
      ...list,
      items,
      sources: Array.isArray(list.sources) ? list.sources : [],
    })
  }
  return lists.sort((a, b) => PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period))
}

/** Groups in source order, with stale sources after fresh ones. Failed sources are omitted. */
export function groupReposBySource(list: RepoList): RepoGroup[] {
  const sources = list.sources.filter((source) => source && source.status !== 'failed' && text(source.label) && text(source.id))
  const ordered = [...sources.filter((source) => !source.stale), ...sources.filter((source) => source.stale)]
  const buckets = new Map<string, RepoItem[]>()
  for (const item of list.items) {
    const bucket = buckets.get(item.home_source)
    if (bucket) bucket.push(item)
    else buckets.set(item.home_source, [item])
  }
  const groups: RepoGroup[] = []
  for (const source of ordered) {
    const items = buckets.get(source.id)
    if (!items || items.length === 0) continue
    groups.push({ source, items })
  }
  return groups
}

export function failedSourceLabels(list: RepoList): string[] {
  return list.sources.filter((source) => source?.status === 'failed' && text(source.label)).map((source) => source.label)
}

export function homeEntry(item: RepoItem): RepoEntry | undefined {
  return item.entries.find((entry) => entry.source === item.home_source) ?? item.entries[0]
}

export function otherEntries(list: RepoList, item: RepoItem): { source: RepoSource; entry: RepoEntry }[] {
  const bySource = new Map(item.entries.map((entry) => [entry.source, entry]))
  const chips: { source: RepoSource; entry: RepoEntry }[] = []
  for (const source of list.sources) {
    if (!source || source.id === item.home_source || source.status === 'failed') continue
    const entry = bySource.get(source.id)
    if (!entry) continue
    chips.push({ source, entry })
  }
  return chips
}

export function rankChip(source: RepoSource, rank: number): string {
  const base = `${source.label} #${rank}`
  if (!source.stale || !source.list_date) return base
  return `${base}（${monthDay(source.list_date)}榜）`
}

export function staleSourceNote(source: RepoSource, listAsOf: string, issueId: string): string {
  const compared = listAsOf === issueId ? '今天' : monthDay(listAsOf)
  const dated = source.list_date
    ? `这个来源的榜单日期是 ${monthDay(source.list_date)}，不是${compared}的榜，仅供参考。`
    : '这个来源的榜单没有写日期，仅供参考。'
  return `${dated}下面只列出没有出现在其他来源里的仓库。`
}

export function repoDomId(fullName: string): string {
  const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `repo-${slug || 'item'}`
}
