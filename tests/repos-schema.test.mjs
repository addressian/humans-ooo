import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { reposErrors } from '../scripts/check-repos.mjs'

const schema = JSON.parse(readFileSync(new URL('../data/schema/issue.v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
const validate = ajv.compile(schema)

const issue = JSON.parse(readFileSync(new URL('../data/issues/2026-12-09.json', import.meta.url), 'utf8'))
const daily = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-09.json', import.meta.url), 'utf8'))
const friday = JSON.parse(readFileSync(new URL('./fixtures/repos-2026-12-04.json', import.meta.url), 'utf8'))

function accept(value, label) {
  const ok = validate(value)
  assert.equal(ok, true, `${label}: ${ajv.errorsText(validate.errors)}`)
}

test('sample repos blocks validate inside an issue and stay optional', () => {
  const withDaily = structuredClone(issue)
  withDaily.repos = daily
  accept(withDaily, '2026-12-09')
  assert.deepEqual(reposErrors(withDaily), [])

  const withFriday = structuredClone(issue)
  withFriday.issue_id = '2026-12-04'
  withFriday.repos = friday
  accept(withFriday, '2026-12-04')
  assert.deepEqual(reposErrors(withFriday), [])

  const versionOne = structuredClone(withDaily)
  versionOne.schema_version = 1
  delete versionOne.editorial
  accept(versionOne, 'schema_version 1')

  const omitted = structuredClone(issue)
  delete omitted.repos
  assert.equal(omitted.repos, undefined)
  accept(omitted, 'omitted')
})

test('published repo items reject description_en, _meta, and unknown fields', () => {
  const extra = structuredClone(issue)
  extra.repos = structuredClone(daily)
  extra.repos.lists[0].items[0].description_en = 'English gloss'
  assert.equal(validate(extra), false)

  const meta = structuredClone(issue)
  meta.repos = structuredClone(daily)
  meta.repos._meta = { source: 'digest' }
  assert.equal(validate(meta), false)

  const unknown = structuredClone(issue)
  unknown.repos = structuredClone(daily)
  unknown.repos.lists[0].items[0].flag = true
  assert.equal(validate(unknown), false)
})
