export interface IssueWindow {
  start: string
  end: string
  label?: string
}

export interface Heat {
  label: string
  score: number
}

export interface SourceLink {
  name: string
  url: string
}

export interface NewsItem {
  id: string
  rank: number
  title: string
  summary: string
  tags: string[]
  heat: Heat
  sources: SourceLink[]
  published_at: string
}

export interface ItemFlags {
  ai_capability?: boolean
  new_model?: boolean
  flagship_model?: boolean
}

export interface Editorial {
  titles?: Record<string, string>
  summaries?: Record<string, string>
  notes?: Record<string, string>
  tags?: Record<string, string>
  briefs?: Record<string, string>
  scores?: Record<string, number>
  hidden?: string[]
  top?: string[]
  flags?: Record<string, ItemFlags>
  observation?: string
  coverage_short?: string
  limits_short?: string
}

export interface Section {
  id: string
  title: string
  items: NewsItem[]
  note?: string
  footer?: string
  window?: IssueWindow
}

export type HotPlatformId = 'hackernews' | 'reddit' | 'digg' | 'x'

export interface HotItem {
  id: string
  rank: number
  title: string
  url: string
  brief?: string
  discussion_url?: string
  heat?: string
  community?: string
  published_at?: string
}

export interface HotPlatform {
  platform: HotPlatformId
  label: string
  items: HotItem[]
}

export interface HotList {
  window_hours: number
  generated_at: string
  platforms: HotPlatform[]
}

export type RepoPeriod = 'daily' | 'weekly' | 'monthly'

export type RepoDescriptionOrigin = 'about' | 'readme'

export type RepoSourceStatus = 'ok' | 'failed'

export interface RepoEntry {
  source: string
  rank: number
  stars_total: number
  stars_approx: boolean
  delta: number | null
  delta_approx: boolean
}

export interface RepoItem {
  full_name: string
  owner: string
  name: string
  url: string
  description: string
  description_origin: RepoDescriptionOrigin
  language: string | null
  home_source: string
  entries: RepoEntry[]
}

export interface RepoSource {
  id: string
  label: string
  url: string
  status: RepoSourceStatus
  stale: boolean
  list_date: string | null
  note?: string
}

export interface RepoList {
  period: RepoPeriod
  as_of: string
  sources: RepoSource[]
  items: RepoItem[]
}

export interface Repos {
  as_of: string
  generated_at: string
  carried_over: boolean
  lists: RepoList[]
}

export interface Issue {
  schema_version: number
  issue_id: string
  generated_at: string
  timezone: string
  window: IssueWindow
  sections: Section[]
  title?: string
  lead?: string
  coverage?: string
  limitations?: string
  editorial?: Editorial
  hot_list?: HotList
  repos?: Repos
}

export interface IndexSection {
  id: string
  title: string
  item_count: number
}

export interface IndexEntry {
  issue_id: string
  generated_at: string
  title: string
  path: string
  timezone?: string
  headline?: string
  sections?: IndexSection[]
}

export interface IssueIndex {
  schema_version: number
  issues: IndexEntry[]
}
