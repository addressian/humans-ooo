export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return '加载失败'
}

export function formatIssueId(issueId: string): string {
  const [year, month, day] = issueId.split('-')
  if (!year || !month || !day) return issueId
  return `${year}年${Number(month)}月${Number(day)}日`
}

function noonInZone(issueId: string, timeZone: string): Date {
  const guess = new Date(`${issueId}T12:00:00Z`)
  const offset = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
  })
    .formatToParts(guess)
    .find((part) => part.type === 'timeZoneName')?.value
  const match = /([+-]\d{2}:\d{2})/.exec(offset ?? '')
  return new Date(`${issueId}T12:00:00${match?.[1] ?? '+08:00'}`)
}

export function splitIssueDate(issueId: string, timeZone: string): { weekday: string; day: string } {
  const date = noonInZone(issueId, timeZone)
  const weekday = new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
    timeZone,
  }).format(date)
  return { weekday, day: issueId.slice(-2) }
}

export function formatGenerated(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

export function formatPublished(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const dateOnly = /T00:00:00(?:\.0+)?[+-]/.test(iso)
  if (dateOnly) {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date)
  }
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

export function latestIssueId(issues: { issue_id: string }[]): string | null {
  const sorted = [...issues].sort((a, b) => b.issue_id.localeCompare(a.issue_id))
  return sorted[0]?.issue_id ?? null
}

const WEEKDAY = '日一二三四五六'

function parseClock(iso: string): { month: number; day: number; hour: number; minute: number; dateOnly: boolean; dayKey: string } | null {
  const match = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(iso)
  if (!match) return null
  return {
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    dateOnly: match[4] === '00' && match[5] === '00' && match[6] === '00',
    dayKey: `${match[1]}-${match[2]}-${match[3]}`,
  }
}

function dayDiff(later: string, earlier: string): number {
  return Math.round((Date.parse(`${later}T00:00:00Z`) - Date.parse(`${earlier}T00:00:00Z`)) / 864e5)
}

const CHINESE_MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'] as const

export interface HeaderDate {
  day: string
  month: string
  label: string
}

/** Day number and Chinese month for the app bar. `label` is the full date for assistive tech. */
export function headerDate(issueId: string): HeaderDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(issueId)
  if (!match?.[1] || !match[2] || !match[3]) return null
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const month = CHINESE_MONTHS[monthIndex]
  if (!month || day < 1 || day > 31) return null
  return {
    day: String(day),
    month,
    label: `${match[1]}年${monthIndex + 1}月${day}日`,
  }
}

export function monthDay(issueId: string): string {
  const [, month, day] = issueId.split('-')
  if (!month || !day) return issueId
  return `${Number(month)}月${Number(day)}日`
}

/** Calendar month and day from an ISO timestamp. The clock and weekday are not shown. */
export function monthDayFromIso(iso: string): string {
  const match = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso)
  if (!match?.[2] || !match[3]) return iso
  return `${Number(match[2])}月${Number(match[3])}日`
}

export function weekdayLong(issueId: string): string {
  const index = new Date(`${issueId}T00:00:00Z`).getUTCDay()
  return `星期${WEEKDAY[index] ?? ''}`
}

/** Short weekday, for example 周三. The date is a calendar day, read in UTC so the zone cannot shift it. */
export function weekdayShort(issueId: string): string {
  const index = new Date(`${issueId}T00:00:00Z`).getUTCDay()
  return `周${WEEKDAY[index] ?? ''}`
}

/** 折叠行上的时间：今天 / 昨天 / 前天 / M月D日，日期只有日的不带钟点。 */
export function friendlyTime(iso: string, issueId: string): string {
  const parsed = parseClock(iso)
  if (!parsed) return iso
  const diff = dayDiff(issueId, parsed.dayKey)
  const dayText = diff === 0 ? '今天' : diff === 1 ? '昨天' : diff === 2 ? '前天' : `${parsed.month}月${parsed.day}日`
  if (parsed.dateOnly) return dayText
  const hour = String(parsed.hour).padStart(2, '0')
  const minute = String(parsed.minute).padStart(2, '0')
  return `${dayText} ${hour}:${minute}`
}

export function issueClock(iso: string): string {
  const parsed = parseClock(iso)
  if (!parsed) return ''
  return `${String(parsed.hour).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')}`
}
