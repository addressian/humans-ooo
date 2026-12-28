import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { copyWarnings } from './check-copy.mjs';
import { editorialErrors } from './check-editorial.mjs';
import { hotListErrors } from './check-hot-list.mjs';
import { reposErrors, reposWarnings } from './check-repos.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data');
const errors = [];

function fail(message) {
  errors.push(message);
}

function readJson(path) {
  const text = readFileSync(path, 'utf8');
  try {
    return { text, value: JSON.parse(text) };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`${path}: ${detail}`);
    return null;
  }
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);

const issueSchema = readJson(join(dataDir, 'schema/issue.v1.json'));
const indexSchema = readJson(join(dataDir, 'schema/index.v1.json'));
if (!issueSchema || !indexSchema) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const validateIssue = ajv.compile(issueSchema.value);
const validateIndex = ajv.compile(indexSchema.value);

function schemaErrors(label, validate) {
  const detail = validate.errors?.map((error) => `${error.instancePath || '/'} ${error.message}`).join('; ');
  fail(`${label} 不符合 schema${detail ? `：${detail}` : ''}`);
}

const issueDir = join(dataDir, 'issues');
const issueNames = readdirSync(issueDir).filter((name) => name.endsWith('.json')).sort();
if (issueNames.length === 0) fail('data/issues/ 里没有期次文件');

const issues = new Map();
for (const name of issueNames) {
  const parsed = readJson(join(issueDir, name));
  if (!parsed) continue;
  if (!validateIssue(parsed.value)) schemaErrors(`data/issues/${name}`, validateIssue);
  const issue = parsed.value;
  if (issue && typeof issue === 'object' && name !== `${issue.issue_id}.json`) {
    fail(`data/issues/${name} 的文件名和 issue_id 不一致`);
  }
  if (issue && typeof issue === 'object') {
    for (const message of editorialErrors(issue)) fail(`data/issues/${name} ${message}`);
    for (const message of hotListErrors(issue)) fail(`data/issues/${name} ${message}`);
    for (const message of reposErrors(issue)) fail(`data/issues/${name} ${message}`);
    for (const message of reposWarnings(issue)) console.warn(`data/issues/${name} ${message}`);
    const seenIds = new Set();
    const seenSections = new Set();
    for (const section of issue.sections ?? []) {
      if (seenSections.has(section.id)) fail(`${name} 栏目 id 重复：${section.id}`);
      seenSections.add(section.id);
      section.items?.forEach((item, index) => {
        if (item.rank !== index + 1) {
          fail(`${name} / ${section.id} 的 rank 应该是从 1 连续编号，第 ${index + 1} 条是 ${item.rank}`);
        }
        if (seenIds.has(item.id)) fail(`${name} 条目 id 重复：${item.id}`);
        seenIds.add(item.id);
        const urls = new Set();
        for (const source of item.sources ?? []) {
          if (urls.has(source.url)) fail(`${name} 条目 ${item.id} 的来源 URL 重复`);
          urls.add(source.url);
        }
      });
    }
    issues.set(issue.issue_id, parsed.text);
  }
}

const latest = readJson(join(dataDir, 'latest.json'));
if (latest) {
  if (!validateIssue(latest.value)) schemaErrors('data/latest.json', validateIssue);
  const issueId = latest.value?.issue_id;
  const canonical = issues.get(issueId);
  if (!canonical) fail(`data/latest.json 指向的 ${issueId} 不在 data/issues/`);
  else if (canonical !== latest.text) fail('data/latest.json 必须和对应的 data/issues/<issue_id>.json 完全一致');
  // 只提醒最新一期：旧期次不回写，每次都列出来只会淹没新问题。
  for (const message of copyWarnings(latest.value)) console.warn(`文案提醒 ${message}`);
}

const index = readJson(join(dataDir, 'index.json'));
if (index) {
  if (!validateIndex(index.value)) schemaErrors('data/index.json', validateIndex);
  const seen = new Set();
  for (const entry of index.value?.issues ?? []) {
    if (seen.has(entry.issue_id)) fail(`index 里 issue_id 重复：${entry.issue_id}`);
    seen.add(entry.issue_id);
    if (entry.path !== `issues/${entry.issue_id}.json`) {
      fail(`index ${entry.issue_id} 的 path 应该是 issues/${entry.issue_id}.json`);
    }
    const file = readJson(join(dataDir, entry.path));
    if (!file) continue;
    if (file.value?.issue_id !== entry.issue_id) fail(`index path 和 issue_id 对不上：${entry.issue_id}`);
    if (file.value?.generated_at !== entry.generated_at) {
      fail(`index ${entry.issue_id} 的 generated_at 和期次文件不一致`);
    }
    if (entry.title !== file.value?.title) fail(`index ${entry.issue_id} 的 title 和期次文件不一致`);
    if (entry.timezone && entry.timezone !== file.value?.timezone) {
      fail(`index ${entry.issue_id} 的 timezone 和期次文件不一致`);
    }
    if (entry.sections) {
      const actual = file.value?.sections ?? [];
      if (entry.sections.length !== actual.length) {
        fail(`index ${entry.issue_id} 的栏目数量和期次文件不一致`);
      }
      entry.sections.forEach((section, position) => {
        const fromIssue = actual[position];
        if (!fromIssue || section.id !== fromIssue.id || section.title !== fromIssue.title) {
          fail(`index ${entry.issue_id} 的栏目顺序或标题和期次文件不一致`);
        }
        if (fromIssue && section.item_count !== fromIssue.items.length) {
          fail(`index ${entry.issue_id} / ${section.id} 的 item_count 应为 ${fromIssue?.items.length}`);
        }
      });
    }
  }
  if (latest?.value?.issue_id && !seen.has(latest.value.issue_id)) {
    fail('index 没有收录 latest.json 对应的一期');
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`data ok: ${issues.size} issue(s)`);
