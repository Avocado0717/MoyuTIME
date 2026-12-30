# 摸鱼 TIME 迁移到 Cloudflare Pages

Cloudflare Pages 发布 `dist/`，Pages Functions 继续提供原来的 `/.netlify/functions/` 接口。D1 绑定名为 `GAME_DATA`，表结构在 `migrations/0001_game_data.sql`。

## 部署和验证

1. `wrangler.toml` 绑定了 NoteSomething 所在 Cloudflare 账号中的 `moyutime` Pages 项目和 D1 数据库。新建数据库后运行 `npx wrangler d1 migrations apply GAME_DATA --remote` 初始化表结构。如需预览写入，给 Preview 环境单独配置测试数据库。
2. 在仓库根目录运行 `npm ci`、`npm run build:pages` 和 `npx wrangler pages deploy dist --project-name moyutime --branch main`。从 `https://moyutime.pages.dev` 检查首页、游戏页、榜单、游玩计数和卧底挑战。设置 `MOYUTIME_PAUSE_WRITES=1` 并重新部署，可以在同步数据时暂停写入。
3. `moyutime.work` 的注册商和权威 DNS 都在 DNSPod。Cloudflare Pages 绑定根域前，先在 Cloudflare 建立 DNS 区域、核对现有记录并在注册商切换名称服务器。此时将指向 Netlify 的现有记录设为 DNS only，等数据迁移完成后再绑定 Pages。

## 转移生产数据

1. 在 Netlify 生产环境部署本仓库的函数，并设置 `MOYUTIME_FORWARD_TO_PAGES=1`。在 Pages 仍暂停写入期间，新请求经 Netlify 转发后会收到 `503`。让已开始的请求完成，再导出数据。
2. 在已配置 `NETLIFY_SITE_ID` 和 `NETLIFY_AUTH_TOKEN` 的终端导出生产 Blobs，并将 SQL 导入生产 D1。切换前已导入过快照时，使用 `--upsert` 更新已有记录。导出文件含匿名玩家标识和游戏状态，保存在仓库和构建目录之外。

   ```sh
   node scripts/export-netlify-blobs.mjs /private/tmp/moyutime-production.sql --upsert
   npx wrangler d1 execute GAME_DATA --remote --file /private/tmp/moyutime-production.sql
   npx wrangler d1 execute GAME_DATA --remote --command 'SELECT store, COUNT(*) FROM game_data GROUP BY store ORDER BY store'
   ```

3. 对照导出和导入的逐存储记录数，并检查 Pages 的游玩计数和榜单。同步后将 `MOYUTIME_PAUSE_WRITES` 设为 `0`，重新部署并确认 Netlify 转发可用。通过 Pages 绑定 `moyutime.work` 和 `www.moyutime.work`，确认 TLS 正常且 `www` 跳转到根域。原域名继续使用同一套浏览器匿名标识。

Cloudflare 区域的 Redirect Rules 中，`Redirect www to moyutime.work` 将 `*://www.moyutime.work/*` 以 `301` 跳转到 `https://moyutime.work/${2}`，保留原路径和查询参数。
