import type { Editorial, Issue, ItemFlags, NewsItem } from './types.ts'

export interface DisplayItem {
  id: string
  title: string
  brief: string
  summary: string
  note: string
  tag: string
  item: NewsItem
}

export interface DisplayIssue {
  items: DisplayItem[]
  observation: string
  flags: Record<string, ItemFlags>
  coverage: string
  limits: string
}

interface OrderedItem {
  item: NewsItem
  index: number
  score: number | undefined
}

function presentTag(item: NewsItem, editorial: Editorial | undefined): string {
  const override = editorial?.tags?.[item.id]
  if (override) return override
  if (item.tags.includes('未核实')) return '未核实'
  return ''
}

function toDisplay(item: NewsItem, editorial: Editorial | undefined): DisplayItem {
  const title = editorial?.titles?.[item.id] ?? item.title
  return {
    id: item.id,
    title,
    brief: editorial?.briefs?.[item.id] ?? title,
    summary: editorial?.summaries?.[item.id] ?? item.summary,
    note: editorial?.notes?.[item.id] ?? '',
    tag: presentTag(item, editorial),
    item,
  }
}

function scoreOf(editorial: Editorial | undefined, id: string): number | undefined {
  const value = editorial?.scores?.[id]
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return undefined
  return value
}

/** 页面和 API 共用的分数。没有有效分数时是 null，0 分仍保留。 */
export function itemScore(editorial: Editorial | undefined, id: string): number | null {
  return scoreOf(editorial, id) ?? null
}

function scoresPresent(editorial: Editorial | undefined): boolean {
  return editorial?.scores !== undefined && Object.keys(editorial.scores).length > 0
}

/**
 * schema 2 且 scores 至少有一条：只保留有分数、且不在 hidden 里的条目，按分数降序，同分保持 sections 原顺序。
 * scores 缺省或为空，以及 schema 1：保留全部非 hidden 条目，按 sections 原顺序。
 */
export function orderedItems(issue: Issue, editorial: Editorial | undefined): NewsItem[] {
  const hidden = new Set(editorial?.hidden ?? [])
  const scoredOnly = issue.schema_version === 2 && scoresPresent(editorial)
  const flat: OrderedItem[] = []
  let index = 0
  for (const section of issue.sections) {
    for (const item of section.items) {
      const position = index
      index += 1
      if (hidden.has(item.id)) continue
      const score = scoreOf(editorial, item.id)
      if (scoredOnly && score === undefined) continue
      flat.push({ item, index: position, score })
    }
  }
  if (!scoredOnly) return flat.map((entry) => entry.item)
  flat.sort((a, b) => {
    const delta = (b.score ?? 0) - (a.score ?? 0)
    if (delta !== 0) return delta
    return a.index - b.index
  })
  return flat.map((entry) => entry.item)
}

function flagsForItems(
  flags: Readonly<Record<string, ItemFlags>> | undefined,
  items: readonly NewsItem[],
): Record<string, ItemFlags> {
  const visible = new Set(items.map((item) => item.id))
  const kept: Record<string, ItemFlags> = {}
  for (const [id, flag] of Object.entries(flags ?? {})) {
    if (visible.has(id)) kept[id] = flag
  }
  return kept
}

export function resolveDisplay(issue: Issue): DisplayIssue {
  const editorial = issue.editorial
  const items = orderedItems(issue, editorial)
  return {
    items: items.map((item) => toDisplay(item, editorial)),
    observation: editorial?.observation?.trim() ?? '',
    flags: flagsForItems(editorial?.flags, items),
    coverage: editorial?.coverage_short ?? '',
    limits: editorial?.limits_short ?? '',
  }
}

/** 按句号（以及！？）拆成可读段落。 */
export function summaryParagraphs(summary: string): string[] {
  const parts = summary
    .split(/(?<=[。！？])/)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : [summary]
}
