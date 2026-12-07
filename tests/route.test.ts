import assert from 'node:assert/strict'
import test from 'node:test'
import { issueTabHref, nextIssueTab, parseHash, routeKey } from '../src/route.ts'

test('hash routes keep the hot tab without changing which issue loads', () => {
  assert.deepEqual(parseHash('#/'), { name: 'latest', tab: 'recommend' })
  assert.deepEqual(parseHash(''), { name: 'latest', tab: 'recommend' })
  assert.deepEqual(parseHash('#hot'), { name: 'latest', tab: 'hot' })
  assert.deepEqual(parseHash('#/hot'), { name: 'latest', tab: 'hot' })
  assert.deepEqual(parseHash('#/history'), { name: 'history' })
  assert.deepEqual(parseHash('#/issues/2026-12-06'), { name: 'issue', issueId: '2026-12-06', tab: 'recommend' })
  assert.deepEqual(parseHash('#/issues/2026-12-06/hot'), { name: 'issue', issueId: '2026-12-06', tab: 'hot' })
  assert.deepEqual(parseHash('#/nope'), { name: 'latest', tab: 'recommend' })
  assert.equal(routeKey(parseHash('#hot')), routeKey(parseHash('#/')))
  assert.equal(routeKey(parseHash('#/issues/2026-12-06/hot')), '2026-12-06')
  assert.equal(issueTabHref('latest', undefined, 'hot'), '#hot')
  assert.equal(issueTabHref('latest', undefined, 'recommend'), '#/')
  assert.equal(issueTabHref('issue', '2099-01-15', 'hot'), '#/issues/2099-01-15/hot')
  assert.equal(issueTabHref('issue', '2099-01-15', 'recommend'), '#/issues/2099-01-15')
})

test('arrow keys move between the two tabs', () => {
  assert.equal(nextIssueTab('recommend', 'ArrowRight'), 'hot')
  assert.equal(nextIssueTab('recommend', 'ArrowDown'), 'hot')
  assert.equal(nextIssueTab('hot', 'ArrowLeft'), 'recommend')
  assert.equal(nextIssueTab('hot', 'ArrowUp'), 'recommend')
  assert.equal(nextIssueTab('hot', 'ArrowRight'), 'recommend')
  assert.equal(nextIssueTab('recommend', 'Home'), 'recommend')
  assert.equal(nextIssueTab('hot', 'End'), 'hot')
  assert.equal(nextIssueTab('recommend', 'Enter'), null)
})
