import assert from 'node:assert/strict'
import test from 'node:test'
import { headerDate } from '../src/format.ts'

test('header date uses the issue day and a Chinese month name', () => {
  assert.deepEqual(headerDate('2026-12-07'), { day: '7', month: '十二月', label: '2026年12月7日' })
  assert.deepEqual(headerDate('2099-01-15'), { day: '15', month: '一月', label: '2099年1月15日' })
  assert.deepEqual(
    ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
    Array.from({ length: 12 }, (_, index) => headerDate(`2026-${String(index + 1).padStart(2, '0')}-01`)?.month),
  )
  assert.equal(headerDate('not-a-date'), null)
  assert.equal(headerDate('2026-13-01'), null)
})
