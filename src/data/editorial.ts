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

/** 有分数的按分数降序，同分保持 sections 原顺序；没分数的接在后面，仍是原顺序。hidden 不显示。 */
export function orderedItems(issue: Issue, editorial: Editorial | undefined): NewsItem[] {
  const hidden = new Set(editorial?.hidden ?? [])
  const flat: OrderedItem[] = []
  let index = 0
  for (const section of issue.sections) {
    for (const item of section.items) {
      if (hidden.has(item.id)) continue
      flat.push({ item, index, score: scoreOf(editorial, item.id) })
      index += 1
    }
  }
  const scored = flat.filter((entry) => entry.score !== undefined)
  const unscored = flat.filter((entry) => entry.score === undefined)
  scored.sort((a, b) => {
    const delta = (b.score ?? 0) - (a.score ?? 0)
    if (delta !== 0) return delta
    return a.index - b.index
  })
  return [...scored, ...unscored].map((entry) => entry.item)
}

export function resolveDisplay(issue: Issue): DisplayIssue {
  const editorial = issue.editorial
  return {
    items: orderedItems(issue, editorial).map((item) => toDisplay(item, editorial)),
    observation: editorial?.observation?.trim() ?? '',
    flags: editorial?.flags ?? {},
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
