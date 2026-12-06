import assert from 'node:assert/strict'
import test from 'node:test'
import { editorialErrors } from '../scripts/check-editorial.mjs'

function issue(extra = {}) {
  return {
    schema_version: 2,
    sections: [
      {
        id: 'hot',
        items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      },
    ],
    editorial: {
      scores: { a: 3, b: 3 },
      hidden: ['c'],
      briefs: { a: '一句话。' },
      ...extra,
    },
  }
}

test('valid editorial has no cross-reference errors', () => {
  assert.deepEqual(editorialErrors(issue()), [])
})

test('schema v1 cannot carry editorial', () => {
  const sample = issue()
  sample.schema_version = 1
  assert.ok(editorialErrors(sample).some((message) => message.includes('schema_version 1')))
})

test('unknown ids, duplicate hidden, bad scores, and multi-sentence briefs fail', () => {
  const missing = editorialErrors(issue({ titles: { nope: '标题' } }))
  assert.ok(missing.some((message) => message.includes('nope')))

  const duplicated = editorialErrors(issue({ hidden: ['c', 'c'] }))
  assert.ok(duplicated.some((message) => message.includes('重复')))

  const score = editorialErrors(issue({ scores: { a: -1 } }))
  assert.ok(score.some((message) => message.includes('非负')))

  const brief = editorialErrors(issue({ briefs: { a: '第一句。第二句。' } }))
  assert.ok(brief.some((message) => message.includes('一句话')))
})
