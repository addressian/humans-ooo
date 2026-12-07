import assert from 'node:assert/strict'
import test from 'node:test'
import { hotTitleParts, visibleHotPlatforms } from '../src/data/hotList.ts'
import type { HotList } from '../src/data/types.ts'

const hot: HotList = {
  window_hours: 24,
  generated_at: '2099-01-15T09:40:00+08:00',
  platforms: [
    {
      platform: 'x',
      label: 'X 热门新闻',
      items: [
        { id: 'hot-x-1', rank: 1, title: '有标题', url: 'https://example.com/a' },
        { id: 'hot-x-2', rank: 2, title: '', url: 'https://example.com/b' },
      ],
    },
    { platform: 'digg', label: 'Digg', items: [] },
    {
      platform: 'reddit',
      label: 'Reddit',
      items: [{ id: 'hot-reddit-1', rank: 1, title: '第二条平台', url: 'https://example.com/c' }],
    },
  ],
}

test('visible platforms keep the published order and drop empty groups', () => {
  assert.deepEqual(
    visibleHotPlatforms(hot).map((platform) => platform.platform),
    ['x', 'reddit'],
  )
  assert.deepEqual(
    visibleHotPlatforms(hot)[0]?.items.map((item) => item.id),
    ['hot-x-1'],
  )
  assert.deepEqual(visibleHotPlatforms(undefined), [])
  assert.deepEqual(visibleHotPlatforms({ ...hot, platforms: [] }), [])
})

test('latin number tokens in hot titles stay in one piece', () => {
  assert.deepEqual(hotTitleParts('默认密钥改成 ECDSA P-384，全程约 2.5 小时'), [
    { text: '默认密钥改成 ECDSA ', keep: false },
    { text: 'P-384', keep: true },
    { text: '，全程约 ', keep: false },
    { text: '2.5', keep: true },
    { text: ' 小时', keep: false },
  ])
})
