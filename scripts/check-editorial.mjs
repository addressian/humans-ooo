function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A brief is one sentence: optional single 。！？ and only at the end. */
function isOneSentence(value) {
  if (typeof value !== 'string' || value !== value.trim() || value.length === 0 || value.includes('\n')) return false
  const body = value.replace(/[。！？]$/u, '')
  return !/[。！？]/u.test(body)
}

/**
 * Cross-field rules for the optional editorial block.
 * Shape (trimmed strings, flag keys, score minimum) is enforced by the JSON Schema.
 * @param {unknown} issue
 * @returns {string[]}
 */
export function editorialErrors(issue) {
  const errors = []
  if (!isObject(issue)) return ['期次不是对象']

  const version = issue.schema_version
  const editorial = issue.editorial
  if (version === 1 && editorial !== undefined) {
    errors.push('schema_version 1 不能带 editorial')
  }
  if (version !== 1 && version !== 2 && editorial !== undefined) {
    errors.push('editorial 只允许出现在 schema_version 2')
  }
  if (!isObject(editorial)) return errors

  const known = new Set()
  for (const section of Array.isArray(issue.sections) ? issue.sections : []) {
    if (!isObject(section) || !Array.isArray(section.items)) continue
    for (const item of section.items) {
      if (isObject(item) && typeof item.id === 'string') known.add(item.id)
    }
  }

  const fail = (message) => {
    errors.push(message)
  }
  const ref = (id, where) => {
    if (typeof id !== 'string' || !known.has(id)) fail(`${where} 引用了不存在的条目 ${String(id)}`)
  }

  for (const key of ['titles', 'summaries', 'notes', 'tags', 'briefs', 'flags']) {
    const map = editorial[key]
    if (map === undefined) continue
    if (!isObject(map)) {
      fail(`${key} 应该是对象`)
      continue
    }
    for (const id of Object.keys(map)) ref(id, key)
  }

  const briefs = editorial.briefs
  if (isObject(briefs)) {
    for (const [id, text] of Object.entries(briefs)) {
      if (!isOneSentence(text)) fail(`briefs ${id} 应该是一句话`)
    }
  }

  const scores = editorial.scores
  if (scores !== undefined) {
    if (!isObject(scores)) fail('scores 应该是对象')
    else {
      for (const [id, value] of Object.entries(scores)) {
        ref(id, 'scores')
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
          fail(`scores ${id} 应该是非负有限数字`)
        }
      }
    }
  }

  const hidden = editorial.hidden
  if (hidden !== undefined) {
    if (!Array.isArray(hidden)) fail('hidden 应该是数组')
    else {
      const seen = new Set()
      for (const id of hidden) {
        ref(id, 'hidden')
        if (seen.has(id)) fail(`hidden 重复：${String(id)}`)
        seen.add(id)
      }
    }
  }

  const top = editorial.top
  if (Array.isArray(top)) {
    const hiddenIds = new Set(Array.isArray(hidden) ? hidden : [])
    const scored = isObject(scores) && Object.keys(scores).length > 0
    for (const id of top) {
      ref(id, 'top')
      if (hiddenIds.has(id)) fail(`top ${String(id)} 同时在 hidden 里`)
      else if (scored && known.has(id) && !Object.hasOwn(scores, id)) fail(`top ${id} 没有分数，页面不会显示`)
    }
  }

  return errors
}
