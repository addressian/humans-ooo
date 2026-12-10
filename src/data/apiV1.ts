import { issuesNewestFirst } from '../format.ts'
import { itemScore, resolveDisplay, type DisplayIssue } from './editorial.ts'
import { visibleHotPlatforms } from './hotList.ts'
import {
  groupReposBySource,
  knownLanguage,
  repoAvatarUrl,
  staleSourceNote,
  visibleRepoLists,
} from './repos.ts'
import { survivalLabel, survivalScore } from './survival.ts'
import type {
  HotItem,
  Issue,
  ItemFlags,
  NewsItem,
  RepoEntry,
  RepoItem,
  RepoSource,
  SourceLink,
} from './types.ts'

export const API_VERSION = 1

export interface ApiFlags {
  ai_capability: boolean
  new_model: boolean
  flagship_model: boolean
}

export interface ApiStory {
  id: string
  rank: number
  section: string
  title: string
  brief: string
  summary: string
  note: string | null
  tag: string | null
  score: number | null
  heat: NewsItem['heat']
  flags: ApiFlags
  sources: SourceLink[]
  url: string | null
  published_at: string
}

export interface ApiHotItem {
  id: string
  rank: number
  title: string
  brief: string | null
  url: string
  discussion_url: string | null
  heat: string | null
  community: string | null
  published_at: string | null
}

export interface ApiHot {
  window_hours: number
  generated_at: string
  platforms: {
    id: string
    label: string
    items: ApiHotItem[]
  }[]
}

export interface ApiRepoSource {
  id: string
  label: string
  url: string
  status: RepoSource['status']
  stale: boolean
  list_date: string | null
  note: string | null
  display_note: string | null
}

export interface ApiRepoItem {
  id: string
  full_name: string
  owner: string
  name: string
  url: string
  description: string
  description_origin: RepoItem['description_origin']
  language: string | null
  home_source: string
  entries: RepoEntry[]
  avatar_url: string
}

export interface ApiRepos {
  as_of: string
  generated_at: string
  carried_over: boolean
  lists: {
    period: string
    as_of: string
    sources: ApiRepoSource[]
    items: ApiRepoItem[]
  }[]
}

export interface ApiIssue {
  api_version: typeof API_VERSION
  issue_id: string
  generated_at: string
  timezone: string
  window: {
    start: string
    end: string
    label: string | null
  }
  lead: string | null
  observation: string | null
  survival: {
    points: number
    label: string
  }
  footer: {
    coverage_short: string | null
    limits_short: string | null
    coverage: string | null
    limitations: string | null
  }
  legacy_layout: boolean
  stories: ApiStory[]
  hot: ApiHot | null
  repos: ApiRepos | null
}

export interface ApiIndexEntry {
  issue_id: string
  generated_at: string
  path: string
  counts: {
    stories: number
    hot: number
    repos: number
  }
  survival: string
  observation: string | null
}

export interface ApiIndex {
  api_version: typeof API_VERSION
  generated_at: string
  latest: string
  issues: ApiIndexEntry[]
}

function textOrNull(value: string | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function flagsOf(flags: ItemFlags | undefined): ApiFlags {
  return {
    ai_capability: flags?.ai_capability === true,
    new_model: flags?.new_model === true,
    flagship_model: flags?.flagship_model === true,
  }
}

/** 旧版多栏（2026-12-06 的 hot / tech / antigravity）会折成一条推荐列表。 */
export function legacyLayout(issue: Issue): boolean {
  return issue.sections.length > 1
}

function sectionIdByItem(issue: Issue): Map<string, string> {
  const sections = new Map<string, string>()
  for (const section of issue.sections) {
    for (const item of section.items) sections.set(item.id, section.id)
  }
  return sections
}

function toStory(issue: Issue, display: DisplayIssue): ApiStory[] {
  const sections = sectionIdByItem(issue)
  return display.items.map((entry, index) => {
    const section = sections.get(entry.id)
    if (!section) throw new Error(`${issue.issue_id} 条目 ${entry.id} 没有栏目`)
    return {
      id: entry.id,
      rank: index + 1,
      section,
      title: entry.title,
      brief: entry.brief,
      summary: entry.summary,
      note: textOrNull(entry.note),
      tag: textOrNull(entry.tag),
      score: itemScore(issue.editorial, entry.id),
      heat: { label: entry.item.heat.label, score: entry.item.heat.score },
      flags: flagsOf(issue.editorial?.flags?.[entry.id]),
      sources: entry.item.sources.map((source) => ({ name: source.name, url: source.url })),
      url: entry.item.sources[0]?.url ?? null,
      published_at: entry.item.published_at,
    }
  })
}

function toHotItem(item: HotItem): ApiHotItem {
  return {
    id: item.id,
    rank: item.rank,
    title: item.title,
    brief: textOrNull(item.brief),
    url: item.url,
    discussion_url: textOrNull(item.discussion_url),
    heat: textOrNull(item.heat),
    community: textOrNull(item.community),
    published_at: textOrNull(item.published_at),
  }
}

function toHot(issue: Issue): ApiHot | null {
  const platforms = visibleHotPlatforms(issue.hot_list)
  if (platforms.length === 0 || !issue.hot_list) return null
  return {
    window_hours: issue.hot_list.window_hours,
    generated_at: issue.hot_list.generated_at,
    platforms: platforms.map((platform) => ({
      id: platform.platform,
      label: platform.label,
      items: platform.items.map(toHotItem),
    })),
  }
}

function toRepoSource(source: RepoSource, listAsOf: string, issueId: string, listed: boolean): ApiRepoSource {
  return {
    id: source.id,
    label: source.label,
    url: source.url,
    status: source.status,
    stale: source.stale,
    list_date: source.list_date,
    note: textOrNull(source.note),
    display_note: listed && source.stale ? staleSourceNote(source, listAsOf, issueId) : null,
  }
}

function toRepoItem(item: RepoItem): ApiRepoItem {
  return {
    id: item.full_name,
    full_name: item.full_name,
    owner: item.owner,
    name: item.name,
    url: item.url,
    description: item.description,
    description_origin: item.description_origin,
    language: knownLanguage(item.language),
    home_source: item.home_source,
    entries: item.entries.map((entry) => ({
      source: entry.source,
      rank: entry.rank,
      stars_total: entry.stars_total,
      stars_approx: entry.stars_approx,
      delta: entry.delta,
      delta_approx: entry.delta_approx,
    })),
    avatar_url: repoAvatarUrl(item.owner),
  }
}

function toRepos(issue: Issue): ApiRepos | null {
  const repos = issue.repos
  const lists = visibleRepoLists(repos)
  if (!repos || lists.length === 0) return null
  return {
    as_of: repos.as_of,
    generated_at: repos.generated_at,
    carried_over: repos.carried_over,
    lists: lists.map((list) => {
      const groups = groupReposBySource(list)
      const grouped = new Set(groups.map((group) => group.source.id))
      return {
        period: list.period,
        as_of: list.as_of,
        sources: [
          ...groups.map((group) => toRepoSource(group.source, list.as_of, issue.issue_id, true)),
          ...list.sources
            .filter((source) => source.status === 'failed' && !grouped.has(source.id))
            .map((source) => toRepoSource(source, list.as_of, issue.issue_id, false)),
        ],
        items: groups.flatMap((group) => group.items.map(toRepoItem)),
      }
    }),
  }
}

function assertUnique(issueId: string, ids: readonly string[]): void {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${issueId} 的 id 重复：${id}`)
    seen.add(id)
  }
}

/** 把一期原始 JSON 收成客户端可以直接渲染的 v1 文档。 */
export function toApiIssue(issue: Issue): ApiIssue {
  const display = resolveDisplay(issue)
  const stories = toStory(issue, display)
  const hot = toHot(issue)
  const repos = toRepos(issue)
  assertUnique(issue.issue_id, [
    ...stories.map((story) => story.id),
    ...(hot?.platforms.flatMap((platform) => platform.items.map((item) => item.id)) ?? []),
  ])
  for (const list of repos?.lists ?? []) {
    assertUnique(issue.issue_id, list.items.map((item) => item.id))
  }
  const points = survivalScore(display.flags)
  return {
    api_version: API_VERSION,
    issue_id: issue.issue_id,
    generated_at: issue.generated_at,
    timezone: issue.timezone,
    window: {
      start: issue.window.start,
      end: issue.window.end,
      label: textOrNull(issue.window.label),
    },
    lead: textOrNull(issue.lead),
    observation: textOrNull(display.observation),
    survival: {
      points,
      label: survivalLabel(display.flags),
    },
    footer: {
      coverage_short: textOrNull(display.coverage),
      limits_short: textOrNull(display.limits),
      coverage: textOrNull(issue.coverage),
      limitations: textOrNull(issue.limitations),
    },
    legacy_layout: legacyLayout(issue),
    stories,
    hot,
    repos,
  }
}

function countHot(issue: ApiIssue): number {
  if (!issue.hot) return 0
  return issue.hot.platforms.reduce((sum, platform) => sum + platform.items.length, 0)
}

function countRepos(issue: ApiIssue): number {
  if (!issue.repos) return 0
  return issue.repos.lists.reduce((sum, list) => sum + list.items.length, 0)
}

/** 归档目录，最新一期在前。`generated_at` 用最新一期的生成时间，重复构建不会变。 */
export function toApiIndex(issues: readonly ApiIssue[]): ApiIndex {
  const ordered = issuesNewestFirst(issues)
  const latest = ordered[0]
  if (!latest) throw new Error('没有期次，不能生成 api/v1/index.json')
  return {
    api_version: API_VERSION,
    generated_at: latest.generated_at,
    latest: latest.issue_id,
    issues: ordered.map((issue) => ({
      issue_id: issue.issue_id,
      generated_at: issue.generated_at,
      path: `issues/${issue.issue_id}.json`,
      counts: {
        stories: issue.stories.length,
        hot: countHot(issue),
        repos: countRepos(issue),
      },
      survival: issue.survival.label,
      observation: issue.observation,
    })),
  }
}
