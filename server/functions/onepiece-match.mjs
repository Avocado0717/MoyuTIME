import { playerId, updateBlob } from '../lib/storage.mjs';
import { countryCodes } from '../../casual/onepiece/country-rules.mjs';
import { countryLeaderboard, rankingStatus, recordCountryMatch } from '../lib/onepiece-standings.mjs';
import questions from '../data/onepiece-questions.json' with { type: 'json' };
import englishPrompts from '../data/onepiece-prompts.en.json' with { type: 'json' };
import englishLabels from '../data/onepiece-options.en.json' with { type: 'json' };
import japanesePrompts from '../data/onepiece-prompts.ja.json' with { type: 'json' };
import japaneseLabels from '../data/onepiece-options.ja.json' with { type: 'json' };
import koreanPrompts from '../data/onepiece-prompts.ko.json' with { type: 'json' };
import koreanLabels from '../data/onepiece-options.ko.json' with { type: 'json' };

const lobbyKey = 'lobby';
const emptyLobby = { waiting: [], matches: {}, players: {} };
const queueDuration = 60_000;
const leaseDuration = 12_000;
const roundDuration = 10_000;
const preparationDuration = 15_000;
const startDelay = 1_500;
const resultRetention = 120_000;
const maxMatches = 256;
const maxWaitingPlayers = 512;
const bankValues = ['a', 'b', 'c', 'd'];
const questionsPerMatch = 10;
const validCountries = new Set(countryCodes);

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function waitingPlayers(lobby, now) {
  // Earlier versions stored one waiting player instead of an ordered queue.
  const entries = Array.isArray(lobby.waiting) ? lobby.waiting : [lobby.waiting];
  return entries.filter(entry => entry && validCountries.has(entry.country)
    && entry.until > now && entry.lease > now);
}

function isActiveMatch(match, now) {
  return match?.questions && match.deadline + resultRetention > now;
}

// A player's clock advances independently. Derive missed questions from the
// server clock even if the browser was asleep or a response was lost.
function progress(match, player, now) {
  const sheet = [...match.sheets[player]];
  let startedAt = match.startedAt + sheet.reduce((sum, pick) => sum + pick.time, 0);
  while (sheet.length < match.questions.length && now >= startedAt + roundDuration) {
    sheet.push({ answer: null, time: roundDuration });
    startedAt += roundDuration;
  }
  return { sheet, startedAt, done: sheet.length === match.questions.length };
}

function isFinished(match, now) {
  return now >= match.deadline || (match.startedAt && match.sheets.every((_, i) => progress(match, i, now).done));
}

function questionView({ correct, options, ...question }) {
  return {
    ...question,
    promptEn: englishPrompts[question.id],
    promptJa: japanesePrompts[question.id],
    promptKo: koreanPrompts[question.id],
    options: options.map((label, i) => ({
      value: bankValues[i],
      label,
      labelEn: englishLabels[label],
      labelJa: japaneseLabels[label],
      labelKo: koreanLabels[label],
    })),
  };
}

function scoreSheet(match, sheet) {
  const score = sheet.filter((pick, i) => pick.answer === bankValues[match.questions[i].correct]).length;
  const time = sheet.reduce((sum, pick) => sum + pick.time, 0);
  return { score, time };
}

function reviewQuestion(q, mine, theirs) {
  const yours = q.options[bankValues.indexOf(mine.answer)] ?? null;
  const other = q.options[bankValues.indexOf(theirs.answer)] ?? null;
  const correct = q.options[q.correct];
  return {
    rank: q.rank, image: q.image, prompt: q.prompt, correct, yours, theirs: other,
    en: {
      prompt: englishPrompts[q.id], correct: englishLabels[correct],
      yours: englishLabels[yours] ?? null, theirs: englishLabels[other] ?? null,
    },
    ja: {
      prompt: japanesePrompts[q.id], correct: japaneseLabels[correct],
      yours: japaneseLabels[yours] ?? null, theirs: japaneseLabels[other] ?? null,
    },
    ko: {
      prompt: koreanPrompts[q.id], correct: koreanLabels[correct],
      yours: koreanLabels[yours] ?? null, theirs: koreanLabels[other] ?? null,
    },
  };
}

function resultFor(match, now) {
  const sheets = match.sheets.map((_, i) => match.startedAt ? progress(match, i, now).sheet : []);
  const totals = sheets.map(sheet => scoreSheet(match, sheet));
  const scores = totals.map(row => row.score);
  const times = totals.map(row => row.time);
  const submissions = sheets.map(sheet => sheet.find(pick => pick.answer) ?? null);
  const ranking = rankingStatus(match.countries, submissions);
  let winner = null;
  let reason;
  if (!submissions.some(Boolean)) {
    reason = match.startedAt ? 'no-answers' : 'load-timeout';
  } else if (!submissions.every(Boolean)) {
    winner = submissions[0] ? 0 : 1;
    reason = 'timeout';
  } else if (scores[0] !== scores[1]) {
    winner = scores[0] > scores[1] ? 0 : 1;
    reason = 'score';
  } else if (times[0] !== times[1]) {
    winner = times[0] < times[1] ? 0 : 1;
    reason = 'speed';
  } else {
    winner = match.firstFinisher ?? match.firstSubmitter;
    reason = 'order';
  }
  return { sheets, scores, times, ranking, winner, reason };
}

// A final timeout can happen between requests. Record it once on the next
// poll, using the same conditional write as for two explicit submissions.
function settle(lobby, matchId, now) {
  const match = lobby.matches[matchId];
  if (!match?.questions || match.settled || !isFinished(match, now)) return lobby;
  const { ranking, winner } = resultFor(match, now);
  if (ranking !== 'counted') return lobby;
  return {
    ...lobby,
    matches: { ...lobby.matches, [matchId]: { ...match, settled: true } },
    standings: recordCountryMatch(lobby.standings, match.countries, winner),
  };
}

function currentMatch(lobby, id, now) {
  const matchId = lobby.players[id];
  const match = lobby.matches[matchId];
  return isActiveMatch(match, now) ? { match, matchId } : null;
}

function viewLobby(lobby, waiting, id, country, now) {
  const queued = waiting.find(entry => entry.player === id);
  if (queued) {
    return {
      phase: 'queued', queueUntil: queued.until, leaseUntil: queued.lease,
      yourCountry: queued.country,
    };
  }
  const current = currentMatch(lobby, id, now);
  if (!current) return { phase: 'idle', yourCountry: country };

  const { match, matchId } = current;
  const you = match.players.indexOf(id);
  const other = 1 - you;
  const base = {
    matchId, yourCountry: match.countries[you], opponentCountry: match.countries[other],
    total: match.questions.length,
  };
  if (!isFinished(match, now)) {
    if (!match.startedAt) {
      return {
        ...base, phase: 'preparing', ready: match.ready[you],
        images: match.questions.map(q => q.image).filter(Boolean),
      };
    }
    const mine = progress(match, you, now);
    const opponent = progress(match, other, now);
    const index = mine.sheet.length;
    const counts = { index, opponentIndex: opponent.sheet.length };
    if (mine.done) {
      const { score, time } = scoreSheet(match, mine.sheet);
      return { ...base, ...counts, phase: 'waiting', yourScore: score, yourTime: time };
    }
    return {
      ...base, ...counts, phase: 'round',
      startedAt: mine.startedAt, deadline: mine.startedAt + roundDuration,
      question: questionView(match.questions[index]),
    };
  }

  const { sheets, scores, times, winner, ranking, reason } = resultFor(match, now);
  return {
    ...base, phase: 'result', ranking, reason,
    yourScore: scores[you], opponentScore: scores[other],
    yourTime: times[you], opponentTime: times[other],
    outcome: winner === null ? 'void' : winner === you ? 'win' : 'loss',
    review: match.startedAt ? match.questions.map((q, i) =>
      reviewQuestion(q, sheets[you][i], sheets[other][i])) : [],
  };
}

function prune(lobby, waiting, now) {
  const matches = Object.fromEntries(
    Object.entries(lobby.matches).filter(([, match]) => isActiveMatch(match, now)),
  );
  const players = Object.fromEntries(
    Object.entries(lobby.players).filter(([, matchId]) => Object.hasOwn(matches, matchId)),
  );
  return { ...lobby, waiting, matches, players };
}

// Shuffle once when the match is created. Both players use the saved order,
// including after a refresh, and the source bank stays unchanged.
function shuffleOptions(question) {
  const options = [...question.options];
  const answer = options[question.correct];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { ...question, options, correct: options.indexOf(answer) };
}

// Partial Fisher-Yates gives every question the same chance in every slot.
// Ranks describe difficulty only. A match may have any number of images.
function selectQuestions() {
  const pool = [...questions];
  const selected = [];
  for (let i = 0; i < questionsPerMatch; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    selected.push(shuffleOptions(pool[i]));
  }
  return selected;
}

function takeAction(lobby, id, country, move, newMatchId, now, receivedAt) {
  const waiting = waitingPlayers(lobby, now);
  const queued = waiting.find(entry => entry.player === id);
  if (move.action === 'cancel') {
    return queued ? { ...lobby, waiting: waiting.filter(entry => entry !== queued) } : lobby;
  }
  if (move.action === 'heartbeat') {
    if (!queued || queued.lease > now + leaseDuration / 2) return lobby;
    return { ...lobby, waiting: waiting.map(entry => entry === queued ? { ...entry, lease: now + leaseDuration } : entry) };
  }

  const current = currentMatch(lobby, id, now);
  if (move.action === 'ready') {
    if (!current || current.matchId !== move.matchId || isFinished(current.match, now)) return lobby;
    const { match, matchId } = current;
    if (!match.ready || match.startedAt) return lobby;
    const index = match.players.indexOf(id);
    if (match.ready[index]) return lobby;
    const ready = [...match.ready];
    ready[index] = true;
    const updated = { ...match, ready };
    if (ready.every(Boolean)) {
      updated.startedAt = now + startDelay;
      updated.deadline = updated.startedAt + match.questions.length * roundDuration;
    }
    return { ...lobby, matches: { ...lobby.matches, [matchId]: updated } };
  }
  if (move.action === 'answer') {
    if (!current || current.matchId !== move.matchId || isFinished(current.match, now)) return lobby;
    const { match, matchId } = current;
    if (!match.startedAt || receivedAt < match.startedAt) return lobby;
    const player = match.players.indexOf(id);
    const { sheet, startedAt, done } = progress(match, player, receivedAt);
    // A delayed/retried answer must never count as a pick for the next question.
    if (done || sheet.length !== move.index || receivedAt < startedAt) return lobby;
    sheet.push({ answer: move.answer, time: receivedAt - startedAt });
    const sheets = [...match.sheets];
    sheets[player] = sheet;
    const updated = { ...match, sheets, firstSubmitter: match.firstSubmitter ?? player };
    if (sheet.length === match.questions.length) updated.firstFinisher ??= player;
    return { ...lobby, matches: { ...lobby.matches, [matchId]: updated } };
  }

  if (!country || queued || (current && (move.matchId !== current.matchId || !isFinished(current.match, now)))) {
    return lobby;
  }
  const next = prune(lobby, waiting, now);
  if (Object.keys(next.matches).length >= maxMatches) return lobby;
  const opponent = waiting.find(entry => entry.country !== country);
  if (!opponent) {
    if (waiting.length >= maxWaitingPlayers) return lobby;
    delete next.players[id];
    next.waiting.push({
      player: id, country, until: now + queueDuration, lease: now + leaseDuration,
    });
    return next;
  }

  next.waiting = waiting.filter(entry => entry !== opponent);
  next.matches[newMatchId] = {
    players: [opponent.player, id],
    countries: [opponent.country, country],
    sheets: [[], []],
    questions: selectQuestions(),
    ready: [false, false],
    deadline: now + preparationDuration,
  };
  next.players[opponent.player] = newMatchId;
  next.players[id] = newMatchId;
  return next;
}

function validMove(move) {
  if (!move || typeof move !== 'object') return false;
  const validMatchId = typeof move.matchId === 'string' && /^[a-f0-9-]{36}$/.test(move.matchId);
  if (move.action === 'answer') return validMatchId && bankValues.includes(move.answer)
    && Number.isInteger(move.index) && move.index >= 0 && move.index < questionsPerMatch;
  if (move.action === 'ready') return validMatchId;
  if (move.action === 'join') return move.matchId === undefined || validMatchId;
  return move.action === 'cancel' || move.action === 'heartbeat';
}

export default async function onepieceMatch(request, { getStore, clientCountry, writesPaused }) {
  const receivedAt = Date.now();
  const { method, headers } = request;
  if (method !== 'GET' && method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST' });
  }
  const token = headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return json({ error: 'Invalid player token' }, 401);

  let move;
  if (method === 'POST') {
    const origin = headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
    if (headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Expected JSON' }, 415);
    }
    try {
      const body = await request.text();
      if (body.length > 256) return json({ error: 'Request too large' }, 413);
      move = JSON.parse(body);
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    if (!validMove(move)) return json({ error: 'Invalid move' }, 400);
  }

  try {
    const id = await playerId(token);
    const country = validCountries.has(clientCountry) ? clientCountry : null;
    const store = getStore('onepiece-match-v1');
    const newMatchId = move?.action === 'join' ? crypto.randomUUID() : null;
    const lobby = await updateBlob(store, lobbyKey, emptyLobby, current => {
      if (writesPaused) return current;
      const now = Date.now();
      const previousId = current.players[id];
      const next = move ? takeAction(current, id, country, move, newMatchId, now, receivedAt) : current;
      return settle(next, previousId, now);
    });
    const serverTime = Date.now();
    const waiting = waitingPlayers(lobby, serverTime);
    const game = viewLobby(lobby, waiting, id, country, serverTime);
    if (country && move?.action === 'join' && (game.phase === 'idle' || (game.phase === 'result' && game.matchId === move.matchId))
      && (waiting.length >= maxWaitingPlayers
        || Object.values(lobby.matches).filter(match => isActiveMatch(match, serverTime)).length >= maxMatches)) {
      return json({ error: 'Lobby is full' }, 503, { 'Retry-After': '5' });
    }
    const response = { serverTime, connectionCountry: country, ...game };
    const includeLeaderboard = game.phase === 'idle' || game.phase === 'result'
      || new URL(request.url).searchParams.get('standings') === '1';
    if (includeLeaderboard) return json({ ...response, leaderboard: countryLeaderboard(lobby.standings) });
    return json(response);
  } catch (error) {
    console.error('One Piece matchmaking storage error', error.name);
    return json({ error: 'Matchmaking unavailable' }, 503, { 'Retry-After': '2' });
  }
}
