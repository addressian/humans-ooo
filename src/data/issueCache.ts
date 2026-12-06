import { assertIndex, assertIssue } from './guards'
import type { Issue, IssueIndex } from './types'

const LAST_ISSUE_KEY = 'renleituixiuban.lastIssue.v1'
const INDEX_KEY = 'renleituixiuban.index.v1'

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function readJson(key: string): unknown {
  const store = storage()
  if (!store) return null
  const raw = store.getItem(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  const store = storage()
  if (!store) return
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    // Quota or private mode. The service worker cache can still serve the file.
  }
}

export function saveIssue(issue: Issue): void {
  writeJson(LAST_ISSUE_KEY, issue)
}

export function readLastIssue(): Issue | null {
  try {
    const value = readJson(LAST_ISSUE_KEY)
    return value === null ? null : assertIssue(value)
  } catch {
    return null
  }
}

export function saveIndex(index: IssueIndex): void {
  writeJson(INDEX_KEY, index)
}

export function readIndex(): IssueIndex | null {
  try {
    const value = readJson(INDEX_KEY)
    return value === null ? null : assertIndex(value)
  } catch {
    return null
  }
}
