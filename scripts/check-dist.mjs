import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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
  'favicon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  '404.html',
];

function distPath(url) {
  const clean = String(url).split('?')[0].split('#')[0];
  if (clean.startsWith('/humans-ooo/')) return clean.slice('/humans-ooo/'.length);
  if (clean.startsWith('/')) return clean.slice(1);
  return clean;
}

function pngInfo(rel) {
  const buf = readFileSync(join(dist, rel));
  if (buf.length < 26 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    fail(`${rel} 不是 PNG`);
    return null;
  }
  if (buf.subarray(12, 16).toString() !== 'IHDR') {
    fail(`${rel} 缺少 IHDR`);
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    colorType: buf[25],
  };
}

function expectOpaquePng(rel, width, height) {
  const info = pngInfo(rel);
  if (!info) return;
  if (info.width !== width || info.height !== height) {
    fail(`${rel} 尺寸是 ${info.width}x${info.height}，期望 ${width}x${height}`);
  }
  if (info.colorType !== 2) fail(`${rel} 含透明通道（color type ${info.colorType}）`);
}

for (const path of required) {
  if (!existsSync(join(dist, path))) fail(`缺少构建产物 ${path}`);
}

function expectLinkedIcons(page, label) {
  if (!page) return;
  const tags = page.match(/<link\b[^>]*>/g) ?? [];
  let count = 0;
  for (const tag of tags) {
    if (!/\brel="(?:shortcut icon|icon|apple-touch-icon)"/.test(tag)) continue;
    count += 1;
    const href = tag.match(/\bhref="([^"]+)"/);
    if (!href) {
      fail(`${label} 有图标 link 但没有 href`);
      continue;
    }
    const rel = distPath(href[1]);
    if (!rel || !existsSync(join(dist, rel))) fail(`${label} 图标不存在 ${href[1]}`);
  }
  if (count < 3) fail(`${label} 图标 link 只有 ${count} 个`);
}

function expectThemeColors(page, label) {
  if (!page) return;
  if (!page.includes('content="#faf7f2" media="(prefers-color-scheme: light)"')) {
    fail(`${label} 浅色 theme-color 不是顶栏 #faf7f2`);
  }
  if (!page.includes('content="#141210" media="(prefers-color-scheme: dark)"')) {
    fail(`${label} 深色 theme-color 不是顶栏 #141210`);
  }
}

function expectIco() {
  const buf = readFileSync(join(dist, 'favicon.ico'));
  if (buf.length < 22 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) {
    fail('favicon.ico 不是 ICO');
    return;
  }
  const count = buf.readUInt16LE(4);
  const widths = [];
  for (let i = 0; i < count; i += 1) widths.push(buf[6 + i * 16]);
  widths.sort((a, b) => a - b);
  if (widths.join(',') !== '16,32,48') fail(`favicon.ico 尺寸是 ${widths.join(',') || '空'}`);
}

const missing = read('404.html');
if (missing && !missing.includes('这个页面已被 AI 优化掉了。')) fail('404.html 缺少标题');
if (missing && !missing.includes('回到今天的日报')) fail('404.html 缺少回首页链接');
if (missing && !missing.includes('href="/humans-ooo/"')) fail('404.html 首页链接没有指向 /humans-ooo/');
expectLinkedIcons(missing, '404.html');
expectThemeColors(missing, '404.html');

const html = read('index.html');
if (html && !html.includes('人类续命指南')) fail('index.html 没有应用名');
if (html.includes('人类退休办')) fail('index.html 仍是旧应用名');
if (html.includes('/src/main.tsx')) fail('index.html 仍指向源码入口');
if (!html.includes('/humans-ooo/')) fail('index.html 没有 /humans-ooo/ 基路径');
expectLinkedIcons(html, 'index.html');
expectThemeColors(html, 'index.html');

if (existsSync(join(dist, 'favicon.ico'))) expectIco();
if (existsSync(join(dist, 'favicon.svg'))) {
  const svg = read('favicon.svg');
  if (!svg.includes('#17161C') || !svg.includes('#FF3D50')) fail('favicon.svg 颜色不对');
}
if (existsSync(join(dist, 'apple-touch-icon.png'))) expectOpaquePng('apple-touch-icon.png', 180, 180);
for (const [name, size] of [
  ['icons/icon-192.png', 192],
  ['icons/icon-512.png', 512],
  ['icons/icon-maskable-192.png', 192],
  ['icons/icon-maskable-512.png', 512],
]) {
  if (existsSync(join(dist, name))) expectOpaquePng(name, size, size);
}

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
  if (manifest.background_color !== '#17161C') {
    fail(`manifest.background_color 是 ${manifest.background_color}`);
  }
  if (manifest.theme_color !== '#faf7f2') fail(`manifest.theme_color 是 ${manifest.theme_color}`);
  const icons = manifest.icons ?? [];
  for (const icon of icons) {
    const rel = distPath(icon.src ?? '');
    if (!rel || !existsSync(join(dist, rel))) {
      fail(`manifest 图标不存在 ${icon.src}`);
      continue;
    }
    if (!rel.endsWith('.png')) continue;
    const info = pngInfo(rel);
    if (info && icon.sizes !== `${info.width}x${info.height}`) {
      fail(`manifest ${icon.src} 尺寸是 ${info.width}x${info.height}，声明 ${icon.sizes}`);
    }
  }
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
  if (worker.includes('data/latest.json') || worker.includes('data/issues/')) {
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

const banned = `${html}\n${manifestText}\n${worker}`;
if (/哈基米|hakiminews|hakimi-news/i.test(banned)) fail('构建产物里还有旧应用名');

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log('dist ok');
