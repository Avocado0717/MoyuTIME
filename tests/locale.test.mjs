import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolveLanguage } from '../server/lib/locale.mjs';
import localeHandler from '../server/functions/locale.mjs';
import { onRequest } from '../functions/_middleware.js';
import gameRegistry from '../game-registry.json' with { type: 'json' };

test('resolves Chinese for CN/HK/MO/TW IPs and English for other countries', () => {
  for (const country of ['CN', 'HK', 'MO', 'TW', 'cn']) {
    const result = resolveLanguage({ country, acceptLanguage: 'en-US,en;q=0.9' });
    assert.equal(result.language, 'zh-CN');
    assert.equal(result.source, 'ip');
  }

  for (const country of ['US', 'JP', 'GB', 'SG', 'DE', 'FR']) {
    const result = resolveLanguage({ country, acceptLanguage: 'zh-CN,zh;q=0.9' });
    assert.equal(result.language, 'en');
    assert.equal(result.source, 'ip');
  }
});

test('falls back to Accept-Language when IP country is absent or unknown', () => {
  for (const country of [null, undefined, '', 'XX', 'T1']) {
    const zh = resolveLanguage({ country, acceptLanguage: 'zh-CN,zh;q=0.9,en;q=0.8' });
    assert.equal(zh.language, 'zh-CN');
    assert.equal(zh.source, 'header');

    const en = resolveLanguage({ country, acceptLanguage: 'ja-JP,ja;q=0.9' });
    assert.equal(en.language, 'en');
    assert.equal(en.source, 'header');
  }
});

test('locale endpoint sets no-store cache and cookie on IP detection', async () => {
  const req = new Request('https://moyutime.work/.netlify/functions/locale', {
    headers: { 'accept-language': 'zh-CN' },
  });
  const res = await localeHandler(req, { clientCountry: 'US' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('set-cookie') || '', /moyutime_lang=en;/);
  assert.deepEqual(await res.json(), { country: 'US', language: 'en', source: 'ip' });

  const methodNotAllowed = await localeHandler(
    new Request('https://moyutime.work/api/locale', { method: 'POST' }),
    { clientCountry: 'CN' },
  );
  assert.equal(methodNotAllowed.status, 405);
});

test('middleware routes /api/locale and /.netlify/functions/locale using cf.country', async () => {
  const request = new Request('https://moyutime.work/.netlify/functions/locale');
  request.cf = { country: 'JP' };
  const response = await onRequest({
    request,
    env: {},
    next: () => new Response('miss', { status: 404 }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { country: 'JP', language: 'en', source: 'ip' });
});

test('index.html lists every registered game with matching category', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const validCategories = new Set(['casual', 'challenge']);
  const validSubcategories = new Set(['daily', 'duel']);
  const cardMatches = [...html.matchAll(/class="home-card"\s+data-game-id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(cardMatches.length, gameRegistry.length, 'Homepage card count should match game-registry.json');
  for (const game of gameRegistry) {
    assert.ok(validCategories.has(game.category), `Invalid category for ${game.id}`);
    const pattern = new RegExp(`data-game-id="${game.id}"\\s+data-category="${game.category}"`);
    assert.match(html, pattern, `Missing or mismatched homepage card for ${game.id}`);
    if (game.category === 'challenge') {
      assert.ok(validSubcategories.has(game.subcategory), `Invalid subcategory for ${game.id}`);
      const subPattern = new RegExp(`data-game-id="${game.id}"\\s+data-category="challenge"\\s+data-subcategory="${game.subcategory}"`);
      assert.match(html, subPattern, `Missing or mismatched subcategory on homepage card for ${game.id}`);
    }
  }
});
