import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  failedSourceLabels,
  formatCompact,
  formatDelta,
  formatStars,
  groupReposBySource,
  groupWindowLabel,
  knownLanguage,
  rankChip,
  repoListDate,
  staleSourceNote,
  visibleRepoLists,
} from '../src/data/repos.ts'
import type { RepoList, Repos } from '../src/data/types.ts'

const daily = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-09.json', import.meta.url), 'utf8')) as Repos
const friday = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-04.json', import.meta.url), 'utf8')) as Repos

test('visible lists keep daily before weekly and drop a list with no usable items', () => {
  const repos: Repos = {
    ...friday,
    lists: [...friday.lists].reverse(),
  }
  assert.deepEqual(
    visibleRepoLists(repos).map((list) => list.period),
    ['daily', 'weekly'],
  )
  assert.deepEqual(visibleRepoLists(undefined), [])

  const emptied: Repos = structuredClone(daily)
  emptied.lists[0]!.items = []
  assert.deepEqual(visibleRepoLists(emptied), [])
})

test('groups follow source order with stale sources last, and failed sources are skipped', () => {
  const list = structuredClone(daily.lists[0]! )
  const failed = list.sources[1]!
  failed.status = 'failed'
  list.items = list.items.filter((item) => item.home_source !== failed.id)
  const reversed = { ...list, sources: [...list.sources].reverse() }
  assert.deepEqual(
    groupReposBySource(reversed).map((group) => group.source.id),
    ['github-trending', 'gittrend'],
  )
  assert.deepEqual(failedSourceLabels(list), ['OSS Today'])
  assert.equal(groupReposBySource(daily.lists[0]!).at(-1)?.source.id, 'gittrend')
  assert.deepEqual(
    groupReposBySource(daily.lists[0]!).map((group) => group.items.length),
    [10, 10, 3],
  )
})

test('stars and deltas use exact grouping or a one-decimal compact form', () => {
  assert.equal(formatStars(62251, false), '★ 62,251')
  assert.equal(formatStars(9800, true), '★ ≈9.8k')
  assert.equal(formatStars(93500, true), '★ ≈93.5k')
  assert.equal(formatStars(55100, true), '★ ≈55.1k')
  assert.equal(formatStars(10000, true), '★ ≈10k')
  assert.equal(formatStars(488100, true), '★ ≈488.1k')
  assert.equal(formatCompact(1500000), '1.5m')
  assert.equal(formatDelta(1709, false), '+1,709')
  assert.equal(formatDelta(1500, true), '+≈1.5k')
  assert.equal(formatDelta(1153, false), '+1,153')
  assert.equal(formatDelta(null, false), null)
})

test('dates, stale chips, and group labels follow the list', () => {
  assert.equal(repoListDate('2026-12-09'), '12月9日（周三）')
  assert.equal(repoListDate('2026-12-04'), '12月4日（周五）')
  const gittrend = daily.lists[0]!.sources.find((source) => source.id === 'gittrend')
  const github = daily.lists[0]!.sources.find((source) => source.id === 'github-trending')
  assert.ok(gittrend && github)
  assert.equal(groupWindowLabel(github, 'daily'), '今日')
  assert.equal(groupWindowLabel(github, 'weekly'), '本周')
  assert.equal(groupWindowLabel(gittrend, 'daily'), '12月7日榜')
  assert.equal(rankChip(gittrend, 8), 'GitTrend #8 · 12月7日榜')
  assert.equal(rankChip({ ...gittrend, stale: false }, 5), 'GitTrend #5')
  assert.equal(knownLanguage('TypeScript'), 'TypeScript')
  assert.equal(knownLanguage('来源未标注'), null)
  assert.equal(knownLanguage(null), null)
  assert.match(staleSourceNote(gittrend, '2026-12-09', '2026-12-09'), /12月7日/)
  assert.match(staleSourceNote(gittrend, '2026-12-09', '2026-12-09'), /不是今天的榜/)
  assert.match(staleSourceNote(gittrend, '2026-12-04', '2026-12-06'), /不是12月4日的榜/)
})

test('a repo listed on a fresh source is not kept under a stale home', () => {
  const list: RepoList = structuredClone(daily.lists[0]!)
  const item = list.items.find((entry) => entry.entries.length > 1)
  assert.ok(item)
  item.home_source = 'gittrend'
  const ids = visibleRepoLists({ ...daily, lists: [list] }).flatMap((entry) => entry.items.map((repo) => repo.full_name))
  assert.equal(ids.includes(item.full_name), false)
})
