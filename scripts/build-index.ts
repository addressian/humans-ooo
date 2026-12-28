import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { issueHeadline } from '../src/data/layout.ts'
import type { IndexEntry, Issue, IssueIndex } from '../src/data/types.ts'

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** 给往期目录补上每期头条。发布器已经写了 headline 的保持不动。 */
export function indexWithHeadlines(dataDir: string): IssueIndex {
  const index = readJson(join(dataDir, 'index.json')) as IssueIndex
  const issues = index.issues.map((entry): IndexEntry => {
    if (entry.headline) return entry
    const headline = issueHeadline(readJson(join(dataDir, entry.path)) as Issue)
    return headline ? { ...entry, headline } : entry
  })
  return { ...index, issues }
}

export function indexText(dataDir: string): string {
  return `${JSON.stringify(indexWithHeadlines(dataDir), null, 2)}\n`
}
