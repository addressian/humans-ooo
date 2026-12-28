import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { writeApiV1 } from '../scripts/build-api.ts'
import { toApiIndex, toApiIssue, type ApiIssue } from '../src/data/apiV1.ts'
import { itemScore, orderedItems, resolveDisplay } from '../src/data/editorial.ts'
import { visibleHotPlatforms } from '../src/data/hotList.ts'
import { groupReposBySource, knownLanguage, repoAvatarUrl, staleSourceNote, visibleRepoLists } from '../src/data/repos.ts'
import { survivalLabel, survivalScore } from '../src/data/survival.ts'
import { issuesNewestFirst } from '../src/format.ts'
import type { Issue, NewsItem, Repos } from '../src/data/types.ts'

const dataDir = fileURLToPath(new URL('../data', import.meta.url))
const daily = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-09.json', import.meta.url), 'utf8')) as Repos

function loadIssue(issueId: string): Issue {
  return JSON.parse(readFileSync(new URL(`../data/issues/${issueId}.json`, import.meta.url), 'utf8')) as Issue
}

function item(id: string, title: string, tags: string[] = []): NewsItem {
  return {
    id,
    rank: 1,
    title,
    summary: `${title}。第二句。`,
    tags,
    heat: { label: 'HN 10 分', score: 10 },
    sources: [{ name: 'HN', url: `https://news.ycombinator.com/item?id=${id}` }],
    published_at: '2026-12-05T08:30:00+08:00',
  }
}

function shell(sections: Issue['sections'], extra: Partial<Issue> = {}): Issue {
  return {
    schema_version: 2,
    issue_id: '2026-12-05',
    generated_at: '2026-12-05T09:00:00+08:00',
    timezone: 'Asia/Shanghai',
    window: { start: '2026-12-04T09:00:00+08:00', end: '2026-12-05T09:00:00+08:00', label: '一天' },
    sections,
    ...extra,
  }
}

function ranked(entries: NewsItem[]): NewsItem[] {
  return entries.map((entry, index) => ({ ...entry, rank: index + 1 }))
}

test('a scored fixture matches the order, overlays, and score the page uses', () => {
  const sample = shell(
    [
      {
        id: 'tech',
        title: '科技动态',
        items: ranked([item('b', 'B', ['厂商']), item('a', 'A'), item('c', 'C'), item('d', 'D', ['未核实'])]),
      },
      {
        id: 'antigravity',
        title: 'Antigravity',
        items: ranked([item('e', 'E')]),
      },
    ],
    {
      editorial: {
        scores: { b: 9, d: 9, a: 1, e: 2 },
        hidden: ['c'],
        titles: { a: '改写 A' },
        briefs: { b: 'B 的一句话。' },
        notes: { d: '这是编注。' },
        tags: { a: '讨论' },
        flags: {
          a: { ai_capability: true },
          c: { flagship_model: true, new_model: true },
        },
      },
      hot_list: {
        window_hours: 24,
        generated_at: '2026-12-05T09:10:00+08:00',
        platforms: [
          {
            platform: 'hackernews',
            label: 'Hacker News',
            items: [
              { id: 'hot-hn-1', rank: 1, title: '有标题', url: 'https://example.com/hot', heat: '3 分' },
              { id: 'hot-hn-2', rank: 2, title: '', url: 'https://example.com/skip' },
            ],
          },
          { platform: 'reddit', label: 'Reddit', items: [] },
        ],
      },
    },
  )

  const view = resolveDisplay(sample)
  const api = toApiIssue(sample)
  assert.deepEqual(
    api.stories.map((story) => story.id),
    orderedItems(sample, sample.editorial).map((entry) => entry.id),
  )
  assert.deepEqual(
    api.stories.map((story) => story.id),
    ['b', 'd', 'e', 'a'],
  )
  assert.deepEqual(
    api.stories.map((story) => story.rank),
    [1, 2, 3, 4],
  )
  assert.deepEqual(
    api.stories.map((story) => story.section),
    ['tech', 'tech', 'antigravity', 'tech'],
  )
  assert.deepEqual(
    api.stories.map((story) => story.title),
    view.items.map((entry) => entry.title),
  )
  assert.equal(api.stories[3]?.title, '改写 A')
  assert.equal(api.stories[3]?.brief, '改写 A')
  assert.equal(api.stories[0]?.brief, 'B 的一句话。')
  assert.equal(api.stories[0]?.tag, null)
  assert.equal(api.stories[3]?.tag, '讨论')
  assert.equal(api.stories[1]?.tag, '未核实')
  assert.equal(api.stories[1]?.note, '这是编注。')
  assert.equal(api.stories[0]?.note, null)
  assert.deepEqual(
    api.stories.map((story) => story.score),
    [9, 9, 2, 1],
  )
  assert.equal(api.stories.some((story) => story.id === 'c'), false)
  assert.equal(api.survival.points, survivalScore(view.flags))
  assert.equal(api.survival.label, survivalLabel(view.flags))
  assert.equal(api.survival.label, '留神')
  assert.equal(api.survival.points, 1)
  assert.equal(api.legacy_layout, true)
  assert.equal(api.repos, null)
  assert.ok(api.hot)
  assert.deepEqual(
    api.hot.platforms.map((platform) => platform.id),
    visibleHotPlatforms(sample.hot_list).map((platform) => platform.platform),
  )
  assert.deepEqual(
    api.hot.platforms[0]?.items.map((entry) => entry.id),
    ['hot-hn-1'],
  )
  assert.equal(api.hot.platforms[0]?.items[0]?.community, null)
  assert.equal(api.hot.platforms[0]?.items[0]?.rank, 1)
  assert.equal(Object.hasOwn(api, 'hot'), true)
  assert.equal(Object.hasOwn(api, 'repos'), true)
  assert.equal(api.api_version, 1)
})

test('empty scores keep non-hidden items in section order and leave score null', () => {
  const sample = shell(
    [
      {
        id: 'tech',
        title: '科技动态',
        items: ranked([item('a', 'A'), item('b', 'B'), item('c', 'C', ['未核实'])]),
      },
    ],
    {
      editorial: {
        scores: {},
        hidden: ['b'],
        flags: { b: { flagship_model: true }, a: { ai_capability: true } },
      },
    },
  )
  const view = resolveDisplay(sample)
  const api = toApiIssue(sample)
  assert.deepEqual(
    api.stories.map((story) => story.id),
    view.items.map((entry) => entry.id),
  )
  assert.deepEqual(
    api.stories.map((story) => story.id),
    ['a', 'c'],
  )
  assert.deepEqual(
    api.stories.map((story) => story.score),
    [null, null],
  )
  assert.equal(api.stories[1]?.tag, '未核实')
  assert.equal(api.legacy_layout, false)
  assert.equal(api.hot, null)
  assert.equal(api.repos, null)
  assert.equal(api.survival.points, survivalScore(view.flags))
  assert.equal(api.survival.label, '留神')
})

test('repo items follow the groups the page renders, including a stale source last', () => {
  const sample = shell([{ id: 'tech', title: '科技动态', items: ranked([item('a', 'A')]) }], {
    editorial: { scores: { a: 1 } },
    repos: daily,
  })
  const api = toApiIssue(sample)
  const lists = visibleRepoLists(sample.repos)
  assert.ok(api.repos)
  assert.deepEqual(
    api.repos.lists.map((list) => list.period),
    lists.map((list) => list.period),
  )
  lists.forEach((list, index) => {
    const groups = groupReposBySource(list)
    const apiList = api.repos?.lists[index]
    assert.ok(apiList)
    assert.deepEqual(
      apiList.items.map((entry) => entry.full_name),
      groups.flatMap((group) => group.items.map((entry) => entry.full_name)),
    )
    assert.deepEqual(
      apiList.sources.map((source) => source.id),
      groups.map((group) => group.source.id),
    )
    assert.equal(apiList.sources.at(-1)?.id, 'gittrend')
    assert.match(apiList.sources.at(-1)?.display_note ?? '', /只列出其他来源没有的仓库/)
    assert.equal(apiList.sources[0]?.display_note, null)
    for (const entry of apiList.items) {
      const raw = groups.flatMap((group) => group.items).find((item) => item.full_name === entry.full_name)
      assert.ok(raw)
      assert.equal(entry.id, raw.full_name)
      assert.equal(entry.avatar_url, repoAvatarUrl(raw.owner))
      assert.equal(entry.language, knownLanguage(raw.language))
      assert.deepEqual(entry.entries, raw.entries)
    }
    const stale = list.sources.find((source) => source.id === 'gittrend')
    assert.ok(stale)
    assert.equal(apiList.sources.at(-1)?.display_note, staleSourceNote(stale, list.as_of, sample.issue_id))
  })
})

test('a failed repo source is kept after the groups and has no display note', () => {
  const repos = structuredClone(daily)
  const list = repos.lists[0]
  assert.ok(list)
  const failed = list.sources.find((source) => source.id === 'oss-today')
  assert.ok(failed)
  failed.status = 'failed'
  list.items = list.items.filter((entry) => entry.home_source !== failed.id)
  const sample = shell([{ id: 'tech', title: '科技动态', items: ranked([item('a', 'A')]) }], {
    editorial: { scores: { a: 1 } },
    repos,
  })
  const api = toApiIssue(sample)
  const groups = groupReposBySource(visibleRepoLists(sample.repos)[0]!)
  assert.deepEqual(
    api.repos?.lists[0]?.sources.map((source) => source.id),
    [...groups.map((group) => group.source.id), failed.id],
  )
  assert.equal(api.repos?.lists[0]?.sources.at(-1)?.status, 'failed')
  assert.equal(api.repos?.lists[0]?.sources.at(-1)?.display_note, null)
  assert.equal(
    api.repos?.lists[0]?.items.some((entry) => entry.home_source === failed.id),
    false,
  )
})

test('every archived issue matches the page order and keeps optional sections explicit', () => {
  const names = readdirSync(join(dataDir, 'issues')).filter((name) => name.endsWith('.json')).sort()
  const apis: ApiIssue[] = []
  for (const name of names) {
    const issue = loadIssue(name.replace(/\.json$/, ''))
    const view = resolveDisplay(issue)
    const api = toApiIssue(issue)
    apis.push(api)
    assert.equal(api.api_version, 1)
    assert.equal(api.issue_id, issue.issue_id)
    assert.equal(Object.hasOwn(api, 'editorial'), false)
    assert.equal(Object.hasOwn(api, 'hot'), true)
    assert.equal(Object.hasOwn(api, 'repos'), true)
    assert.deepEqual(
      api.stories.map((story) => story.id),
      view.items.map((entry) => entry.id),
    )
    assert.deepEqual(
      api.stories.map((story) => story.title),
      view.items.map((entry) => entry.title),
    )
    assert.deepEqual(
      api.stories.map((story) => story.brief),
      view.items.map((entry) => entry.brief),
    )
    assert.deepEqual(
      api.stories.map((story) => story.summary),
      view.items.map((entry) => entry.summary),
    )
    assert.deepEqual(
      api.stories.map((story) => story.note),
      view.items.map((entry) => entry.note || null),
    )
    assert.deepEqual(
      api.stories.map((story) => story.tag),
      view.items.map((entry) => entry.tag || null),
    )
    assert.deepEqual(
      api.stories.map((story) => story.rank),
      view.items.map((_, index) => index + 1),
    )
    for (const story of api.stories) {
      assert.equal(story.score, itemScore(issue.editorial, story.id))
      assert.deepEqual(Object.keys(story.flags).sort(), ['ai_capability', 'flagship_model', 'new_model'])
    }
    for (const hidden of issue.editorial?.hidden ?? []) {
      assert.equal(api.stories.some((story) => story.id === hidden), false)
    }
    assert.equal(api.survival.points, survivalScore(view.flags))
    assert.equal(api.survival.label, survivalLabel(view.flags))
    assert.equal(api.observation, view.observation.trim() || null)
    assert.equal(api.legacy_layout, issue.sections.length > 1)

    const platforms = visibleHotPlatforms(issue.hot_list)
    if (platforms.length === 0) assert.equal(api.hot, null)
    else {
      assert.ok(api.hot)
      assert.deepEqual(
        api.hot.platforms.map((platform) => platform.id),
        platforms.map((platform) => platform.platform),
      )
      assert.deepEqual(
        api.hot.platforms.map((platform) => platform.items.map((entry) => entry.id)),
        platforms.map((platform) => platform.items.map((entry) => entry.id)),
      )
      assert.deepEqual(
        api.hot.platforms.flatMap((platform) => platform.items.map((entry) => entry.rank)),
        platforms.flatMap((platform) => platform.items.map((entry) => entry.rank)),
      )
    }

    const lists = visibleRepoLists(issue.repos)
    if (lists.length === 0) assert.equal(api.repos, null)
    else {
      assert.ok(api.repos)
      assert.equal(api.repos.carried_over, issue.repos?.carried_over)
      lists.forEach((list, index) => {
        const groups = groupReposBySource(list)
        assert.deepEqual(
          api.repos?.lists[index]?.items.map((entry) => entry.id),
          groups.flatMap((group) => group.items.map((entry) => entry.full_name)),
        )
      })
    }
  }

  const legacy = apis.find((issue) => issue.issue_id === '2026-12-06')
  assert.ok(legacy)
  assert.equal(legacy.legacy_layout, true)
  assert.equal(legacy.hot, null)
  assert.equal(legacy.repos, null)
  assert.equal(legacy.stories.length, 25)
  assert.ok(legacy.stories.some((story) => story.section === 'hot'))
  assert.ok(legacy.stories.some((story) => story.section === 'antigravity'))
  assert.equal(legacy.stories.some((story) => story.id === '2026-12-06-tech-1'), false)

  const current = apis.find((issue) => issue.issue_id === '2026-12-10')
  assert.ok(current)
  assert.equal(current.legacy_layout, false)
  assert.equal(current.stories[0]?.id, '2026-12-10-tech-1')
  assert.equal(current.stories[0]?.score, 35)
  assert.equal(current.stories[0]?.tag, null)
  assert.equal(current.stories[0]?.title, 'Google 试点：AI Ultra 订阅可在第三方编程 agent 里用 Gemini 4')
  const ids = current.stories.map((story) => story.id)
  assert.ok(ids.indexOf('2026-12-10-tech-16') < ids.indexOf('2026-12-10-tech-12'))
  assert.equal(current.stories.find((story) => story.id === '2026-12-10-tech-2')?.tag, '合规')
  assert.deepEqual(current.survival, { points: 1, label: '留神' })
  assert.equal(current.stories.find((story) => story.id === '2026-12-10-tech-13')?.flags.ai_capability, true)
  assert.ok(current.hot)
  assert.equal(current.hot.platforms[0]?.id, 'hackernews')
  assert.equal(current.hot.platforms[0]?.items[0]?.id, 'hot-hn-1')
  assert.equal(current.hot.platforms[1]?.items[0]?.community, 'r/technology')
  assert.ok(current.repos)
  assert.equal(current.repos.lists[0]?.items[0]?.full_name, 'magnitudedev/magnitude')
  assert.equal(current.repos.lists[0]?.items[0]?.avatar_url, 'https://github.com/magnitudedev.png')
  assert.match(current.repos.lists[0]?.sources.at(-1)?.display_note ?? '', /不是今天的榜/)

  const index = toApiIndex(apis)
  assert.equal(index.api_version, 1)
  const newest = issuesNewestFirst(apis)[0]
  assert.ok(newest)
  assert.equal(index.latest, newest.issue_id)
  assert.equal(index.generated_at, newest.generated_at)
  assert.deepEqual(
    index.issues.map((entry) => entry.issue_id),
    issuesNewestFirst(apis).map((issue) => issue.issue_id),
  )
  const listed = index.issues.find((entry) => entry.issue_id === '2026-12-10')
  assert.ok(listed)
  assert.equal(listed.path, 'issues/2026-12-10.json')
  assert.equal(listed.counts.stories, current.stories.length)
  assert.equal(listed.counts.hot, current.hot.platforms.reduce((sum, platform) => sum + platform.items.length, 0))
  assert.equal(listed.counts.repos, current.repos.lists.reduce((sum, list) => sum + list.items.length, 0))
  assert.equal(listed.survival, '留神')
  assert.equal(listed.observation, current.observation)
  const legacyEntry = index.issues.find((entry) => entry.issue_id === '2026-12-06')
  assert.equal(legacyEntry?.counts.hot, 0)
  assert.equal(legacyEntry?.counts.repos, 0)
  assert.equal(legacyEntry?.counts.stories, 25)
})

test('writeApiV1 writes a schema-valid archive and a byte-identical latest.json', () => {
  const ajv = new Ajv2020({ allErrors: true, strict: true })
  addFormats(ajv)
  const validateIssue = ajv.compile(
    JSON.parse(readFileSync(new URL('../data/schema/api.issue.v1.json', import.meta.url), 'utf8')),
  )
  const validateIndex = ajv.compile(
    JSON.parse(readFileSync(new URL('../data/schema/api.index.v1.json', import.meta.url), 'utf8')),
  )
  const out = mkdtempSync(join(tmpdir(), 'humans-api-v1-'))
  try {
    const result = writeApiV1(dataDir, out)
    const archived = readdirSync(join(dataDir, 'issues')).filter((name) => name.endsWith('.json')).sort()
    assert.equal(result.count, archived.length)
    assert.equal(`${result.latest}.json`, archived.at(-1))
    const latestText = readFileSync(join(out, 'latest.json'), 'utf8')
    const issueText = readFileSync(join(out, 'issues', `${result.latest}.json`), 'utf8')
    assert.equal(latestText, issueText)
    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))
    assert.equal(validateIndex(index), true, JSON.stringify(validateIndex.errors))
    for (const entry of index.issues) {
      const text = readFileSync(join(out, entry.path), 'utf8')
      const value = JSON.parse(text)
      assert.equal(validateIssue(value), true, `${entry.path} ${JSON.stringify(validateIssue.errors)}`)
      if (entry.issue_id === result.latest) assert.equal(text, latestText)
    }
    assert.equal(JSON.parse(readFileSync(join(out, 'issues/2026-12-06.json'), 'utf8')).legacy_layout, true)
    assert.equal(JSON.parse(readFileSync(join(out, 'issues/2026-12-07.json'), 'utf8')).hot, null)
    assert.equal(JSON.parse(readFileSync(join(out, 'issues/2026-12-08.json'), 'utf8')).repos, null)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})
