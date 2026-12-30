import gameRegistry from '../../game-registry.json' with { type: 'json' };
import { updateBlob } from '../lib/storage.mjs';

const COUNTS_KEY = 'game-page-views-v2';
const gameIds = new Set(gameRegistry.map(game => game.id));

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export default async function gamePlays(request, { getStore }) {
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
    const store = getStore('game-play-counts-v1');
    const counts = method === 'POST'
      ? await updateBlob(store, COUNTS_KEY, {}, counts => ({
        ...counts,
        [gameId]: (counts[gameId] ?? 0) + 1,
      }), 12)
      : await store.get(COUNTS_KEY, { type: 'json' }) ?? {};
    return json({ counts });
  } catch (error) {
    console.error('Game play count storage error', error.name);
    return json({ error: 'Play counts unavailable' }, 503, { 'Retry-After': '2' });
  }
}
