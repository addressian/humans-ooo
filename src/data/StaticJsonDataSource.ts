import type { DataSource } from './DataSource'
import { assertIndex, assertIssue } from './guards'
import type { Issue, IssueIndex } from './types'

const ISSUE_ID = /^\d{4}-\d{2}-\d{2}$/

export class StaticJsonDataSource implements DataSource {
  private readonly baseUrl: string

  constructor(baseUrl?: string) {
    const raw = baseUrl ?? import.meta.env.BASE_URL
    this.baseUrl = raw.endsWith('/') ? raw : `${raw}/`
  }

  loadIndex(): Promise<IssueIndex> {
    return this.fetchJson('index.json', assertIndex)
  }

  loadLatest(): Promise<Issue> {
    return this.fetchJson('latest.json', assertIssue)
  }

  loadIssue(issueId: string): Promise<Issue> {
    if (!ISSUE_ID.test(issueId)) {
      return Promise.reject(new Error('期号不正确'))
    }
    return this.fetchJson(`issues/${issueId}.json`, assertIssue)
  }

  private async fetchJson<T>(path: string, parse: (value: unknown) => T): Promise<T> {
    const url = new URL(`data/${path}`, new URL(this.baseUrl, window.location.href))
    let response: Response
    try {
      response = await fetch(url)
    } catch {
      throw new Error('网络不可用')
    }
    if (!response.ok) {
      throw new Error(`无法读取数据（${response.status}）`)
    }
    try {
      return parse((await response.json()) as unknown)
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error('数据解析失败')
      throw error
    }
  }
}
