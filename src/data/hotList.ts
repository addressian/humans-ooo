import type { HotItem, HotList, HotPlatform } from './types.ts'

const GLUED_TOKEN = /[A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)+/g

export interface TitlePart {
  text: string
  keep: boolean
}

/** Keep tokens such as P-384 and 2.5 on one line. */
export function hotTitleParts(title: string): TitlePart[] {
  const parts: TitlePart[] = []
  let last = 0
  for (const match of title.matchAll(GLUED_TOKEN)) {
    const index = match.index ?? 0
    if (index > last) parts.push({ text: title.slice(last, index), keep: false })
    parts.push({ text: match[0], keep: true })
    last = index + match[0].length
  }
  if (last < title.length) parts.push({ text: title.slice(last), keep: false })
  if (parts.length === 0) parts.push({ text: title, keep: false })
  return parts
}

function visibleItems(items: HotItem[]): HotItem[] {
  return items.filter((item) => typeof item?.title === 'string' && item.title.length > 0 && typeof item.url === 'string' && item.url.length > 0)
}

/** Platforms that have something to show, in the order they were published. */
export function visibleHotPlatforms(hot: HotList | undefined): HotPlatform[] {
  if (!hot || !Array.isArray(hot.platforms)) return []
  const groups: HotPlatform[] = []
  for (const platform of hot.platforms) {
    if (!platform || typeof platform.label !== 'string' || platform.label.length === 0) continue
    if (!Array.isArray(platform.items)) continue
    const items = visibleItems(platform.items)
    if (items.length === 0) continue
    groups.push({ ...platform, items })
  }
  return groups
}
