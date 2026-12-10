import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const issue = JSON.parse(readFileSync(new URL('../data/issues/2026-12-09.json', import.meta.url), 'utf8'))
const daily = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-09.json', import.meta.url), 'utf8'))
const friday = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-04.json', import.meta.url), 'utf8'))

const server = await createServer({
  configFile: false,
  root: new URL('..', import.meta.url).pathname,
  plugins: [react()],
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})

let IssueView
let RepoList
try {
  const issueView = await server.ssrLoadModule('/src/components/IssueView.tsx')
  const repoList = await server.ssrLoadModule('/src/components/RepoList.tsx')
  IssueView = issueView.IssueView
  RepoList = repoList.RepoList
} catch (error) {
  await server.close()
  throw error
}

test.after(async () => {
  await server.close()
})

function htmlFor(value, tab = 'repos') {
  return renderToStaticMarkup(
    createElement(IssueView, {
      issue: value,
      archive: false,
      tab,
      recommendHref: '#/',
      hotHref: '#hot',
      reposHref: '#repos',
    }),
  )
}

test('the repos tab renders the daily sample and hides itself when repos is absent', () => {
  const withRepos = structuredClone(issue)
  withRepos.repos = daily
  const html = htmlFor(withRepos, 'repos')
  assert.match(html, /id="tab-repos"[^>]*aria-selected="true"/)
  assert.match(html, /id="tab-recommend"[^>]*aria-selected="false"/)
  assert.match(html, /id="tab-hot"[^>]*aria-selected="false"/)
  assert.match(html, />热门仓库</)
  assert.equal(html.includes('class="periods"'), false)
  assert.equal(html.includes('今日榜'), false)
  assert.equal(html.includes('12月9日（周三）'), false)
  assert.equal(html.includes('沿用'), false)
  assert.match(html, /GitHub Trending/)
  assert.match(html, /· 今日 · 10 个/)
  assert.match(html, /OSS Today/)
  assert.equal(html.includes('24 小时'), false)
  assert.equal(html.includes('当日榜'), false)
  assert.match(html, /GitTrend/)
  assert.match(html, /· 12月7日榜 · 3 个/)
  assert.match(html, /已过期/)
  assert.match(html, /12月7日，不是今天的榜/)
  assert.match(html, /href="https:\/\/github\.com\/ChromeDevTools\/chrome-devtools-mcp"/)
  assert.match(html, /src="https:\/\/github\.com\/ChromeDevTools\.png"/)
  assert.match(html, /★ 62,251/)
  assert.match(html, /\+398/)
  assert.equal(html.includes('+398 今日'), false)
  assert.match(html, /★ ≈166\.4k/)
  assert.match(html, /\+≈3\.3k/)
  assert.equal(html.includes('≈+'), false)
  assert.match(html, /也上榜/)
  assert.match(html, /GitTrend #8 · 12月7日榜/)
  assert.equal(html.includes('来源未标注'), false)
  assert.match(html, /class="repo-foot"/)
  assert.match(html, /各来源前 10 名/)
  assert.match(html, /README 简述：/)
  assert.match(html, /class="rd"[^>]*>[\s\S]*面向编程智能体的 Chrome DevTools。/)

  const bareIssue = structuredClone(issue)
  delete bareIssue.repos
  const bare = htmlFor(bareIssue, 'recommend')
  assert.equal(bare.includes('id="tab-repos"'), false)
  assert.equal(bare.includes('热门仓库'), false)
  assert.match(bare, /id="tab-hot"/)
})

test('weekly and monthly switchers and a carried-over date stay in the pane', () => {
  const withFriday = structuredClone(issue)
  withFriday.issue_id = '2026-12-06'
  withFriday.repos = structuredClone(friday)
  withFriday.repos.carried_over = true
  const html = renderToStaticMarkup(
    createElement(RepoList, { repos: withFriday.repos, issueId: withFriday.issue_id, initialPeriod: 'weekly' }),
  )
  assert.match(html, /aria-label="榜单周期"/)
  assert.match(html, /aria-pressed="false"/)
  assert.match(html, /aria-pressed="true"/)
  assert.match(html, />\s*今日\s*</)
  assert.match(html, />\s*本周\s*</)
  assert.equal(html.includes('本月'), false)
  assert.equal(html.includes('本周榜'), false)
  assert.equal(html.includes('12月4日（周五）'), false)
  assert.equal(html.includes('沿用'), false)
  assert.match(html, /backnotprop\/plannotator/)
  assert.match(html, /\+1,153/)
  assert.equal(html.includes('+1,153 本周'), false)
  assert.equal(html.includes('cursor/plugins'), false)
})
