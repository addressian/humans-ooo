import assert from 'node:assert/strict'
import test from 'node:test'
import { copyWarnings } from '../scripts/check-copy.mjs'
import { editorialErrors } from '../scripts/check-editorial.mjs'

function issue(stories, extra = {}) {
  const ids = stories.map((_, index) => `s${index}`)
  return {
    schema_version: 2,
    sections: [{ id: 'tech', items: ids.map((id) => ({ id, title: id, sources: [{ name: 'dev.to 文章' }] })) }],
    editorial: {
      titles: Object.fromEntries(stories.map(([title], index) => [ids[index], title])),
      briefs: Object.fromEntries(stories.map(([, brief], index) => [ids[index], brief])),
      ...extra,
    },
  }
}

const one = (title, brief = '最严重的一次输出乱码，还不报错。') => copyWarnings(issue([[title, brief]])).join('\n')

test('plain titles and briefs pass', () => {
  assert.equal(one('模型升级了，缓存却还在给旧模型的答案'), '')
  assert.equal(one('这款模型名称很长', '数字是发布方自己报的，自称第一。'), '')
})

test('source prefixes, raw tags, long titles, and reporting verbs are flagged', () => {
  assert.match(one('dev.to：7 个系统的缓存键缺少模型信息'), /来源「dev\.to」开头/)
  assert.match(one('【AI】新模型发布'), /【分类】/)
  assert.match(one('新模型发布（12-25）'), /日期/)
  assert.match(one('长'.repeat(37)), /37 字/)
  assert.match(one('Gem 称平台下线'), /转述/)
  assert.match(one('标题', '作者称最严重的一次输出乱码'), /看不出在说谁/)
  assert.match(one('标题', 'Gem 称集成当时中断'), /转述/)
  assert.match(one('标题', '标题'), /一样/)
})

test('too many colon titles are flagged once, and items off the page are ignored', () => {
  const stories = [['甲：一', '好'], ['乙：二', '好'], ['三', '好'], ['四', '好']]
  assert.deepEqual(copyWarnings(issue(stories)), ['2/4 条标题带冒号，超过四分之一'])
  assert.deepEqual(copyWarnings(issue(stories, { hidden: ['s0', 's1'] })), [])
  assert.deepEqual(copyWarnings(issue(stories, { scores: { s2: 1, s3: 1 } })), [])
})

test('editorial.top must point at items the page shows', () => {
  const stories = [['一', '好'], ['二', '好'], ['三', '好']]
  assert.deepEqual(editorialErrors(issue(stories, { top: ['s0'], scores: { s0: 1 } })), [])
  assert.match(editorialErrors(issue(stories, { top: ['nope'] })).join(), /nope/)
  assert.match(editorialErrors(issue(stories, { top: ['s1'], hidden: ['s1'] })).join(), /hidden/)
  assert.match(editorialErrors(issue(stories, { top: ['s2'], scores: { s0: 1 } })).join(), /没有分数/)
})
