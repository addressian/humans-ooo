import type { Issue, IssueIndex } from './types'

export interface LoadOptions {
  /** Bypass the HTTP cache and ask the network for this JSON before the service worker cache. */
  fresh?: boolean
}

/** Issue loading goes through this interface. A later Firestore source implements the same three methods. */
export interface DataSource {
  loadIndex(options?: LoadOptions): Promise<IssueIndex>
  loadLatest(options?: LoadOptions): Promise<Issue>
  loadIssue(issueId: string, options?: LoadOptions): Promise<Issue>
}
