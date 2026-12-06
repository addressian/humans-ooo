import type { Issue, IssueIndex } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function assertIssue(value: unknown): Issue {
  if (!isRecord(value) || typeof value.issue_id !== 'string' || !Array.isArray(value.sections)) {
    throw new Error('期次数据格式不正确')
  }
  return value as unknown as Issue
}

export function assertIndex(value: unknown): IssueIndex {
  if (!isRecord(value) || !Array.isArray(value.issues)) {
    throw new Error('往期目录格式不正确')
  }
  return value as unknown as IssueIndex
}
