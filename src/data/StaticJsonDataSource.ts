import type { DataSource, LoadOptions } from './DataSource'
import { assertIndex, assertIssue } from './guards'
import type { Issue, IssueIndex } from './types'

const ISSUE_ID = /^\d{4}-\d{2}-\d{2}$/

export class StaticJsonDataSource implements DataSource {
  private readonly baseUrl: string

  constructor(baseUrl?: string) {
    const raw = baseUrl ?? import.meta.env.BASE_URL
    this.baseUrl = raw.endsWith('/') ? raw : `${raw}/`
  }

  loadIndex(options?: LoadOptions): Promise<IssueIndex> {
    return this.fetchJson('index.json', assertIndex, options?.fresh === true)
  }

  loadLatest(options?: LoadOptions): Promise<Issue> {
    return this.fetchJson('latest.json', assertIssue, options?.fresh === true)
  }

  loadIssue(issueId: string, options?: LoadOptions): Promise<Issue> {
    if (!ISSUE_ID.test(issueId)) {
      return Promise.reject(new Error('期号不正确'))
    }
    return this.fetchJson(`issues/${issueId}.json`, assertIssue, options?.fresh === true)
  }

  private async fetchJson<T>(path: string, parse: (value: unknown) => T, fresh: boolean): Promise<T> {
    const url = new URL(`data/${path}`, new URL(this.baseUrl, window.location.href))
    let response: Response
    try {
      // cache: 'reload' skips the HTTP cache. Workbox NetworkFirst still intercepts,
      // tries the network first, and only then the service-worker cache.
      response = await fetch(url, fresh ? { cache: 'reload' } : undefined)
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
