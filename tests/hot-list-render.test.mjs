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

function htmlFor(issue) {
  return renderToStaticMarkup(createElement(IssueView, { issue, archive: false }))
}

function sliceBetween(html, startMarker, endMarker) {
  const start = html.indexOf(startMarker)
  const end = endMarker ? html.indexOf(endMarker, start + startMarker.length) : html.length
  assert.ok(start >= 0, startMarker)
  return html.slice(start, end === -1 ? html.length : end)
}

test('renders the hot list after the articles and before the footer', () => {
  const html = htmlFor(fixture)
  const storyAt = html.indexOf('id="item-fixture-tech-1"')
  const hotAt = html.indexOf('id="hot-list"')
  const footAt = html.indexOf('class="colophon"')
  assert.ok(storyAt >= 0 && hotAt > storyAt && footAt > hotAt)

  const brief = sliceBetween(html, 'class="brief"', 'class="stories"')
  assert.match(brief, /→/)
  assert.match(brief, /24 小时热榜/)
  assert.match(brief, /href="#hot-list"/)

  const hot = sliceBetween(html, 'id="hot-list"', 'class="colophon"')
  assert.match(hot, /<h2 id="hot-list-h">24 小时热榜<\/h2>/)
  assert.match(hot, /各平台按自己的热度分别排名/)
  assert.deepEqual(
    [...hot.matchAll(/<h3 id="hot-platform-\d+">([^<]*)<\/h3>/g)].map((match) => match[1]),
    ['Hacker News', 'Reddit', 'Digg', 'X 热门新闻'],
  )

  assert.match(hot, /href="https:\/\/example\.com\/fixture\/hn-bench"/)
  assert.match(hot, /一份可复现脚本，不比较跨平台热度。/)
  assert.match(hot, /820 分 · 297 评论/)
  assert.match(hot, /href="https:\/\/example\.com\/fixture\/hn-bench-talk"/)
  assert.match(hot, />讨论</)
  assert.match(hot, /<time dateTime="2099-01-14T21:05:00\+08:00">1月14日<\/time>/)
  assert.match(hot, /r\/technology/)
  assert.match(hot, /1\.2 万次浏览/)

  const hn2 = sliceBetween(hot, '测试样例：编辑器插件把评审意见收成一张清单', '测试样例：城市公交数据')
  assert.equal(hn2.includes('<time'), false)
  assert.equal(hn2.includes('讨论'), false)
  assert.equal(hn2.includes('hot-brief'), false)
  assert.match(hn2, /146 分 · 38 评论/)

  const xOnly = sliceBetween(hot, '测试样例：社区电台把今晚的节目单提前发了出来', '')
  assert.equal(xOnly.includes('hot-brief'), false)
  assert.equal(xOnly.includes('hot-meta'), false)
  assert.equal(xOnly.includes('<time'), false)
  assert.equal(xOnly.includes('讨论'), false)

  const xGroup = sliceBetween(hot, 'X 热门新闻', '')
  assert.equal(xGroup.includes('分 ·'), false)
})

test('platform order follows the issue, not the enum', () => {
  const issue = structuredClone(fixture)
  issue.hot_list.platforms.reverse()
  const html = htmlFor(issue)
  const hot = sliceBetween(html, 'id="hot-list"', 'class="colophon"')
  assert.deepEqual(
    [...hot.matchAll(/<h3 id="hot-platform-\d+">([^<]*)<\/h3>/g)].map((match) => match[1]),
    ['X 热门新闻', 'Digg', 'Reddit', 'Hacker News'],
  )
})

test('a published issue without hot_list does not render the section or the brief link', () => {
  const html = htmlFor(published)
  assert.equal(html.includes('id="hot-list"'), false)
  assert.equal(html.includes('24 小时热榜'), false)
  assert.equal(html.includes('href="#hot-list"'), false)
  assert.equal(html.includes('本期没有条目'), false)
  assert.ok(html.includes('class="story"'))
  assert.ok(html.includes('class="brief"'))
})

test('hides the section when hot_list is absent or has no visible items', () => {
  const absent = structuredClone(fixture)
  delete absent.hot_list
  const absentHtml = htmlFor(absent)
  assert.equal(absentHtml.includes('24 小时热榜'), false)
  assert.equal(absentHtml.includes('id="hot-list"'), false)
  assert.match(absentHtml, /id="item-fixture-tech-1"/)

  const emptied = structuredClone(fixture)
  for (const platform of emptied.hot_list.platforms) platform.items = []
  const emptyHtml = htmlFor(emptied)
  assert.equal(emptyHtml.includes('24 小时热榜'), false)
  assert.equal(emptyHtml.includes('id="hot-list"'), false)

  const storiesGone = structuredClone(fixture)
  storiesGone.sections[0].items = []
  const onlyHot = htmlFor(storiesGone)
  assert.equal(onlyHot.includes('本期没有条目'), false)
  assert.match(onlyHot, /href="#hot-list"/)
  assert.match(onlyHot, /id="hot-list"/)
  assert.equal(onlyHot.includes('class="story"'), false)
})

test('an issue with neither stories nor a hot list still shows the empty state', () => {
  const issue = structuredClone(fixture)
  delete issue.hot_list
  issue.sections[0].items = []
  const html = htmlFor(issue)
  assert.match(html, /本期没有条目/)
  assert.equal(html.includes('24 小时热榜'), false)
  assert.equal(html.includes('class="brief"'), false)
})
