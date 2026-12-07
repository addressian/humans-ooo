import type { HotItem, HotList, HotPlatform } from './types.ts'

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
