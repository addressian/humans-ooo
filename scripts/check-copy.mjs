const MAX_TITLE = 36
const COLON_SHARE = 0.25
const SAYS = /(?<![名简自堪号])称(?![呼号为职])/u
const VAGUE_LEAD = /^(?:作者|文章|研究|团队|报道|发布方|官方|公司|视频|该|它|这一)/u

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function shownItems(issue) {
  const editorial = isObject(issue.editorial) ? issue.editorial : {}
  const scores = isObject(editorial.scores) ? editorial.scores : {}
  const hidden = new Set(Array.isArray(editorial.hidden) ? editorial.hidden : [])
  const scoredOnly = Object.keys(scores).length > 0
  return (Array.isArray(issue.sections) ? issue.sections : [])
    .flatMap((section) => (Array.isArray(section?.items) ? section.items : []))
    .filter((item) => isObject(item) && !hidden.has(item.id) && (!scoredOnly || Object.hasOwn(scores, item.id)))
    .map((item) => ({
      id: item.id,
      title: String(editorial.titles?.[item.id] ?? item.title ?? ''),
      brief: String(editorial.briefs?.[item.id] ?? ''),
      sources: (Array.isArray(item.sources) ? item.sources : []).map((source) => String(source?.name ?? '')),
    }))
}

/**
 * 标题和简介的写法提醒，规则见 docs/editorial-prompt.md。只警告，不让校验失败。
 * @param {unknown} issue
 * @returns {string[]}
 */
export function copyWarnings(issue) {
  if (!isObject(issue)) return []
  const warnings = []
  const items = shownItems(issue)
  let colons = 0

  for (const { id, title, brief, sources } of items) {
    const warn = (message) => warnings.push(`${id} ${message}`)
    const prefix = /^([^：]{1,24})：/u.exec(title)?.[1]?.trim()
    if (title.includes('：')) colons += 1
    if (prefix && sources.some((name) => name.startsWith(prefix))) warn(`标题用来源「${prefix}」开头，来源页面会另外显示`)
    if (/^【/u.test(title) || /（\d{2}-\d{2}[^）]*）$/u.test(title)) warn('标题带着【分类】或日期')
    if (title.length > MAX_TITLE) warn(`标题 ${title.length} 字，超过 ${MAX_TITLE} 字`)
    if (SAYS.test(title)) warn('标题里有转述的「称」')
    if (!brief) warn('没有简介')
    else if (brief === title) warn('简介和标题一样')
    else if (VAGUE_LEAD.test(brief)) warn(`简介开头「${brief.slice(0, 6)}…」看不出在说谁`)
    else if (SAYS.test(brief)) warn('简介里有转述的「称」')
  }

  if (items.length >= 4 && colons / items.length > COLON_SHARE) {
    warnings.push(`${colons}/${items.length} 条标题带冒号，超过四分之一`)
  }
  return warnings
}
