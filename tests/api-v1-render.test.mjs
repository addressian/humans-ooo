import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const issue = JSON.parse(readFileSync(new URL('../data/issues/2026-12-10.json', import.meta.url), 'utf8'))
const legacyIssue = JSON.parse(readFileSync(new URL('../data/issues/2026-12-06.json', import.meta.url), 'utf8'))

const server = await createServer({
  configFile: false,
  root: new URL('..', import.meta.url).pathname,
  plugins: [react()],
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})

let IssueView
let toApiIssue
let repoDomId
try {
  const view = await server.ssrLoadModule('/src/components/IssueView.tsx')
  const api = await server.ssrLoadModule('/src/data/apiV1.ts')
  const repos = await server.ssrLoadModule('/src/data/repos.ts')
  IssueView = view.IssueView
  toApiIssue = api.toApiIssue
  repoDomId = repos.repoDomId
} catch (error) {
  await server.close()
  throw error
}

test.after(async () => {
  await server.close()
})

function htmlFor(value, tab) {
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

function domIds(html, pattern) {
  return [...html.matchAll(pattern)].map((match) => match[1])
}

test('the rendered 2026-12-10 page lists every api story once, and hot items and repos in api order', () => {
  const api = toApiIssue(issue)
  const recommend = htmlFor(issue, 'recommend')
  const shown = domIds(recommend, /id="item-([^"]+)"/g)
  assert.deepEqual(shown.toSorted(), api.stories.map((story) => story.id).toSorted())
  assert.deepEqual(shown.slice(0, 3), api.stories.slice(0, 3).map((story) => story.id))
  assert.equal(recommend.includes(api.stories[0].title), true)
  assert.equal(recommend.includes('id="tab-hot"'), true)
  assert.equal(recommend.includes('id="tab-repos"'), true)

  const hot = htmlFor(issue, 'hot')
  assert.deepEqual(
    domIds(hot, /id="hot-item-([^"]+)"/g),
    api.hot.platforms.flatMap((platform) => platform.items.map((item) => item.id)),
  )

  const reposHtml = htmlFor(issue, 'repos')
  assert.deepEqual(
    domIds(reposHtml, /id="(repo-[^"]+)"/g),
    api.repos.lists.flatMap((list) => list.items.map((item) => repoDomId(item.full_name))),
  )
  assert.equal(reposHtml.includes('src="https://github.com/magnitudedev.png"'), true)
})

test('the rendered 2026-12-06 page shows every api story once and keeps the legacy issue', () => {
  const api = toApiIssue(legacyIssue)
  const recommend = htmlFor(legacyIssue, 'recommend')
  assert.equal(api.legacy_layout, true)
  assert.equal(api.hot, null)
  assert.equal(api.repos, null)
  assert.deepEqual(
    domIds(recommend, /id="item-([^"]+)"/g).toSorted(),
    api.stories.map((story) => story.id).toSorted(),
  )
  assert.equal(recommend.includes('id="item-2026-12-06-tech-1"'), false)
  assert.equal(recommend.includes('id="tab-hot"'), false)
  assert.equal(recommend.includes('id="tab-repos"'), false)
  assert.equal(api.stories.at(-1).id, '2026-12-06-antigravity-4')
})
