import type { Issue, IssueIndex } from './types'

/** Issue loading goes through this interface. A later Firestore source implements the same three methods. */
export interface DataSource {
  loadIndex(): Promise<IssueIndex>
  loadLatest(): Promise<Issue>
  loadIssue(issueId: string): Promise<Issue>
}
