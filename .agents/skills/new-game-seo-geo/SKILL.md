---
name: new-game-seo-geo
description: >-
  SEO & GEO (AI Search Optimization) checklist and templates for every new or updated mini-game on Break Time (摸鱼 TIME / moyutime.work).
  Use whenever creating a new game, refactoring a game page, publishing a game, or auditing SEO/GEO readiness (e.g. "做新游戏", "新增小游戏", "上线游戏", "补齐SEO/GEO").
---

# 摸鱼 TIME 新游戏 SEO & GEO 必做清单

每新增或上线一款小游戏（如 `casual/<gameId>/` 或 `daily/<gameId>/`），除遵守 `GAME_RULES.md` 的交互与四语规范外，必须同步完成以下 **零界面臃肿** 的 SEO & GEO 配置，确保搜索引擎（Google / Bing）与 AI 搜索引擎（ChatGPT / Perplexity / Claude / Google AI）都能完整收录并准确引用。

## 1. 游戏页 `<head>` 必带项（玩家不可见，不增加页面视觉负担）

在 `<gameDir>/index.html` 的 `<head>` 中必须包含：

1. **四语 `<meta name="description">`**（`content` + `data-en-content` + `data-ja-content` + `data-ko-content`）
2. **规范链接**：`<link rel="canonical" href="https://moyutime.work/<gameDir>/">`
3. **Open Graph & Twitter Card**：
   - `og:type="website"`, `og:site_name="Break Time · 摸鱼 TIME"`, `og:url`, `og:title`, `og:description`
   - `og:image`（`1200x630` 的 `https://moyutime.work/<gameDir>/og-card.jpg`）及 `og:image:width="1200"`, `og:image:height="630"`
   - `twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`
4. **隐藏的 `VideoGame` JSON-LD 结构化数据**：

```html
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    "name": "<English Name> (<中文名>)",
    "alternateName": ["<中文名>", "<English Name>", "<日本語名>", "<한국어명>"],
    "url": "https://moyutime.work/<gameDir>/",
    "image": "https://moyutime.work/<gameDir>/og-card.jpg",
    "description": "<One-sentence English description of gameplay, free & no-download>",
    "genre": ["Casual", "Arcade"],
    "playMode": "SinglePlayer",
    "applicationCategory": "Game",
    "operatingSystem": "Web Browser (iOS, Android, Windows, macOS)",
    "inLanguage": ["zh-CN", "en", "ja", "ko"],
    "isAccessibleForFree": true,
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
    "publisher": {
      "@type": "Organization",
      "name": "Break Time · 摸鱼 TIME",
      "url": "https://moyutime.work/",
      "sameAs": ["https://x.com/Eames1ang"]
    }
  }
  </script>
```

> 如果是联机对战游戏，`playMode` 改为 `"MultiPlayer"`。

## 2. 全站 SEO & GEO 同步更新（每上线一款新游戏必做）

1. **`game-registry.json`**：登记新游戏的 `id`、`category`、`href` 及四语 `title` / `description`。
2. **`index.html`**：
   - 添加首页游戏卡片；
   - 在 `<head>` 的 `ItemList` JSON-LD 中追加该游戏的 `ListItem`（`position`, `name`, `url`）。
3. **`about/index.html`**：
   - 在 `<head>` 的 `ItemList` JSON-LD 中追加该游戏；
   - 在正文「现已上线的原创小游戏」列表中追加该游戏的四语内链条目。
4. **`sitemap.xml`**：新增该游戏的 `<url>` 条目（`priority` 设为 `0.9`），并更新 `lastmod` 为当天日期。
5. **`llms.txt`**：在 `## Live Games` 下追加一行 `- [<English Name> (<中文名>)](https://moyutime.work/<gameDir>/): <一句英文玩法摘要>`。
6. **侧边栏一致性**：如果页面包含 `#site-sidebar`，必须保留指向 `https://x.com/Eames1ang` 的 `X 主页` 外链入口。

## 3. 站点级基础文件守护

确保以下文件始终存在并保留在 `scripts/build.mjs` 的 `siteFiles` 白名单中：
- `robots.txt`（放行搜索与 AI 爬虫，并声明 `Sitemap: https://moyutime.work/sitemap.xml`）
- `sitemap.xml`
- `llms.txt`
- `404.html`（含 `<meta name="robots" content="noindex, nofollow">`）

## 4. 构建、校验与部署验证

提交或部署前运行：

```bash
npm run build:pages && node --test tests/*.test.mjs
```

同时用 Node 校验新增/改动页面的 `<script type="application/ld+json">` 可被 `JSON.parse` 正常解析。部署到 Cloudflare Pages 后，可用 `Why Won't AI` 的 `check_robots` 确认爬虫放行与 Sitemap 正常。
