# 人类续命指南

每天一篇的中文科技简报。这一期是可安装的 PWA，同时给以后的 Android TWA 当网页端。页面由 GitHub Pages 挂在 [https://addressian.github.io/humans-ooo/](https://addressian.github.io/humans-ooo/)，所以 Vite 的 `base` 固定为 `/humans-ooo/`。

## 上线前必须手动改的设置

仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。

只把工作流推上去不会自动打开 Pages。`GITHUB_TOKEN` 也不能替你改这个开关。选好之后，推到 `main` 才会部署。合并前的 PR 不会上线。

## 架构

阅读器是 Vite + React + TypeScript，用 `vite-plugin-pwa` 生成 manifest 和 service worker。

所有读数据都走 `DataSource`：

- `loadLatest()` 读最新一期
- `loadIssue(issueId)` 读某一期
- `loadIndex()` 读往期目录

现在的实现是 `StaticJsonDataSource`，请求 `./data/*.json`。以后接 Firestore，只要再写一个实现，界面不用改。

Service worker：

- `data/**/*.json` 走 **network-first**（缓存名 `renleituixiuban-data`）。刷新会先要网络上的新一期，失败才用缓存。
- 应用外壳（HTML、JS、CSS、图标）由 Workbox **预缓存**，按 cache-first 提供。数据 JSON 不进预缓存，否则要等新的 service worker 才会看到新一期。

另外，最近一次成功打开的一期和目录会写进 `localStorage`（键名以 `renleituixiuban.` 开头）。网络和 service worker 都没有副本时，仍能打开上次那一期。

深色模式只跟随系统（`prefers-color-scheme`），没有手动开关。

路由用 hash，因为项目站点不会把未知路径回落到 `index.html`：

- `#/` 最新一期（推荐）
- `#hot` 最新一期的热榜
- `#repos` 最新一期的热门仓库
- `#/history` 往期
- `#/issues/2026-12-06` 指定一期
- `#/issues/2026-12-06/hot` 指定一期的热榜
- `#/issues/2026-12-06/repos` 指定一期的热门仓库

顶栏左侧是这一期的日和中文月份（例如 7 / 十二月），点日期打开往期；点站名回到当前这一期。数据还没到时，日期那一格留空，站名不挪位。看往期里的某一期时，顶栏用那一期的日期。没有 `hot_list` 也没有 `repos` 时，正文和以前一样：上面是「速览」（每条一行，用 `briefs`，没有就用标题），下面按同一顺序逐条展开，不显示标签。有 `hot_list` 时，正文最上面是「推荐」和「热榜」，选中的下面有一条短下划线。这一期有 `repos` 时再多一个「热门仓库」。没有 `repos` 就不显示这个标签，也不拿别的期次来填：周末的榜由发布器写进当期（`carried_over`），阅读器不再另找。直接打开 `#repos` 而这一期没有榜时，地址改回推荐。推荐就是原来的速览和正文。热榜也是先速览、再正文：速览按平台分组，名次在每个平台里从 1 重新数；正文每条是一张卡片。热门仓库按来源分组，同一仓库只出现一次，其他来源的名次写在卡片下面。有周榜或月榜时，标签下面有「今日 / 本周 / 本月」，选中状态只留在页面里，不写进地址。选中的标签写在地址哈希里，刷新还停在这一页。只有 `repos`、没有 `hot_list` 时不显示热榜标签。`editorial.scores` 里至少有一条分数时，只显示有分数且不在 `hidden` 里的条目，按分数从高到低排，同分保持 sections 原顺序；没分数的不显示。`scores` 缺省或为空时，显示全部非 `hidden` 条目，按 sections 原顺序。没有 `editorial` 的旧期次同样按原顺序。阅读器不要求固定栏目，只有一栏（例如科技动态）也能打开。页面上的日期只写月日。触控在页面顶部下拉会刷新，并绕过缓存重新请求 JSON。顶栏右侧是「更多」，没有单独的往期按钮，也没有刷新按钮。来源链接用新窗口打开。

## 数据契约

`data/schema/issue.v1.json` 是一期的 JSON Schema（draft 2020-12）。`data/schema/index.v1.json` 是往期目录。

一期必填：

| 字段 | 含义 |
| --- | --- |
| `schema_version` | `1` 或 `2`。带 `editorial` 时必须是 `2` |
| `issue_id` | 日期，`YYYY-MM-DD` |
| `generated_at` | 生成时间，ISO 8601，必须带数字时区偏移 |
| `timezone` | IANA 时区，例如 `Asia/Shanghai` |
| `window` | `{ start, end }`，可选 `label` |
| `sections[]` | `{ id, title, items[] }` |

条目必填：`id`、`rank`、`title`、`summary`、`tags[]`、`heat{label, score}`、`sources[{name, url}]`、`published_at`。

已经在用、但不是必填的字段：`title`、`lead`、`coverage`、`limitations`，以及栏目上的 `note`、`footer`、`window`。目录条目还可以带 `timezone` 和 `sections[{id, title, item_count}]`。

字段只能加、不能删，也不能改已有字段的含义。要加字段时，改 `data/schema/issue.v1.json`（这份 schema 同时接受 `schema_version` 1 和 2），把新字段做成可选；不要从 `required` 里拿掉旧字段，也不要改掉旧字段的类型。未知字段阅读器会忽略；schema 用 `additionalProperties: false`，所以新字段要先写进 schema，`npm run validate` 才会过。

`schema_version` 2 可以带可选的 `editorial`：`titles` / `summaries` / `notes` / `tags` / `briefs` 按条目 id 覆盖原文，`scores` 是排序用的非负分数，`hidden` 是不显示的条目，`flags` 是续命指数的计分输入，`observation` 是碳基生物观察笔记，`coverage_short` / `limits_short` 是页脚简版说明。引用的 id 必须存在；`hidden` 不能重复；`briefs` 是一句话。这些交叉引用由 `scripts/validate-data.mjs` 检查。`schema_version` 1 不能带 `editorial`。没有 `editorial` 的旧期次仍按原顺序阅读，不必回写。

`schema_version` 1 和 2 都可以带可选的 `hot_list`（24 小时热榜）。它不是栏目，也不进 `editorial` 的 hidden / flags / notes。`window_hours` 固定为 24，`generated_at` 带数字时区偏移，`platforms` 按给出的顺序展示。每个平台的 `platform` 只能是 `hackernews`、`reddit`、`digg`、`x` 之一，同一期不重复；`label` 是显示名（X 用「X 热门新闻」）；`items` 为 3 到 8 条，没有条目的平台不要写，一个平台都没有就整段省略 `hot_list`。条目 `id` 匹配 `hot-[a-z]+-数字`，在整期（含栏目条目）里唯一；`rank` 只在该平台内从 1 连续编号。`title` 和 `https` 的 `url` 必填。`brief` 可选，最多 40 字。`discussion_url` 可选，也必须是 `https`。`heat`、`community`、`published_at` 可选；X 不写 `heat`。各平台只按自己的热度排，阅读器不把分数放在一起比。这些交叉规则在 `scripts/check-hot-list.mjs`，由 `scripts/validate-data.mjs` 调用。没有 `hot_list` 的旧期次照旧校验、照旧显示。

`schema_version` 1 和 2 都可以带可选的 `repos`（GitHub 热门仓库）。它和 `hot_list` 一样不是栏目，也不进 `editorial`。`as_of` 是榜单所属的工作日；`carried_over` 为真时表示这一期沿用更早的工作日（例如周末沿用周五），并且必须等于 `as_of != issue_id`。`lists` 按 `daily`、`weekly`、`monthly` 排列，最多三个。`weekly` 只出现在该周最后一个工作日，`monthly` 只出现在该月最后一个工作日。每个来源的 `status` 为 `failed` 时没有条目。`stale` 为真时，页面用来源自己的 `list_date`，不把它当成当天的榜。同一周期里 `full_name` 不重复；`url` 等于 `https://github.com/` 加上 `full_name`；`home_source` 必须是该仓库某条 `entries` 的来源，并且有未过期来源时不能选过期的。`rank` 在 1 到 10，同一来源内不重复。简介是发布前留下的中文 `description`，最多 240 字；`description_en` 和 `_meta` 不进已发布的 JSON。头像不进 JSON，阅读器用 `https://github.com/{owner}.png`，加载失败时留占位块。这些交叉规则在 `scripts/check-repos.mjs`。简介没有汉字，或仓库名、简介里出现不合适的词，只警告、不让校验失败，阅读器照样显示。没有 `repos` 的旧期次照旧校验，页面上也不出现「热门仓库」。

发布器如果在仓库里找到 `data/schema/issue.v2.json` 就只用那一份校验；本仓库不另放这个文件，发布器继续用已经同时接受 1 和 2 的 `issue.v1.json`。

`rank` 是栏目内从 1 开始的连续序号，条目按这个顺序存放。`heat.score` 是主要的可比数字（分、赞或转发）；来源没有这种数字时写 `0`，`heat.label` 仍要说明热度。`published_at` 的时钟如果是 `00:00:00`，表示原文只给了日期，界面不显示这个零点。

`npm run build` 会先跑校验：schema、`latest.json` 和当期文件逐字节一致、目录里的期号和条数对得上。

## 采集器怎么发布

采集任务不在这个仓库里。它每次产出一期之后：

1. 写入 `data/issues/<YYYY-MM-DD>.json`
2. 用同一份内容覆盖 `data/latest.json`
3. 更新 `data/index.json`：新的一期放进 `issues`，`path` 为 `issues/<日期>.json`，栏目顺序和 `item_count` 与期次文件一致
4. 提交到 `main`

只改 `data/` 也会触发 `.github/workflows/pages.yml`。工作流没有 `paths` 过滤。

样例 `data/issues/2026-12-06.json` 来自 2026-12-06 那份 HTML 简报，里面仍有当时的三个栏目。以后的期次通常只有 `tech`（科技动态）。摘要取自正文里「是什么事」，热度标签取自热度证据，链接收进 `sources`。原文没有单独的 summary 字段。校验和阅读器都不要求热榜或 Antigravity 栏目。

## 本地开发

```bash
npm ci
npm run dev
```

开发服务器在 `http://localhost:5173/humans-ooo/`。`npm run build` 之后用 `npm run preview` 看构建结果。构建会把整个 `data/` 拷进 `dist/data/`，所以 JSON 和页面一起出现在 `/humans-ooo/data/...`。

## Android TWA

以后用 Bubblewrap 把这个 PWA 包成 Trusted Web Activity。Digital Asset Links 必须在**域名根**上：

`https://addressian.github.io/.well-known/assetlinks.json`

这个仓库的 Pages 只提供 `/humans-ooo/` 下面的文件，到不了 `/.well-known/`。`assetlinks.json` 要另外放：

- 用户站点仓库，仓库名必须是 `addressian.github.io`，或
- 以后绑到这个应用上的自定义域名，由那个域名的根路径提供 `/.well-known/assetlinks.json`

Bubblewrap 的 manifest 地址是 `https://addressian.github.io/humans-ooo/manifest.webmanifest`。Android 包名使用 `renleituixiuban`（建议 `io.github.addressian.renleituixiuban`，以初始化时填写的 applicationId 为准）。`assetlinks.json` 里的 `package_name` 和签名证书 SHA-256 要和那次打包一致，做 TWA 时再填，不要写进这个仓库。

图标源文件是 `public/favicon.svg`：墨黑 `#17161C` 铺满，白机器人用珊瑚红 `#FF3D50` 的扫描光打在小人身上。`icons/icon-192.png` 和 `icons/icon-512.png` 是 manifest 的 `any`，`icons/icon-maskable-*.png` 是 `maskable`（主体已在中心 80% 安全圆内，所以和 `any` 是同一构图，背景仍铺到边缘）。`favicon.ico` 内含 16、32、48，`apple-touch-icon.png` 是 180 的不透明图。启动画面 `background_color` 用 `#17161C`；`theme_color` 仍跟顶栏走，浅色 `#faf7f2`、深色 `#141210`。需要重导时运行 `python3 scripts/generate-icons.py`（需要 `rsvg-convert` 和 Pillow）。应用构建本身不依赖它。仓库里没有 Android 工程，所以没有自适应图标的 foreground / background。
