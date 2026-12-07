function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Cross-field rules for the optional hot_list.
 * Shape (platform enum, id pattern, https URLs, 3–8 items, brief length) is enforced by the JSON Schema.
 * @param {unknown} issue
 * @returns {string[]}
 */
export function hotListErrors(issue) {
  const errors = []
  if (!isObject(issue)) return ['期次不是对象']
  if (issue.hot_list === undefined) return errors

  const hot = issue.hot_list
  if (!isObject(hot)) {
    errors.push('hot_list 应该是对象')
    return errors
  }
  if (!Array.isArray(hot.platforms)) {
    errors.push('hot_list.platforms 应该是数组')
    return errors
  }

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
  const seenIds = new Set()
  const seenPlatforms = new Set()

  for (const group of hot.platforms) {
    if (!isObject(group)) {
      fail('hot_list 平台应该是对象')
      continue
    }
    const platform = typeof group.platform === 'string' ? group.platform : String(group.platform)
    if (seenPlatforms.has(platform)) fail(`hot_list 平台重复：${platform}`)
    seenPlatforms.add(platform)

    if (!Array.isArray(group.items)) {
      fail(`hot_list / ${platform} 的 items 应该是数组`)
      continue
    }
    group.items.forEach((item, index) => {
      if (!isObject(item)) {
        fail(`hot_list / ${platform} 的第 ${index + 1} 条不是对象`)
        return
      }
      if (item.rank !== index + 1) {
        fail(`hot_list / ${platform} 的 rank 应该是从 1 连续编号，第 ${index + 1} 条是 ${item.rank}`)
      }
      if (typeof item.id !== 'string') return
      if (known.has(item.id)) fail(`hot_list 条目 id 和栏目条目重复：${item.id}`)
      else if (seenIds.has(item.id)) fail(`hot_list 条目 id 重复：${item.id}`)
      seenIds.add(item.id)
    })
  }

  return errors
}
