import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { toApiIndex, toApiIssue } from '../src/data/apiV1.ts'
import { issuesNewestFirst } from '../src/format.ts'
import type { Issue, IssueIndex } from '../src/data/types.ts'

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function jsonText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

/** 读 data/，把已合并的 v1 文档写到 outDir（index.json、latest.json、issues/）。 */
export function writeApiV1(dataDir: string, outDir: string): { count: number; latest: string } {
  const issueDir = join(dataDir, 'issues')
  const names = readdirSync(issueDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  if (names.length === 0) throw new Error(`${issueDir} 里没有期次文件`)

  const issues = names.map((name) => {
    const issue = readJson(join(issueDir, name)) as Issue
    if (name !== `${issue.issue_id}.json`) {
      throw new Error(`${name} 的文件名和 issue_id ${issue.issue_id} 不一致`)
    }
    return issue
  })
  const latest = readJson(join(dataDir, 'latest.json')) as Issue
  const index = readJson(join(dataDir, 'index.json')) as IssueIndex
  const indexed = new Set(index.issues.map((entry) => entry.issue_id))
  for (const issue of issues) {
    if (!indexed.has(issue.issue_id)) throw new Error(`${issue.issue_id} 不在 data/index.json`)
  }
  if (indexed.size !== issues.length) throw new Error('data/index.json 和 data/issues/ 的期次对不上')

  const apiIssues = issues.map((issue) => toApiIssue(issue))
  const newest = issuesNewestFirst(apiIssues)[0]
  if (!newest || newest.issue_id !== latest.issue_id) {
    throw new Error(`data/latest.json 是 ${latest.issue_id}，归档里最新的是 ${newest?.issue_id ?? '没有'}`)
  }
  const apiIndex = toApiIndex(apiIssues)
  const texts = new Map(apiIssues.map((issue) => [issue.issue_id, jsonText(issue)]))
  const latestText = texts.get(latest.issue_id)
  if (!latestText) throw new Error(`缺少 ${latest.issue_id} 的 API 文档`)

  mkdirSync(join(outDir, 'issues'), { recursive: true })
  for (const [issueId, text] of texts) {
    writeFileSync(join(outDir, 'issues', `${issueId}.json`), text)
  }
  writeFileSync(join(outDir, 'latest.json'), latestText)
  writeFileSync(join(outDir, 'index.json'), jsonText(apiIndex))
  return { count: apiIssues.length, latest: latest.issue_id }
}
