import { resolveDisplay, type DisplayItem } from './editorial.ts'
import type { Issue } from './types.ts'

export const MAX_PICKS = 3

export interface StoryGroup {
  title: string
  items: DisplayItem[]
}

export interface IssueLayout {
  picks: DisplayItem[]
  groups: StoryGroup[]
}

const OTHER = '其他'

const GROUP_TAGS: Readonly<Record<string, readonly string[]>> = {
  安全与隐私: ['安全', '隐私', '密码学'],
  芯片与模型: ['芯片', '硬件', '模型', '架构', 'AI'],
  公司与产品: ['厂商', '产品', '官方', '产业', '融资', '资本', '商业', '市场', '平台', '人事', '行业', '金融', '经济', '应用'],
  政策与监管: ['政策', '监管', '合规', '立法', '诉讼', '法律', '出口管制', '国会', '政商', '条款', '标准'],
  开发者在折腾: ['实践', '工具', '开发者', '开源', '体验', '系统', '网络', '无障碍'],
  观点与研究: ['观点', '讨论', '研究', '舆论', '社会', '调查', '评测', '数学', '教育', '职场', '环境', '健康', '讽刺', '数据'],
}

const GROUP_BY_TAG = new Map(
  Object.entries(GROUP_TAGS).flatMap(([group, tags]) => tags.map((tag) => [tag, group] as const)),
)

/** 「先看这几条」：优先用编辑挑的 editorial.top，没有就取排在最前面的几条。 */
function pickTop(issue: Issue, items: readonly DisplayItem[]): DisplayItem[] {
  const byId = new Map(items.map((item) => [item.id, item]))
  const chosen = [...new Set(issue.editorial?.top ?? [])]
    .map((id) => byId.get(id))
    .filter((item): item is DisplayItem => item !== undefined)
  return (chosen.length > 0 ? chosen : items).slice(0, MAX_PICKS)
}

/** 其余条目按标签归组。组的先后看组内最靠前的条目，没有归属的放最后。 */
function groupStories(items: readonly DisplayItem[]): StoryGroup[] {
  const groups = new Map<string, DisplayItem[]>()
  const rest: DisplayItem[] = []
  for (const item of items) {
    const title = GROUP_BY_TAG.get(item.tag)
    if (!title) {
      rest.push(item)
      continue
    }
    const group = groups.get(title)
    if (group) group.push(item)
    else groups.set(title, [item])
  }
  const named = [...groups].map(([title, grouped]) => ({ title, items: grouped }))
  if (rest.length > 0) named.push({ title: OTHER, items: rest })
  return named
}

export function issueLayout(issue: Issue, items: readonly DisplayItem[]): IssueLayout {
  const picks = pickTop(issue, items)
  const picked = new Set(picks.map((item) => item.id))
  return { picks, groups: groupStories(items.filter((item) => !picked.has(item.id))) }
}

/** 往期列表里代表这一期的标题：当期头条。 */
export function issueHeadline(issue: Issue): string | null {
  return issueLayout(issue, resolveDisplay(issue).items).picks[0]?.title ?? null
}
