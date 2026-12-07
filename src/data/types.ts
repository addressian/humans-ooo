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
  sections?: IndexSection[]
}

export interface IssueIndex {
  schema_version: number
  issues: IndexEntry[]
}
