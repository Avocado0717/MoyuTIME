import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequest } from '../functions/_middleware.js';
import { localDatabase } from './onepiece-local-db.mjs';

const env = { GAME_DATA: localDatabase() };
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml' };
const clients = [
  { country: 'CN', origin: 'http://127.0.0.1:8771' },
  { country: 'JP', origin: 'http://127.0.0.1:8772' },
];
const preview = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>海贼王知识竞赛 · 本地双人试玩</title>
  <style>
    *{box-sizing:border-box}body{margin:0;background:#e3dfd3;display:grid;grid-template-rows:auto 1fr;height:100dvh;color:#fffdf7;font:14px/1.5 system-ui}
    header{display:flex;align-items:center;justify-content:center;gap:8px 24px;flex-wrap:wrap;padding:10px 12px;background:#183c40}
    header span{color:#e3eee7;font-size:13px}main{display:grid;grid-template-columns:1fr 1fr;gap:2px}
    iframe{width:100%;height:100%;min-width:0;border:0}
    @media(max-width:560px){main{grid-template-columns:1fr;grid-template-rows:1fr 1fr}}
  </style>
  <header><strong>双人试玩 · 海贼王知识竞赛</strong><span>两边分别点「开始匹配」，再各自答题。国家为本地模拟，成绩仅在本机保存。</span></header>
  <main>${clients.map(({ country, origin }) => `<iframe title="${country}" src="${origin}/casual/onepiece/?split"></iframe>`).join('')}</main></html>`;

async function asset(url) {
  const name = decodeURIComponent(url.pathname);
  const file = resolve(dist, '.' + name, name.endsWith('/') ? 'index.html' : '');
  if (!file.startsWith(resolve(dist) + sep) || !mime[extname(file)]) return new Response(null, { status: 404 });
  let data;
  try { data = await readFile(file); } catch { return new Response(null, { status: 404 }); }
  if (name === '/casual/onepiece/') {
    let html = data.toString().replace('按当前网络的 IP 归属地自动锁定。', '本地试玩使用模拟地区。')
      .replace("Set automatically from your connection's IP location.", 'Simulated for local testing.');
    if (url.searchParams.has('split')) {
      html = html.replace('</head>', `<style>
        .site-header,.breadcrumb,.onepiece-heading>div,.onepiece-board:has(#quiz-image[hidden]) .onepiece-visual{display:none}
        .onepiece-heading{margin:8px 0;justify-content:end}
        .onepiece-shell{width:calc(100% - 20px);padding-bottom:10px}
        .onepiece-board{grid-template-columns:minmax(0,1fr)}
        .onepiece-visual{min-height:0}.onepiece-question-image{height:clamp(130px,25vh,260px);padding:6px}
        .onepiece-content{padding:14px}.onepiece-content legend{font-size:1.15rem;padding:12px 0}
        .onepiece-lobby,.onepiece-result{padding-block:12px 0}.onepiece-lobby p,.onepiece-result p{font-size:14px;margin:8px 0}
        .onepiece-hud{gap:4px}.onepiece-matchup{margin-top:6px}
      </style></head>`);
    }
    data = html;
  }
  return new Response(data, { headers: { 'Content-Type': mime[extname(file)] } });
}

for (const { country, origin } of clients) {
  const { hostname, port, host } = new URL(origin);
  createServer(async (req, res) => {
    try {
      if (req.headers.host !== host) return res.writeHead(400).end();
      const url = new URL(req.url, origin);
      if (url.origin !== origin) return res.writeHead(400).end();
      if (url.pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(preview);
      const request = new Request(url, {
        method: req.method, headers: req.headers, body: req.method === 'POST' ? req : undefined, duplex: 'half',
      });
      request.cf = { country };
      const response = await onRequest({ request, env, next: () => asset(url) });
      res.writeHead(response.status, { ...Object.fromEntries(response.headers), 'Cache-Control': 'no-store' });
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error(error);
      res.writeHead(500).end();
    }
  }).listen(Number(port), hostname, () => console.log(country, origin));
}
