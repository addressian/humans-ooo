import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { editorialErrors } from '../scripts/check-editorial.mjs'
import { hotListErrors } from '../scripts/check-hot-list.mjs'

const schema = JSON.parse(readFileSync(new URL('../data/schema/issue.v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
const validate = ajv.compile(schema)

const fixture = JSON.parse(readFileSync(new URL('./fixtures/issue-with-hot-list.json', import.meta.url), 'utf8'))

function clone(value) {
  return structuredClone(value)
}

function accept(issue, label) {
  const ok = validate(issue)
  assert.equal(ok, true, `${label}: ${ajv.errorsText(validate.errors)}`)
  assert.deepEqual(hotListErrors(issue), [], label)
}

function rejectSchema(issue) {
  assert.equal(validate(issue), false)
}

test('the hot list fixture matches the schema and cross-field rules', () => {
  accept(fixture, 'fixture')
  assert.deepEqual(editorialErrors(fixture), [])
  for (const platform of fixture.hot_list.platforms) {
    for (const item of platform.items) {
      if (item.brief) assert.ok(item.brief.length <= 40, item.id)
      assert.match(item.title, /^测试样例/)
      assert.match(item.url, /^https:\/\//)
    }
  }
  assert.equal(fixture.hot_list.platforms.some((platform) => platform.platform === 'x' && platform.items.some((item) => item.heat)), false)
})

test('published issues validate, including ones that omit hot_list', () => {
  const dir = new URL('../data/issues/', import.meta.url)
  const names = readdirSync(dir).filter((name) => name.endsWith('.json'))
  assert.ok(names.length >= 2)
  let omitted = 0
  for (const name of names) {
    const issue = JSON.parse(readFileSync(new URL(name, dir), 'utf8'))
    if (issue.hot_list === undefined) omitted += 1
    accept(issue, name)
    assert.deepEqual(editorialErrors(issue), [])
  }
  assert.ok(omitted >= 1)
})

test('schema_version 1 may carry hot_list, and omitting it stays valid', () => {
  const withHot = clone(fixture)
  withHot.schema_version = 1
  delete withHot.editorial
  accept(withHot, 'v1 with hot_list')

  const without = clone(fixture)
  delete without.hot_list
  accept(without, 'omitted')
  assert.deepEqual(hotListErrors(without), [])
})

test('hot_list rejects unknown fields, bad platforms, short lists, and non-https urls', () => {
  const extra = clone(fixture)
  extra.hot_list.note = '不要写这个字段'
  rejectSchema(extra)

  const extraItem = clone(fixture)
  extraItem.hot_list.platforms[0].items[0].flag = true
  rejectSchema(extraItem)

  const twitter = clone(fixture)
  twitter.hot_list.platforms[0].platform = 'twitter'
  rejectSchema(twitter)

  const badId = clone(fixture)
  badId.hot_list.platforms[0].items[0].id = 'hn-1'
  rejectSchema(badId)

  const http = clone(fixture)
  http.hot_list.platforms[0].items[0].url = 'http://example.com/fixture/hn-bench'
  rejectSchema(http)

  const httpTalk = clone(fixture)
  httpTalk.hot_list.platforms[0].items[0].discussion_url = 'http://example.com/talk'
  rejectSchema(httpTalk)

  const short = clone(fixture)
  short.hot_list.platforms[0].items = short.hot_list.platforms[0].items.slice(0, 2)
  rejectSchema(short)

  const empty = clone(fixture)
  empty.hot_list.platforms = []
  rejectSchema(empty)

  const hours = clone(fixture)
  hours.hot_list.window_hours = 48
  rejectSchema(hours)

  const longBrief = clone(fixture)
  longBrief.hot_list.platforms[0].items[0].brief = '测'.repeat(41)
  rejectSchema(longBrief)

  const maxBrief = clone(fixture)
  maxBrief.hot_list.platforms[0].items[0].brief = '测'.repeat(40)
  accept(maxBrief, '40-char brief')
})

test('eight items are allowed and nine are not', () => {
  const eight = clone(fixture)
  eight.hot_list.platforms = [
    {
      platform: 'hackernews',
      label: 'Hacker News',
      items: Array.from({ length: 8 }, (_, index) => ({
        id: `hot-hn-${index + 1}`,
        rank: index + 1,
        title: `测试样例 ${index + 1}`,
        url: `https://example.com/fixture/hn-${index + 1}`,
      })),
    },
  ]
  accept(eight, 'eight')

  const nine = clone(eight)
  nine.hot_list.platforms[0].items.push({
    id: 'hot-hn-9',
    rank: 9,
    title: '测试样例 9',
    url: 'https://example.com/fixture/hn-9',
  })
  rejectSchema(nine)
})

test('ranks are contiguous from 1 within each platform and ids are unique', () => {
  const gap = clone(fixture)
  gap.hot_list.platforms[0].items[2].rank = 4
  const gapErrors = hotListErrors(gap)
  assert.ok(gapErrors.some((message) => message.includes('连续编号')))

  const swapped = clone(fixture)
  swapped.hot_list.platforms[1].items[0].rank = 2
  swapped.hot_list.platforms[1].items[1].rank = 1
  assert.ok(hotListErrors(swapped).some((message) => message.includes('reddit') && message.includes('连续编号')))

  const duplicate = clone(fixture)
  duplicate.hot_list.platforms[1].items[0].id = 'hot-hn-1'
  assert.ok(hotListErrors(duplicate).some((message) => message.includes('重复') && message.includes('hot-hn-1')))

  const collided = clone(fixture)
  collided.hot_list.platforms[0].items[0].id = 'fixture-tech-1'
  assert.ok(hotListErrors(collided).some((message) => message.includes('栏目条目') && message.includes('fixture-tech-1')))

  const repeatedPlatform = clone(fixture)
  repeatedPlatform.hot_list.platforms[1].platform = 'hackernews'
  assert.ok(hotListErrors(repeatedPlatform).some((message) => message.includes('平台重复') && message.includes('hackernews')))
})
