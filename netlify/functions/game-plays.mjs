import { setTimeout } from 'node:timers/promises';
import { getStore } from '@netlify/blobs';
import gameRegistry from '../../game-registry.json' with { type: 'json' };

const COUNTS_KEY = 'game-page-views-v2';
const gameIds = new Set(gameRegistry.map(game => game.id));

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

async function increment(store, gameId) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const current = await store.getWithMetadata(COUNTS_KEY, { type: 'json' });
    const counts = current?.data ?? {};
    const next = { ...counts, [gameId]: (counts[gameId] ?? 0) + 1 };
    const condition = current ? { onlyIfMatch: current.etag } : { onlyIfNew: true };
    const { modified } = await store.setJSON(COUNTS_KEY, next, condition);
    if (modified) return next;
    await setTimeout(15 * (attempt + 1) + Math.random() * 25);
  }
  throw new Error('Concurrent play count updates did not settle');
}

export default async function gamePlays(request, context) {
  const { method, headers } = request;
  if (method !== 'GET' && method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST' });
  }

  let gameId;
  if (method === 'POST') {
    const origin = headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
    if (headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Expected JSON' }, 415);
    }
    try {
      const body = await request.text();
      if (body.length > 64) return json({ error: 'Request too large' }, 413);
      gameId = JSON.parse(body)?.gameId;
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    if (!gameIds.has(gameId)) return json({ error: 'Invalid game' }, 400);
  }

  try {
    const deployContext = context?.deploy?.context;
    const name = deployContext && deployContext !== 'production'
      ? 'game-play-counts-preview-v1'
      : 'game-play-counts-v1';
    const store = getStore({ name, consistency: 'strong' });
    const counts = method === 'POST'
      ? await increment(store, gameId)
      : await store.get(COUNTS_KEY, { type: 'json' }) ?? {};
    return json({ counts });
  } catch (error) {
    console.error('Game play count storage error', error.name);
    return json({ error: 'Play counts unavailable' }, 503, { 'Retry-After': '2' });
  }
}
