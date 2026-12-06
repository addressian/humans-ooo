import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { bowlWeather } from '../src/data/bowl.ts'
import { orderedItems, resolveDisplay, summaryParagraphs } from '../src/data/editorial.ts'
import { monthDay, monthDayFromIso } from '../src/format.ts'
import type { Issue, NewsItem } from '../src/data/types.ts'

const issue = JSON.parse(readFileSync(new URL('../data/issues/2026-12-06.json', import.meta.url), 'utf8')) as Issue

function item(id: string, title: string, tags: string[] = []): NewsItem {
  return {
    id,
    rank: 1,
    title,
    summary: `${title}。第二句。`,
    tags,
    heat: { label: 'HN 10 分', score: 10 },
    sources: [{ name: 'HN', url: 'https://news.ycombinator.com/item?id=1' }],
    published_at: '2026-12-05T08:30:00+08:00',
  }
}

test('2026-12-06 is one scored list with hidden duplicates removed', () => {
  assert.equal(issue.schema_version, 2)
  assert.equal(issue.editorial?.columns, undefined)
  assert.equal(issue.editorial?.picks, undefined)
  const view = resolveDisplay(issue)
  assert.equal(view.items.length, 27)
  assert.equal(view.items[0]?.title, 'Anthropic / OpenAI：未发布模型发现现行密码学弱点')
  assert.equal(view.items[0]?.brief, view.items[0]?.title)
  assert.equal(view.items.some((entry) => entry.id === '2026-12-06-tech-1'), false)
  assert.equal(view.items.some((entry) => entry.id === '2026-12-06-tech-11'), false)
  assert.equal(view.items.at(-1)?.id, '2026-12-06-antigravity-4')
  const unverified = view.items.find((entry) => entry.tag === '未核实')
  assert.equal(unverified?.id, '2026-12-06-tech-17')
  assert.equal(view.observation, '碳基生物今天在 HN 上争论现行密码学还能否守住，争了 639 楼。')
  assert.equal(bowlWeather(view.flags, 0), '今日饭碗：多云转危')
  assert.equal(monthDay(issue.issue_id), '12月6日')
  assert.equal(monthDayFromIso('2026-12-03T00:00:00+08:00'), '12月3日')
  assert.equal(monthDayFromIso('2026-12-06T06:05:00+08:00'), '12月6日')
  assert.deepEqual(summaryParagraphs('第一句。第二句！'), ['第一句。', '第二句！'])
})

test('scores sort descending, ties keep section order, unscored items follow', () => {
  const legacy: Issue = {
    schema_version: 2,
    issue_id: '2026-12-05',
    generated_at: '2026-12-05T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    window: { start: '2026-12-04T09:00:00+08:00', end: '2026-12-05T09:00:00+08:00' },
    sections: [
      {
        id: 'hot',
        title: '24 小时热榜',
        items: [item('a', 'A'), item('b', 'B'), item('c', 'C')].map((entry, index) => ({ ...entry, rank: index + 1 })),
      },
      { id: 'tech', title: '科技动态', items: [{ ...item('d', 'D'), rank: 1 }] },
    ],
    editorial: {
      scores: { b: 9, d: 9, a: 1 },
      hidden: ['c'],
      briefs: { b: 'B 的一句话。' },
      titles: { a: '改写 A' },
    },
  }
  const ids = orderedItems(legacy, legacy.editorial).map((entry) => entry.id)
  assert.deepEqual(ids, ['b', 'd', 'a'])
  const view = resolveDisplay(legacy)
  assert.equal(view.items[0]?.brief, 'B 的一句话。')
  assert.equal(view.items[2]?.title, '改写 A')
  assert.equal(view.items[2]?.brief, '改写 A')
})

test('schema v1 issues stay in section order with original titles', () => {
  const legacy: Issue = {
    schema_version: 1,
    issue_id: '2026-12-05',
    generated_at: '2026-12-05T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    window: { start: '2026-12-04T09:00:00+08:00', end: '2026-12-05T09:00:00+08:00' },
    sections: [
      {
        id: 'hot',
        title: '24 小时热榜',
        items: [item('a', '原标题A', ['未核实']), item('b', '原标题B')].map((entry, index) => ({ ...entry, rank: index + 1 })),
      },
      { id: 'tech', title: '科技动态', items: [{ ...item('e', '技术E'), rank: 1 }] },
    ],
  }
  const view = resolveDisplay(legacy)
  assert.deepEqual(
    view.items.map((entry) => entry.id),
    ['a', 'b', 'e'],
  )
  assert.equal(view.items[0]?.title, '原标题A')
  assert.equal(view.items[0]?.tag, '未核实')
  assert.equal(view.items[1]?.tag, '')
  assert.equal(view.observation, '')
  assert.equal(bowlWeather(view.flags, 0), '今日饭碗：晴')
})
