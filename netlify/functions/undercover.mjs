import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { beijingDay, takeTurn, validMove, viewGame } from '../../daily/undercover/rules.mjs';
import { updateBlob } from '../lib/leaderboard.mjs';
import { puzzleForDay } from '../lib/undercover-puzzles.mjs';

const leaderboardLimit = 3;

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function rankTime(entries, id, time) {
  if (entries.some(entry => entry.id === id)) return entries;
  const next = [...entries, { id, time }].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  next.length = Math.min(next.length, leaderboardLimit);
  return next.some(entry => entry.id === id) ? next : entries;
}

async function leaderboard(store, day, id, state) {
  const key = `top/${day}`;
  const ranked = state?.phase === 'solved' && !state.usedHint;
  try {
    const entries = ranked
      ? await updateBlob(store, key, [], current => rankTime(current, id, state.finishedAt - state.startedAt))
      : await store.get(key, { type: 'json' }) ?? [];
    return { entries: entries.slice(0, leaderboardLimit).map(entry => ({ time: entry.time, isYou: entry.id === id })) };
  } catch (error) {
    console.error('Undercover ranking storage error', error.name);
    return null;
  }
}

export default async function undercover(request, context) {
  const now = Date.now();
  const day = beijingDay(now);
  const { method, headers } = request;
  if (method !== 'GET' && method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST' });
  }

  const token = headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return json({ error: 'Invalid player token' }, 401);
  const id = createHash('sha256').update(token).digest('hex');
  let move;
  if (method === 'POST') {
    const origin = headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
    if (headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Expected JSON' }, 415);
    }
    try {
      const body = await request.text();
      if (body.length > 512) return json({ error: 'Request too large' }, 413);
      move = JSON.parse(body);
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    if (!validMove(move)) return json({ error: 'Invalid move' }, 400);
    if (move.day !== day) return json({ day }, 409);
  }

  try {
    const deployContext = context?.deploy?.context;
    const name = deployContext && deployContext !== 'production'
      ? 'daily-undercover-preview-v1' : 'daily-undercover-v1';
    const store = getStore({ name, consistency: 'strong' });
    const key = `player/${day}/${id}`;
    const puzzle = puzzleForDay(day);
    const state = method === 'GET'
      ? await store.get(key, { type: 'json' })
      : await updateBlob(store, key, null, current => takeTurn(current, move, puzzle, now));
    const board = await leaderboard(store, day, id, state);
    const serverTime = Date.now();
    return json({ day, serverTime, game: viewGame(state, puzzle, serverTime), board });
  } catch (error) {
    console.error('Undercover game storage error', error.name);
    return json({ error: 'Challenge unavailable' }, 503, { 'Retry-After': '2' });
  }
}
