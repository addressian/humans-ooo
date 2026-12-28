import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { indexWithHeadlines } from '../scripts/build-index.ts'
import { resolveDisplay } from '../src/data/editorial.ts'
import { issueHeadline, issueLayout } from '../src/data/layout.ts'
import type { Editorial, Issue } from '../src/data/types.ts'

function sample(tags: Record<string, string>, editorial: Editorial = {}): Issue {
  return {
    schema_version: 2,
    issue_id: '2026-12-05',
    generated_at: '2026-12-05T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    title: '每日科技动态',
    window: { start: '2026-12-04T09:00:00+08:00', end: '2026-12-05T09:00:00+08:00' },
    sections: [
      {
        id: 'tech',
        title: '科技动态',
        items: Object.keys(tags).map((id, index) => ({
          id,
          rank: index + 1,
          title: `标题 ${id}`,
          summary: '一句。',
          tags: [],
          heat: { label: '', score: 0 },
          sources: [],
          published_at: '2026-12-05T00:00:00+08:00',
        })),
      },
    ],
    editorial: { tags: Object.fromEntries(Object.entries(tags).filter(([, tag]) => tag)), ...editorial },
  }
}

function shape(issue: Issue) {
  const layout = issueLayout(issue, resolveDisplay(issue).items)
  return {
    picks: layout.picks.map((item) => item.id),
    groups: layout.groups.map((group) => [group.title, group.items.map((item) => item.id)]),
  }
}

const TAGS = { a: '观点', b: '安全', c: '芯片', d: '实践', e: '', f: '隐私', g: '没见过的标签', h: '工具' }

test('without top, the first three items lead and the rest are grouped by tag', () => {
  assert.deepEqual(shape(sample(TAGS)), {
    picks: ['a', 'b', 'c'],
    groups: [
      ['开发者在折腾', ['d', 'h']],
      ['安全与隐私', ['f']],
      ['其他', ['e', 'g']],
    ],
  })
})

test('editorial.top sets the leads and their order, ignoring items that are not shown', () => {
  const issue = sample(TAGS, { top: ['f', 'b', 'a'], hidden: ['b'] })
  assert.deepEqual(shape(issue).picks, ['f', 'a'])
  assert.equal(issueHeadline(issue), '标题 f')
})

test('a short issue has leads only, and an empty one has no headline', () => {
  assert.deepEqual(shape(sample({ a: '安全', b: '' })), { picks: ['a', 'b'], groups: [] })
  assert.equal(issueHeadline(sample({})), null)
})

test('the archive index gets a headline from each issue and keeps a published one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'humans-index-'))
  try {
    mkdirSync(join(dir, 'issues'))
    writeFileSync(join(dir, 'issues/2026-12-05.json'), JSON.stringify(sample(TAGS)))
    const entry = { issue_id: '2026-12-05', generated_at: '', title: '每日科技动态', path: 'issues/2026-12-05.json' }
    writeFileSync(
      join(dir, 'index.json'),
      JSON.stringify({ schema_version: 1, issues: [entry, { ...entry, headline: '编辑写的' }] }),
    )
    assert.deepEqual(
      indexWithHeadlines(dir).issues.map((item) => [item.title, item.headline]),
      [
        ['每日科技动态', '标题 a'],
        ['每日科技动态', '编辑写的'],
      ],
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
