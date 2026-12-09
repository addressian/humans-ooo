import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { lastWorkdayOfMonth, lastWorkdayOfWeek, reposErrors, reposWarnings } from '../scripts/check-repos.mjs'

const daily = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-09.json', import.meta.url), 'utf8'))
const friday = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-04.json', import.meta.url), 'utf8'))

function wrap(repos, issueId) {
  return { issue_id: issueId, repos }
}

function baseRepos() {
  return {
    as_of: '2026-12-04',
    generated_at: '2026-12-04T09:16:00+08:00',
    carried_over: false,
    lists: [
      {
        period: 'daily',
        as_of: '2026-12-04',
        sources: [
          {
            id: 'github-trending',
            label: 'GitHub Trending',
            url: 'https://github.com/trending?since=daily',
            status: 'ok',
            stale: false,
            list_date: '2026-12-04',
          },
          {
            id: 'gittrend',
            label: 'GitTrend',
            url: 'https://gittrend.io/',
            status: 'ok',
            stale: true,
            list_date: '2026-12-02',
          },
        ],
        items: [
          {
            full_name: 'octo/demo',
            owner: 'octo',
            name: 'demo',
            url: 'https://github.com/octo/demo',
            description: '一个用来校验规则的测试仓库。',
            description_origin: 'about',
            language: 'TypeScript',
            home_source: 'github-trending',
            entries: [
              {
                source: 'github-trending',
                rank: 1,
                stars_total: 10,
                stars_approx: false,
                delta: 2,
                delta_approx: false,
              },
              {
                source: 'gittrend',
                rank: 4,
                stars_total: 1000,
                stars_approx: true,
                delta: 100,
                delta_approx: true,
              },
            ],
          },
        ],
      },
    ],
  }
}

test('the two sample digests pass the cross-field rules on their own dates', () => {
  assert.deepEqual(reposErrors(wrap(daily, '2026-12-09')), [])
  assert.deepEqual(reposErrors(wrap(friday, '2026-12-04')), [])
  const weekend = structuredClone(friday)
  weekend.carried_over = true
  assert.deepEqual(reposErrors(wrap(weekend, '2026-12-06')), [])
  assert.ok(reposWarnings(wrap(daily, '2026-12-09')).some((message) => message.includes('Hentai-Park')))
})

test('calendar helpers pick the last Monday-to-Friday', () => {
  assert.equal(lastWorkdayOfWeek('2026-12-09'), '2026-12-11')
  assert.equal(lastWorkdayOfWeek('2026-12-04'), '2026-12-04')
  assert.equal(lastWorkdayOfMonth('2026-12-09'), '2026-12-31')
  assert.equal(lastWorkdayOfMonth('2026-11-02'), '2026-11-30')
})

test('cross-field rules reject a broken repos block', () => {
  const ok = baseRepos()
  assert.deepEqual(reposErrors(wrap(ok, '2026-12-04')), [])

  const duplicateName = baseRepos()
  duplicateName.lists[0].items.push(structuredClone(duplicateName.lists[0].items[0]))
  assert.ok(reposErrors(wrap(duplicateName, '2026-12-04')).some((message) => message.includes('仓库重复')))

  const badUrl = baseRepos()
  badUrl.lists[0].items[0].url = 'https://github.com/other/demo'
  assert.ok(reposErrors(wrap(badUrl, '2026-12-04')).some((message) => message.includes('url')))

  const staleHome = baseRepos()
  staleHome.lists[0].items[0].home_source = 'gittrend'
  assert.ok(reposErrors(wrap(staleHome, '2026-12-04')).some((message) => message.includes('过期来源')))

  const missingHome = baseRepos()
  missingHome.lists[0].items[0].home_source = 'oss-today'
  assert.ok(reposErrors(wrap(missingHome, '2026-12-04')).some((message) => message.includes('home_source')))

  const duplicateRank = baseRepos()
  duplicateRank.lists[0].items.push(structuredClone(duplicateRank.lists[0].items[0]))
  duplicateRank.lists[0].items[1].full_name = 'octo/other'
  duplicateRank.lists[0].items[1].name = 'other'
  duplicateRank.lists[0].items[1].url = 'https://github.com/octo/other'
  assert.ok(reposErrors(wrap(duplicateRank, '2026-12-04')).some((message) => message.includes('rank 重复')))

  const weekend = baseRepos()
  weekend.as_of = '2026-12-06'
  weekend.lists[0].as_of = '2026-12-06'
  weekend.carried_over = false
  assert.ok(reposErrors(wrap(weekend, '2026-12-06')).some((message) => message.includes('工作日')))

  const carried = baseRepos()
  carried.carried_over = true
  assert.ok(reposErrors(wrap(carried, '2026-12-04')).some((message) => message.includes('carried_over')))

  const weekly = baseRepos()
  weekly.lists[0].period = 'weekly'
  weekly.as_of = '2026-12-09'
  weekly.lists[0].as_of = '2026-12-09'
  assert.ok(reposErrors(wrap(weekly, '2026-12-09')).some((message) => message.includes('weekly')))

  const monthly = baseRepos()
  monthly.lists[0].period = 'monthly'
  assert.ok(reposErrors(wrap(monthly, '2026-12-04')).some((message) => message.includes('monthly')))

  const monthEnd = baseRepos()
  monthEnd.as_of = '2026-12-31'
  monthEnd.lists[0].as_of = '2026-12-31'
  monthEnd.lists[0].period = 'monthly'
  assert.deepEqual(reposErrors(wrap(monthEnd, '2026-12-31')), [])
})

test('missing Chinese and sensitive names are warnings', () => {
  const repos = baseRepos()
  repos.lists[0].items[0].description = 'A test repository with no Han characters.'
  repos.lists[0].items[0].full_name = 'octo/jailbreak-lab'
  repos.lists[0].items[0].name = 'jailbreak-lab'
  repos.lists[0].items[0].url = 'https://github.com/octo/jailbreak-lab'
  const warnings = reposWarnings(wrap(repos, '2026-12-04'))
  assert.ok(warnings.some((message) => message.includes('没有汉字')))
  assert.ok(warnings.some((message) => message.includes('不合适')))
  assert.deepEqual(reposErrors(wrap(repos, '2026-12-04')), [])
  assert.deepEqual(reposWarnings({ issue_id: '2026-12-04' }), [])
})
