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
