# API v1

给原生客户端的只读 JSON。`npm run build` 在 Pages 构建末尾生成，发布器不用改，网页继续读原来的 `data/index.json`、`data/latest.json`、`data/issues/<日期>.json`。

部署后的地址：

- `https://addressian.github.io/humans-ooo/data/api/v1/index.json`
- `https://addressian.github.io/humans-ooo/data/api/v1/latest.json`
- `https://addressian.github.io/humans-ooo/data/api/v1/issues/<YYYY-MM-DD>.json`

本地产物在 `dist/data/api/v1/`。这些文件不进 `data/`，每天的发布提交仍然只写原来的三份 JSON。`latest.json` 和最新一期的 `issues/<日期>.json` 逐字节相同。目录里的 `path` 相对 `api/v1/`。

Schema 在 `data/schema/api.issue.v1.json` 和 `data/schema/api.index.v1.json`，构建后会随 `data/` 拷到站点上，`scripts/check-dist.mjs` 用它们校验产物。

## 兼容性

每个文件顶层都有整数 `api_version`，现在是 `1`。

**v1 只追加。** 可以加字段，不能删除、改名，或改变已有字段的含义。可选块没有内容时写成 `null`，不把键省掉。列表始终是数组，不用 `null`。

客户端应忽略不认识的字段。遇到比自己支持的更大的 `api_version` 时，提示更新应用，并继续显示已缓存的内容。需要破坏性变更时另开 `api/v2/`，v1 至少再保留 90 天。

## 和网页一致的部分

合并用的是网页同一套函数（`src/data/editorial.ts`、`hotList.ts`、`repos.ts`、`survival.ts`），所以排序、隐藏和续命指数不会各写一份。

- **推荐 `stories`**：标题、摘要、编注、一句话、标签已经套上 editorial。`hidden` 里的条目已去掉。`scores` 至少有一条时，只保留有分数的条目，分数高的在前，同分保持栏目里的原顺序，`rank` 按这个顺序从 1 重排。网页还会把头条提到最前、其余按标签分组（`src/data/layout.ts`），接口里仍是这一条扁平顺序。`scores` 缺省或为空时，保留全部非隐藏条目，按栏目原顺序，`score` 为 `null`。
- **`tag`**：页面上实际显示的那一个标签。editorial 里的覆盖优先；没有覆盖时，只有原文 `tags` 含「未核实」才是「未核实」，否则为 `null`。不会回落到 `tags[0]`。
- **`brief`**：没有一句话覆盖时，用已经改写过的标题。
- **`survival`**：`points` 和 `label` 用页面的续命指数。`new_model` 记 2 分，其他 `ai_capability` 记 1 分，同一条只记一次；任一 `flagship_model` 时至少 5 分。隐藏条目的 flags 不算。档位是 0 安稳、1 留神、3 吃紧、5 告急、10 抢救中。
- **热榜 `hot`**：只含页面会画出来的平台和条目。原来的 `platform` 在这里叫 `id`。名次仍是各平台自己的 `rank`。这一期没有热榜时，`hot` 是 `null`。
- **热门仓库 `repos`**：条目顺序与页面分组一致（未过期的来源在前，过期的在后）。取不到的来源留在 `sources` 末尾，状态是 `failed`。`avatar_url` 与网页相同，形如 `https://github.com/<owner>.png`。过期且有条目的来源带 `display_note`，就是页面上那句「榜单日期……仅供参考」。这一期没有仓库时，`repos` 是 `null`。
- **`legacy_layout`**：栏目多于一个时为 `true`。目前只有 2026-12-06。它的推荐列表仍是一条扁平顺序，`stories[].section` 标明原来的 `hot` / `tech` / `antigravity`。

## 主键

推荐和热榜的 `id` 只在同一期里唯一。热榜 id（如 `hot-hn-1`）每天从 1 重新编号。客户端主键用 `(issue_id, id)`。

仓库的 `id` 等于 `full_name`，在同一期的同一个周期（`daily` / `weekly` / `monthly`）内唯一。同一仓库出现在两个周期时，主键还要带上 `period`。

## 目录

`index.json` 按期号新的在前，和往期页相同。`generated_at` 是最新一期的生成时间，不是构建时刻，所以同一批数据重复构建不会变。`counts` 是合并、去掉隐藏项之后页面上的条数；热榜或仓库为 `null` 时，对应计数是 `0`。`survival` 是档位文字。`observation` 没有内容时是 `null`。

## 节选

下面是 2026-12-10 的真实结构。长文本截断处标了 `…`，文件里是全文。这一期一共 16 条推荐、10 条热榜、21 个仓库；这里推荐和热榜各留一条，仓库留第一条。热榜文件里还有 Reddit。这条仓库的 `entries` 在文件里还有 OSS Today（第 4）和 GitTrend（第 8）。`2026-12-10-tech-2` 的 `tag` 是「合规」，`note` 是「本期没读到 SAM.gov 上的原始公告，内容据 FedScoop 转述。」

```json
{
  "api_version": 1,
  "issue_id": "2026-12-10",
  "generated_at": "2026-12-10T10:05:00+08:00",
  "timezone": "Asia/Shanghai",
  "window": {
    "start": "2026-12-09T00:00:00+08:00",
    "end": "2026-12-10T10:05:00+08:00",
    "label": "2026-12-09 至 2026-12-10（Asia/Shanghai）"
  },
  "lead": "近 1 天共 16 条。厂商方面，Google 试点让 AI Ultra 订阅在第三方编程 ag…",
  "observation": "碳基生物让 AI agent 写了三个周末的记账应用，然后说不清自己一半的代码在干什么。",
  "survival": { "points": 1, "label": "留神" },
  "footer": {
    "coverage_short": null,
    "limits_short": null,
    "coverage": "检索日期：2026-12-10 10:05 前后（Asia/Shanghai，当天定…",
    "limitations": "Reddit：本机直连被 403，引擎走免费的 arctic-shift…"
  },
  "legacy_layout": false,
  "stories": [
    {
      "id": "2026-12-10-tech-1",
      "rank": 1,
      "section": "tech",
      "title": "Google 试点：AI Ultra 订阅可在第三方编程 agent 里用 Gemini 4",
      "brief": "Ultra 订阅者可在 Amp、OpenCode 等工具里用 Gemini 4",
      "summary": "Google 12-09 在官方博客宣布一项试点：Google AI Ultra 个人订阅用户可以在 Amp、Vercel 的 fx、Herme…",
      "note": null,
      "tag": null,
      "score": 35,
      "heat": { "label": "HN 70 分", "score": 70 },
      "flags": { "ai_capability": false, "new_model": false, "flagship_model": false },
      "sources": [
        {
          "name": "Google 官方博客（HN · 77 条评论）",
          "url": "https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/"
        }
      ],
      "url": "https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/",
      "published_at": "2026-12-09T00:00:00+08:00"
    }
  ],
  "hot": {
    "window_hours": 24,
    "generated_at": "2026-12-10T10:17:21+08:00",
    "platforms": [
      {
        "id": "hackernews",
        "label": "Hacker News",
        "items": [
          {
            "id": "hot-hn-1",
            "rank": 1,
            "title": "Google 开源 Anneal：用 Lean 4 对 Rust 程序做形式化验证",
            "brief": "需要程序、规格和证明三样输入，项目自称仍是 alpha 质量",
            "url": "https://github.com/google/anneal",
            "discussion_url": "https://news.ycombinator.com/item?id=50818064",
            "heat": "751 分 · 207 评论",
            "community": null,
            "published_at": "2026-12-09T11:30:24+08:00"
          }
        ]
      }
    ]
  },
  "repos": {
    "as_of": "2026-12-10",
    "generated_at": "2026-12-10T10:14:11+08:00",
    "carried_over": false,
    "lists": [
      {
        "period": "daily",
        "as_of": "2026-12-10",
        "sources": [
          {
            "id": "github-trending",
            "label": "GitHub Trending",
            "url": "https://github.com/trending?since=daily",
            "status": "ok",
            "stale": false,
            "list_date": "2026-12-10",
            "note": null,
            "display_note": null
          },
          {
            "id": "oss-today",
            "label": "OSS Today",
            "url": "https://osstoday.dev/",
            "status": "ok",
            "stale": false,
            "list_date": "2026-12-10",
            "note": null,
            "display_note": null
          },
          {
            "id": "gittrend",
            "label": "GitTrend",
            "url": "https://gittrend.io/",
            "status": "ok",
            "stale": true,
            "list_date": "2026-12-08",
            "note": "来源页面的榜单日期是 2026-12-08，不是 2026-12-10 的榜，仅供参考",
            "display_note": "榜单日期 12月8日，不是今天的榜，仅供参考。只列出其他来源没有的仓库。"
          }
        ],
        "items": [
          {
            "id": "magnitudedev/magnitude",
            "full_name": "magnitudedev/magnitude",
            "owner": "magnitudedev",
            "name": "magnitude",
            "url": "https://github.com/magnitudedev/magnitude",
            "description": "开源推理引擎，把模型分散到 GPU、内存和 SSD，让模型能在普通 Mac 和 PC 上运行，也支持仅用 CPU。",
            "description_origin": "about",
            "language": "Rust",
            "home_source": "github-trending",
            "entries": [
              {
                "source": "github-trending",
                "rank": 1,
                "stars_total": 14925,
                "stars_approx": false,
                "delta": 1598,
                "delta_approx": false
              }
            ],
            "avatar_url": "https://github.com/magnitudedev.png"
          }
        ]
      }
    ]
  }
}
```

2026-12-06 的 `legacy_layout` 为 `true`，`hot` 和 `repos` 都是 `null`。2026-12-07 同样没有这两块。2026-12-08 有热榜，`repos` 为 `null`。
