import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { orderedItems, resolveDisplay, summaryParagraphs } from '../src/data/editorial.ts'
import { monthDay, monthDayFromIso } from '../src/format.ts'
import { survivalLabel, survivalScore } from '../src/data/survival.ts'
import type { Issue, ItemFlags, NewsItem } from '../src/data/types.ts'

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

function shell(sections: Issue['sections'], editorial?: Issue['editorial'], version = 2): Issue {
  return {
    schema_version: version,
    issue_id: '2026-12-05',
    generated_at: '2026-12-05T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    window: { start: '2026-12-04T09:00:00+08:00', end: '2026-12-05T09:00:00+08:00' },
    sections,
    editorial,
  }
}

test('2026-12-06 with empty scores keeps every non-hidden item and shows briefs', () => {
  assert.equal(issue.schema_version, 2)
  assert.deepEqual(issue.editorial?.scores, {})
  const view = resolveDisplay(issue)
  assert.equal(view.items.length, 26)
  assert.equal(view.items[0]?.title, 'Anthropic / OpenAI：未发布模型发现现行密码学弱点')
  assert.equal(view.items[0]?.brief, '联合声明称，测试未发布模型时发现了现行密码学弱点。')
  assert.equal(view.items.some((entry) => entry.id === '2026-12-06-tech-1'), false)
  assert.equal(view.items.some((entry) => entry.id === '2026-12-06-tech-5'), false)
  assert.equal(view.items.some((entry) => entry.id === '2026-12-06-tech-11'), false)
  const clipboard = view.items.find((entry) => entry.id === '2026-12-06-tech-15')
  assert.ok(clipboard)
  assert.equal(clipboard.summary.includes('帖子有 96 条评论'), false)
  assert.equal(clipboard.summary.includes('条款'), false)
  assert.equal(clipboard.summary.includes('exploiting'), false)
  assert.equal(clipboard.note.includes('条款'), true)
  assert.equal(clipboard.note.includes('exploiting'), true)
  assert.equal(view.items.at(-1)?.id, '2026-12-06-antigravity-4')
  assert.equal(view.items.find((entry) => entry.tag === '未核实')?.id, '2026-12-06-tech-17')
  assert.equal(view.observation, '碳基生物今天在 HN 上争论现行密码学还能否守住，争了 639 楼。')
  assert.equal(survivalLabel(view.flags), '吃紧')
  assert.equal(monthDay(issue.issue_id), '12月6日')
  assert.equal(monthDayFromIso('2026-12-03T00:00:00+08:00'), '12月3日')
  assert.equal(monthDayFromIso('2026-12-06T06:05:00+08:00'), '12月6日')
  assert.deepEqual(summaryParagraphs('第一句。第二句！'), ['第一句。', '第二句！'])
})

test('non-empty scores show only scored items, highest first, ties keep section order', () => {
  const sample = shell(
    [
      {
        id: 'tech',
        title: '科技动态',
        items: [item('a', 'A'), item('b', 'B'), item('c', 'C'), item('d', 'D')].map((entry, index) => ({
          ...entry,
          rank: index + 1,
        })),
      },
    ],
    {
      scores: { b: 9, d: 9, a: 1 },
      hidden: ['c'],
      briefs: { b: 'B 的一句话。' },
      titles: { a: '改写 A' },
      flags: {
        a: { ai_capability: true },
        d: { flagship_model: true },
        c: { new_model: true },
      },
    },
  )
  assert.deepEqual(
    orderedItems(sample, sample.editorial).map((entry) => entry.id),
    ['b', 'd', 'a'],
  )
  const view = resolveDisplay(sample)
  assert.equal(view.items[0]?.brief, 'B 的一句话。')
  assert.equal(view.items[2]?.title, '改写 A')
  assert.equal(view.items.some((entry) => entry.id === 'c'), false)
  assert.equal(survivalLabel(view.flags), '告急')
  assert.equal(survivalScore(view.flags), 5)
})

test('empty scores keep non-hidden items in original order and skip hidden flags', () => {
  const sample = shell(
    [
      {
        id: 'tech',
        title: '科技动态',
        items: [item('a', 'A'), item('b', 'B'), item('c', 'C')].map((entry, index) => ({ ...entry, rank: index + 1 })),
      },
    ],
    {
      scores: {},
      hidden: ['b'],
      flags: { b: { flagship_model: true }, a: { ai_capability: true } },
    },
  )
  const view = resolveDisplay(sample)
  assert.deepEqual(
    view.items.map((entry) => entry.id),
    ['a', 'c'],
  )
  assert.equal(survivalLabel(view.flags), '留神')
})

test('a single 科技动态 section renders, and schema v1 order is unchanged', () => {
  const onlyTech = shell(
    [{ id: 'tech', title: '科技动态', items: [item('t1', '一条'), item('t2', '两条', ['未核实'])].map((entry, index) => ({ ...entry, rank: index + 1 })) }],
    undefined,
    1,
  )
  const view = resolveDisplay(onlyTech)
  assert.deepEqual(
    view.items.map((entry) => entry.title),
    ['一条', '两条'],
  )
  assert.equal(view.items[1]?.tag, '未核实')
  assert.equal(survivalLabel(view.flags), '安稳')
})

test('survival tiers', () => {
  const flags = (list: ItemFlags[]): Record<string, ItemFlags> =>
    Object.fromEntries(list.map((flag, index) => [String(index), flag]))
  assert.equal(survivalLabel({}), '安稳')
  assert.equal(survivalLabel(flags([{ ai_capability: true }])), '留神')
  assert.equal(survivalLabel(flags([{ ai_capability: true }, { ai_capability: true }])), '留神')
  assert.equal(survivalLabel(flags([{ new_model: true, ai_capability: true }])), '留神')
  assert.equal(survivalLabel(flags([{ ai_capability: true }, { ai_capability: true }, { ai_capability: true }])), '吃紧')
  assert.equal(survivalLabel(flags([{ flagship_model: true }])), '告急')
  assert.equal(survivalLabel(flags([{ new_model: true }, { new_model: true }, { new_model: true }, { new_model: true }, { new_model: true }])), '抢救中')
  assert.equal(survivalScore(flags([{ new_model: true }, { ai_capability: true }])), 3)
})
