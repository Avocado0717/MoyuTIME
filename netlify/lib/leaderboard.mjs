import { createHash } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { getStore } from '@netlify/blobs';

const authorizationPattern = /^Bearer ([a-f0-9]{64})$/;

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function publicBoard(entries, id, bestScore) {
  return {
    bestScore,
    entries: entries.map(player => ({
      code: player.id.slice(0, 8).toUpperCase(),
      score: player.score,
      isYou: player.id === id,
    })),
  };
}

async function updateBlob(store, key, initialValue, apply) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await store.getWithMetadata(key, { type: 'json' });
    const previous = current ? current.data : initialValue;
    const next = apply(previous);
    if (next === previous) return previous;

    const condition = current ? { onlyIfMatch: current.etag } : { onlyIfNew: true };
    const { modified } = await store.setJSON(key, next, condition);
    if (modified) return next;
    await setTimeout(15 * (attempt + 1) + Math.random() * 25);
  }
  throw new Error('Concurrent leaderboard writes did not settle');
}

function rankScore(entries, id, score, limit) {
  const existing = entries.findIndex(player => player.id === id);
  if (existing >= 0 && entries[existing].score >= score) return entries;

  const ranked = entries.filter(player => player.id !== id);
  ranked.push({ id, score });
  ranked.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  ranked.length = Math.min(ranked.length, limit);
  return ranked.some(player => player.id === id) ? ranked : entries;
}

export function createLeaderboard({
  storeName, topKey, keyForRequest, limit, minScore = 0, maxScore = Number.MAX_SAFE_INTEGER,
}) {
  return (request, context) => leaderboard(request, context, {
    storeName, topKey, keyForRequest, limit, minScore, maxScore,
  });
}

async function leaderboard(request, context, {
  storeName, topKey, keyForRequest, limit, minScore, maxScore,
}) {
  const { method, headers } = request;
  if (method !== 'GET' && method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST' });
  }

  const authorization = headers.get('authorization');
  const token = authorization?.match(authorizationPattern)?.[1];
  if (!token && (authorization || method === 'POST')) {
    return json({ error: 'Invalid player token' }, 401);
  }

  let score;
  if (method === 'POST') {
    const origin = headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
    if (headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Expected JSON' }, 415);
    }
    try {
      const body = await request.text();
      if (body.length > 128) return json({ error: 'Request too large' }, 413);
      score = JSON.parse(body)?.score;
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    if (!Number.isSafeInteger(score) || score < minScore || score > maxScore) {
      return json({ error: 'Invalid score' }, 400);
    }
  }

  const id = token ? createHash('sha256').update(token).digest('hex') : null;
  const resolvedKeys = keyForRequest?.(request, id) ?? { topKey };
  const boardKey = resolvedKeys.topKey;
  const playerKey = id ? (resolvedKeys.playerKey ?? `player/${id}`) : null;

  if (typeof boardKey !== 'string' || (playerKey !== null && typeof playerKey !== 'string')) {
    return json({ error: 'Invalid leaderboard keys' }, 500);
  }

  try {
    const deployContext = context?.deploy?.context;
    const name = deployContext && deployContext !== 'production'
      ? `${storeName}-preview-v1`
      : `${storeName}-v1`;
    const store = getStore({ name, consistency: 'strong' });
    if (method === 'GET') {
      const [entries, bestScore] = await Promise.all([
        store.get(boardKey, { type: 'json' }),
        playerKey ? store.get(playerKey, { type: 'json' }) : null,
      ]);
      return json(publicBoard(entries ?? [], id, bestScore));
    }

    const bestScore = await updateBlob(store, playerKey, null, current => Math.max(current ?? 0, score));
    // Always reconcile the ranking, including after a retry of a partially completed write.
    const entries = await updateBlob(store, boardKey, [], current => rankScore(current, id, bestScore, limit));
    return json(publicBoard(entries, id, bestScore));
  } catch (error) {
    console.error(`${storeName} storage error`, error.name);
    return json({ error: 'Leaderboard unavailable' }, 503, { 'Retry-After': '2' });
  }
}
