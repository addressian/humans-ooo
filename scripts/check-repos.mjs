function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const HAN = /[\u4e00-\u9fff]/
const SENSITIVE = [/成人/, /色情/, /hentai/i, /jailbreak/i]

function utcDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return null
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
}

function isoDate(date) {
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}-${month}-${day}`
}

function isWeekday(iso) {
  const date = utcDate(iso)
  if (!date) return false
  const day = date.getUTCDay()
  return day >= 1 && day <= 5
}

/** Friday of the calendar week that contains `iso`. Weekends are not workdays. */
export function lastWorkdayOfWeek(iso) {
  const date = utcDate(iso)
  if (!date) return null
  const friday = new Date(date)
  friday.setUTCDate(date.getUTCDate() + (5 - date.getUTCDay()))
  return isoDate(friday)
}

/** Last Monday–Friday of the month that contains `iso`. */
export function lastWorkdayOfMonth(iso) {
  const date = utcDate(iso)
  if (!date) return null
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
  while (last.getUTCDay() === 0 || last.getUTCDay() === 6) last.setUTCDate(last.getUTCDate() - 1)
  return isoDate(last)
}

function isFresh(source) {
  return isObject(source) && source.status !== 'failed' && source.stale !== true
}

/**
 * Cross-field rules for the optional repos block.
 * Shape is enforced by the JSON Schema. These checks cover links the schema cannot see.
 * @param {unknown} issue
 * @returns {string[]}
 */
export function reposErrors(issue) {
  const errors = []
  if (!isObject(issue)) return ['期次不是对象']
  if (issue.repos === undefined) return errors

  const repos = issue.repos
  if (!isObject(repos)) {
    errors.push('repos 应该是对象')
    return errors
  }
  if (!Array.isArray(repos.lists)) {
    errors.push('repos.lists 应该是数组')
    return errors
  }

  const issueId = typeof issue.issue_id === 'string' ? issue.issue_id : ''
  const asOf = typeof repos.as_of === 'string' ? repos.as_of : ''
  if (!isWeekday(asOf)) errors.push(`repos.as_of 应该是工作日：${asOf || '缺省'}`)
  if (repos.carried_over !== (asOf !== issueId)) {
    errors.push(`repos.carried_over 应该是 ${asOf !== issueId}（as_of ${asOf || '缺省'}，issue_id ${issueId || '缺省'}）`)
  }

  const seenPeriods = new Set()
  for (const list of repos.lists) {
    if (!isObject(list)) {
      errors.push('repos 榜单应该是对象')
      continue
    }
    const period = typeof list.period === 'string' ? list.period : String(list.period)
    if (seenPeriods.has(period)) errors.push(`repos 周期重复：${period}`)
    seenPeriods.add(period)

    const listAsOf = typeof list.as_of === 'string' ? list.as_of : ''
    if (listAsOf !== asOf) errors.push(`repos / ${period} 的 as_of 应该和榜单 as_of 一致`)
    if (period === 'weekly' && listAsOf !== lastWorkdayOfWeek(listAsOf)) {
      errors.push(`repos / weekly 只能出现在该周最后一个工作日，${listAsOf || '缺省'} 不是`)
    }
    if (period === 'monthly' && listAsOf !== lastWorkdayOfMonth(listAsOf)) {
      errors.push(`repos / monthly 只能出现在该月最后一个工作日，${listAsOf || '缺省'} 不是`)
    }

    const sources = Array.isArray(list.sources) ? list.sources.filter(isObject) : []
    const sourceById = new Map(sources.map((source) => [source.id, source]))
    const names = new Set()
    const ranks = new Map()

    if (!Array.isArray(list.items)) {
      errors.push(`repos / ${period} 的 items 应该是数组`)
      continue
    }

    for (const item of list.items) {
      if (!isObject(item)) {
        errors.push(`repos / ${period} 的条目应该是对象`)
        continue
      }
      const fullName = typeof item.full_name === 'string' ? item.full_name : ''
      if (names.has(fullName)) errors.push(`repos / ${period} 的仓库重复：${fullName}`)
      names.add(fullName)
      if (fullName && item.owner && item.name && fullName !== `${item.owner}/${item.name}`) {
        errors.push(`repos / ${fullName} 的 owner/name 和 full_name 不一致`)
      }
      const expectedUrl = `https://github.com/${fullName}`
      if (item.url !== expectedUrl) errors.push(`repos / ${fullName} 的 url 应该是 ${expectedUrl}`)

      const entries = Array.isArray(item.entries) ? item.entries.filter(isObject) : []
      const entrySources = []
      const seenEntrySources = new Set()
      for (const entry of entries) {
        const sourceId = typeof entry.source === 'string' ? entry.source : ''
        if (!sourceById.has(sourceId)) errors.push(`repos / ${fullName} 的来源不在 sources 里：${sourceId}`)
        if (seenEntrySources.has(sourceId)) errors.push(`repos / ${fullName} 的来源重复：${sourceId}`)
        seenEntrySources.add(sourceId)
        entrySources.push(sourceId)
        const rank = entry.rank
        const used = ranks.get(sourceId) ?? new Set()
        if (used.has(rank)) errors.push(`repos / ${period} / ${sourceId} 的 rank 重复：${rank}`)
        used.add(rank)
        ranks.set(sourceId, used)
      }

      if (!entrySources.includes(item.home_source)) {
        errors.push(`repos / ${fullName} 的 home_source 不在它的 entries 里`)
      }
      const home = sourceById.get(item.home_source)
      if (home && home.status === 'failed') errors.push(`repos / ${fullName} 的 home_source 是失败来源`)
      const hasFresh = entrySources.some((sourceId) => isFresh(sourceById.get(sourceId)))
      if (hasFresh && home && home.stale === true) {
        errors.push(`repos / ${fullName} 有未过期来源时，home_source 不能是过期来源`)
      }
    }
  }

  return errors
}

/**
 * Soft checks. They do not block publishing: the reader still shows the repo.
 * @param {unknown} issue
 * @returns {string[]}
 */
export function reposWarnings(issue) {
  const warnings = []
  if (!isObject(issue) || !isObject(issue.repos) || !Array.isArray(issue.repos.lists)) return warnings
  for (const list of issue.repos.lists) {
    if (!isObject(list) || !Array.isArray(list.items)) continue
    for (const item of list.items) {
      if (!isObject(item)) continue
      const fullName = typeof item.full_name === 'string' ? item.full_name : ''
      const description = typeof item.description === 'string' ? item.description : ''
      if (description && !HAN.test(description)) warnings.push(`repos 简介里没有汉字：${fullName}`)
      const haystack = `${fullName}\n${description}`
      if (SENSITIVE.some((pattern) => pattern.test(haystack))) {
        warnings.push(`repos 简介或仓库名可能不合适：${fullName}`)
      }
    }
  }
  return warnings
}
