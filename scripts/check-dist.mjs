import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const dist = join(process.cwd(), 'dist');
const errors = [];

function fail(message) {
  errors.push(message);
}

function read(path) {
  const full = join(dist, path);
  if (!existsSync(full)) {
    fail(`缺少构建产物 ${path}`);
    return '';
  }
  return readFileSync(full, 'utf8');
}

const required = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'data/latest.json',
  'data/index.json',
  'data/issues/2026-12-06.json',
  'data/schema/issue.v1.json',
  'data/schema/index.v1.json',
  'data/schema/api.issue.v1.json',
  'data/schema/api.index.v1.json',
  'data/api/v1/index.json',
  'data/api/v1/latest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  '404.html',
];

for (const path of required) {
  if (!existsSync(join(dist, path))) fail(`缺少构建产物 ${path}`);
}

const missing = read('404.html');
if (missing && !missing.includes('这个页面已被 AI 优化掉了。')) fail('404.html 缺少标题');
if (missing && !missing.includes('回到今天的日报')) fail('404.html 缺少回首页链接');
if (missing && !missing.includes('href="/humans-ooo/"')) fail('404.html 首页链接没有指向 /humans-ooo/');

const html = read('index.html');
if (html && !html.includes('人类续命指南')) fail('index.html 没有应用名');
if (html.includes('人类退休办')) fail('index.html 仍是旧应用名');
if (html.includes('/src/main.tsx')) fail('index.html 仍指向源码入口');
if (!html.includes('/humans-ooo/')) fail('index.html 没有 /humans-ooo/ 基路径');

const manifestText = read('manifest.webmanifest');
if (manifestText) {
  const manifest = JSON.parse(manifestText);
  if (manifest.name !== '人类续命指南') fail(`manifest.name 是 ${manifest.name}`);
  if (manifest.short_name !== '续命指南') fail(`manifest.short_name 是 ${manifest.short_name}`);
  if (manifestText.includes('人类退休办')) fail('manifest 仍是旧应用名');
  if (manifest.display !== 'standalone') fail('manifest.display 不是 standalone');
  if (manifest.start_url !== '/humans-ooo/' && manifest.start_url !== '/humans-ooo/index.html') {
    fail(`manifest.start_url 是 ${manifest.start_url}`);
  }
  if (manifest.scope !== '/humans-ooo/') fail(`manifest.scope 是 ${manifest.scope}`);
  const icons = manifest.icons ?? [];
  const has = (size, purpose) =>
    icons.some((icon) => icon.sizes === size && String(icon.purpose ?? '').includes(purpose));
  if (!has('192x192', 'any')) fail('缺少 192 any 图标');
  if (!has('512x512', 'any')) fail('缺少 512 any 图标');
  if (!has('192x192', 'maskable')) fail('缺少 192 maskable 图标');
  if (!has('512x512', 'maskable')) fail('缺少 512 maskable 图标');
  const oldName = /哈基米|hakimi/i.test(manifestText);
  if (oldName) fail('manifest 里还有旧应用名');
}

const worker = read('sw.js');
if (worker) {
  if (!worker.includes('renleituixiuban-data')) fail('service worker 没有数据缓存 renleituixiuban-data');
  if (!/NetworkFirst|networkFirst/.test(worker)) fail('service worker 没有 NetworkFirst 数据策略');
  if (!/precacheAndRoute|precache/.test(worker)) fail('service worker 没有预缓存应用资源');
  if (!worker.includes('skipWaiting')) fail('service worker 没有 skipWaiting');
  if (!worker.includes('clientsClaim')) fail('service worker 没有 clientsClaim');
  if (!worker.includes('cleanupOutdatedCaches')) fail('service worker 没有 cleanupOutdatedCaches');
  if (!/networkTimeoutSeconds:\s*3\b/.test(worker)) fail('数据 JSON 的网络超时不是 3 秒');
  if (!worker.includes('sw-reload.js')) fail('service worker 没有在更新后刷新已打开的页面');
  if (!existsSync(join(dist, 'sw-reload.js'))) fail('缺少 sw-reload.js');
  if (worker.includes('data/latest.json') || worker.includes('data/issues/') || worker.includes('data/api/')) {
    fail('数据 JSON 被打进了预缓存，刷新看不到新的一期');
  }
}

const scriptMatch = html.match(/\/assets\/(index-[^"]+\.js)/);
if (!scriptMatch) fail('index.html 没有应用脚本');
else {
  const appJs = read(`assets/${scriptMatch[1]}`);
  if (appJs && !appJs.includes('updateViaCache')) fail('应用没有用 updateViaCache 注册 service worker');
  if (appJs && !appJs.includes('visibilitychange')) fail('应用没有在回到前台时检查 service worker 更新');
  if (appJs && !appJs.includes('controllerchange')) fail('应用没有在新 service worker 接管时刷新');
}

function readJson(path) {
  const text = read(path);
  if (!text) return null;
  try {
    return { text, value: JSON.parse(text) };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`${path} 不是 JSON：${detail}`);
    return null;
  }
}

function schemaFail(label, validate) {
  const detail = validate.errors?.map((error) => `${error.instancePath || '/'} ${error.message}`).join('; ');
  fail(`${label} 不符合 schema${detail ? `：${detail}` : ''}`);
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const issueSchema = readJson('data/schema/api.issue.v1.json');
const indexSchema = readJson('data/schema/api.index.v1.json');
const archive = readJson('data/index.json');
const apiIndexFile = readJson('data/api/v1/index.json');
const apiLatestFile = readJson('data/api/v1/latest.json');

if (issueSchema && indexSchema && archive && apiIndexFile && apiLatestFile) {
  const validateIssue = ajv.compile(issueSchema.value);
  const validateIndex = ajv.compile(indexSchema.value);
  if (!validateIndex(apiIndexFile.value)) schemaFail('data/api/v1/index.json', validateIndex);
  if (!validateIssue(apiLatestFile.value)) schemaFail('data/api/v1/latest.json', validateIssue);

  const apiIndex = apiIndexFile.value;
  const archiveIds = (archive.value?.issues ?? []).map((entry) => entry.issue_id);
  const apiIds = (apiIndex.issues ?? []).map((entry) => entry.issue_id);
  if (apiIndex.api_version !== 1) fail(`api index api_version 是 ${apiIndex.api_version}`);
  if (apiIndex.latest !== apiLatestFile.value?.issue_id) {
    fail(`api index.latest 是 ${apiIndex.latest}，latest.json 是 ${apiLatestFile.value?.issue_id}`);
  }
  if (archiveIds.length !== apiIds.length || archiveIds.some((id) => !apiIds.includes(id))) {
    fail(`api 目录和 data/index.json 的期次不一致：${archiveIds.join(', ')} / ${apiIds.join(', ')}`);
  }

  const issueDir = join(dist, 'data/api/v1/issues');
  const issueNames = existsSync(issueDir) ? readdirSync(issueDir).filter((name) => name.endsWith('.json')).sort() : [];
  if (issueNames.length !== archiveIds.length) {
    fail(`api/v1/issues 有 ${issueNames.length} 个文件，归档有 ${archiveIds.length} 期`);
  }

  for (const issueId of archiveIds) {
    const path = `data/api/v1/issues/${issueId}.json`;
    const file = readJson(path);
    if (!file) continue;
    if (!validateIssue(file.value)) schemaFail(path, validateIssue);
    if (file.value.api_version !== 1) fail(`${path} api_version 是 ${file.value.api_version}`);
    if (file.value.issue_id !== issueId) fail(`${path} 的 issue_id 是 ${file.value.issue_id}`);
    if (!Object.hasOwn(file.value, 'hot') || !Object.hasOwn(file.value, 'repos')) {
      fail(`${path} 缺少 hot 或 repos`);
    }
    const listed = apiIndex.issues?.find((entry) => entry.issue_id === issueId);
    if (!listed) fail(`api index 没有 ${issueId}`);
    else if (listed.path !== `issues/${issueId}.json`) fail(`api index ${issueId} 的 path 是 ${listed.path}`);
    if (issueId === apiIndex.latest && file.text !== apiLatestFile.text) {
      fail('data/api/v1/latest.json 必须和对应的 issues/<date>.json 逐字节一致');
    }
  }

  const legacy = readJson('data/api/v1/issues/2026-12-06.json');
  if (legacy && legacy.value.legacy_layout !== true) fail('2026-12-06 的 legacy_layout 应该是 true');
}

const banned = `${html}\n${manifestText}\n${worker}`;
if (/哈基米|hakiminews|hakimi-news/i.test(banned)) fail('构建产物里还有旧应用名');

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log('dist ok');
