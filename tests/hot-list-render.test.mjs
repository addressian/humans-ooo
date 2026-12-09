import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/issue-with-hot-list.json', import.meta.url), 'utf8'))
const published = JSON.parse(readFileSync(new URL('../data/issues/2026-12-06.json', import.meta.url), 'utf8'))

const server = await createServer({
  configFile: false,
  root: new URL('..', import.meta.url).pathname,
  plugins: [react()],
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})

let IssueView
try {
  const loaded = await server.ssrLoadModule('/src/components/IssueView.tsx')
  IssueView = loaded.IssueView
} catch (error) {
  await server.close()
  throw error
}

test.after(async () => {
  await server.close()
})

function htmlFor(issue, tab = 'recommend') {
  return renderToStaticMarkup(
    createElement(IssueView, {
      issue,
      archive: false,
      tab,
      recommendHref: '#/',
      hotHref: '#hot',
      reposHref: '#repos',
    }),
  )
}

function sliceBetween(html, startMarker, endMarker) {
  const start = html.indexOf(startMarker)
  const end = endMarker ? html.indexOf(endMarker, start + startMarker.length) : html.length
  assert.ok(start >= 0, startMarker)
  return html.slice(start, end === -1 ? html.length : end)
}

test('recommend tab is the daily brief and does not link to the hot list', () => {
  const html = htmlFor(fixture, 'recommend')
  assert.match(html, /role="tablist"/)
  assert.match(html, /id="tab-recommend"[^>]*aria-selected="true"/)
  assert.match(html, /id="tab-hot"[^>]*aria-selected="false"/)
  assert.equal(html.includes('id="tab-repos"'), false)
  assert.equal(html.includes('热门仓库'), false)
  assert.match(html, /href="#\/"/)
  assert.match(html, /href="#hot"/)
  assert.match(html, /id="panel-recommend"/)
  assert.equal(html.includes('id="panel-hot"'), false)
  assert.equal(html.includes('<h1'), false)
  assert.equal(html.includes('→'), false)
  assert.equal(html.includes('24 小时热榜'), false)
  assert.match(html, /id="item-fixture-tech-1"/)
  assert.match(html, /class="colophon"/)
  const storyAt = html.indexOf('id="item-fixture-tech-1"')
  const footAt = html.indexOf('class="colophon"')
  assert.ok(storyAt >= 0 && footAt > storyAt)
})

test('hot tab lists titles by platform, then article cards', () => {
  const html = htmlFor(fixture, 'hot')
  assert.match(html, /id="tab-hot"[^>]*aria-selected="true"/)
  assert.match(html, /id="panel-hot"/)
  assert.equal(html.includes('id="item-fixture-tech-1"'), false)
  assert.match(html, /24 小时/)
  assert.match(html, /各平台按自己的热度分别排名/)

  const brief = sliceBetween(html, 'id="hot-brief-h"', 'class="stories"')
  assert.deepEqual(
    [...brief.matchAll(/<h3 id="hot-platform-\d+">([^<]*)<\/h3>/g)].map((match) => match[1]),
    ['Hacker News', 'Reddit', 'Digg', 'X 热门新闻'],
  )
  assert.match(brief, /href="#hot-item-hot-hn-1"/)
  assert.match(brief, /class="keep-token">P-384</)
  assert.match(brief, /class="keep-token">2\.5</)
  const ranks = [...brief.matchAll(/class="n"[^>]*>([^<]*)</g)].map((match) => match[1].trim())
  assert.deepEqual(ranks.slice(0, 6), ['1', '2', '3', '1', '2', '3'])

  const cards = sliceBetween(html, 'class="stories"', 'class="colophon"')
  assert.match(cards, /id="hot-item-hot-hn-1"/)
  assert.match(cards, /一份可复现脚本，不比较跨平台热度。/)
  assert.match(cards, /class="heat hot-heat">820 分 · 297 评论</)
  assert.match(cards, /class="hot-community">r\/technology</)
  assert.match(cards, /class="heat hot-heat">≥1,284 赞 · ≥210 评</)
  assert.match(cards, /href="https:\/\/example\.com\/fixture\/reddit-router-thread"/)
  assert.match(cards, />讨论</)
  assert.match(cards, />原文</)
  assert.match(cards, /<time dateTime="2099-01-14T21:05:00\+08:00">1月14日<\/time>/)

  const hn2 = sliceBetween(cards, 'id="hot-item-hot-hn-2"', 'id="hot-item-hot-hn-3"')
  assert.equal(hn2.includes('class="body"'), false)
  assert.equal(hn2.includes('讨论'), false)
  assert.equal(hn2.includes('<time'), false)
  assert.match(hn2, /146 分 · 38 评论/)

  const xOnly = sliceBetween(cards, 'id="hot-item-hot-x-3"', '')
  assert.equal(xOnly.includes('class="body"'), false)
  assert.equal(xOnly.includes('hot-heat'), false)
  assert.equal(xOnly.includes('hot-community'), false)
  assert.equal(xOnly.includes('<time'), false)
  assert.equal(xOnly.includes('讨论'), false)
  assert.match(xOnly, />原文</)
})

test('platform order follows the issue, not the enum', () => {
  const issue = structuredClone(fixture)
  issue.hot_list.platforms.reverse()
  const html = htmlFor(issue, 'hot')
  const brief = sliceBetween(html, 'id="hot-brief-h"', 'class="stories"')
  assert.deepEqual(
    [...brief.matchAll(/<h3 id="hot-platform-\d+">([^<]*)<\/h3>/g)].map((match) => match[1]),
    ['X 热门新闻', 'Digg', 'Reddit', 'Hacker News'],
  )
})

test('a published issue without hot_list has no tab bar', () => {
  const html = htmlFor(published, 'hot')
  assert.equal(html.includes('role="tablist"'), false)
  assert.equal(html.includes('id="panel-hot"'), false)
  assert.equal(html.includes('id="tab-hot"'), false)
  assert.equal(html.includes('热门仓库'), false)
  assert.ok(html.includes('class="story"'))
  assert.ok(html.includes('class="brief"'))
})

test('hides the tab bar when hot_list is absent or empty', () => {
  const absent = structuredClone(fixture)
  delete absent.hot_list
  const absentHtml = htmlFor(absent, 'hot')
  assert.equal(absentHtml.includes('role="tablist"'), false)
  assert.equal(absentHtml.includes('id="panel-hot"'), false)
  assert.match(absentHtml, /id="item-fixture-tech-1"/)

  const emptied = structuredClone(fixture)
  for (const platform of emptied.hot_list.platforms) platform.items = []
  const emptyHtml = htmlFor(emptied, 'hot')
  assert.equal(emptyHtml.includes('role="tablist"'), false)
  assert.match(emptyHtml, /id="item-fixture-tech-1"/)
})

test('a repos hash with no repos data shows the recommend pane', () => {
  const html = htmlFor(fixture, 'repos')
  assert.equal(html.includes('id="tab-repos"'), false)
  assert.equal(html.includes('热门仓库'), false)
  assert.equal(html.includes('这一期还没有热门仓库'), false)
  assert.match(html, /id="tab-recommend"[^>]*aria-selected="true"/)
  assert.match(html, /id="item-fixture-tech-1"/)

  const publishedRepos = htmlFor(published, 'repos')
  assert.equal(publishedRepos.includes('role="tablist"'), false)
  assert.equal(publishedRepos.includes('热门仓库'), false)
  assert.match(publishedRepos, /class="story"/)
})

test('an issue with neither stories nor a hot list still shows the empty state', () => {
  const issue = structuredClone(fixture)
  delete issue.hot_list
  issue.sections[0].items = []
  const html = htmlFor(issue)
  assert.match(html, /本期没有条目/)
  assert.equal(html.includes('role="tablist"'), false)
  assert.equal(html.includes('class="brief"'), false)
})
