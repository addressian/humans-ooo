import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const schema = JSON.parse(readFileSync(new URL('../data/schema/issue.v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
const validate = ajv.compile(schema)

test('a one-section schema_version 2 issue validates', () => {
  const issue = {
    schema_version: 2,
    issue_id: '2026-12-07',
    generated_at: '2026-12-07T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    window: { start: '2026-12-06T09:00:00+08:00', end: '2026-12-07T09:00:00+08:00' },
    sections: [
      {
        id: 'tech',
        title: '科技动态',
        items: [
          {
            id: '2026-12-07-tech-1',
            rank: 1,
            title: '只有科技动态',
            summary: '这一期没有热榜，也没有 Antigravity。',
            tags: [],
            heat: { label: 'HN 1 分', score: 1 },
            sources: [{ name: 'HN', url: 'https://news.ycombinator.com/item?id=1' }],
            published_at: '2026-12-07T00:00:00+08:00',
          },
        ],
      },
    ],
    editorial: {
      titles: { '2026-12-07-tech-1': '只有一栏' },
      briefs: { '2026-12-07-tech-1': '这一期只有科技动态。' },
      scores: { '2026-12-07-tech-1': 12 },
      flags: { '2026-12-07-tech-1': { ai_capability: true } },
      observation: '',
    },
  }
  const ok = validate(issue)
  assert.equal(ok, true, ajv.errorsText(validate.errors))
})
