export const roundCount = 3;

export const suspects = [
  { id: 'a', name: ['阿岚', 'Lan'] },
  { id: 'b', name: ['小满', 'Man'] },
  { id: 'c', name: ['老周', 'Zhou'] },
  { id: 'd', name: ['可可', 'Coco'] },
];

export function beijingDay(now = Date.now()) {
  return new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function buildPuzzle(undercover, good, other, hint, lines) {
  return {
    undercover, good, other, hint,
    rounds: lines.map(round => {
      const civilians = round.slice(0, -1);
      civilians.splice(undercover, 0, round.at(-1));
      return civilians;
    }),
  };
}

export function startGame(now) {
  return {
    version: 1, startedAt: now, round: 1, phase: 'vote',
    eliminated: [], exhausted: false, usedHint: false, feedback: 'started',
  };
}

function normalizeWord(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
}

export function validMove(move) {
  if (!move || !Number.isSafeInteger(move.version) || move.version < 0) return false;
  switch (move.action) {
    case 'start': return move.version === 0;
    case 'vote': return Number.isInteger(move.pick) && move.pick >= 0 && move.pick < suspects.length;
    case 'word': return typeof move.word === 'string' && move.word.length <= 80 && Boolean(normalizeWord(move.word));
    case 'hint': return true;
    default: return false;
  }
}

function afterMiss(state, feedback) {
  return {
    ...state,
    round: Math.min(state.round + 1, roundCount),
    exhausted: state.round === roundCount,
    feedback,
  };
}

export function takeTurn(state, move, puzzle, now) {
  if (!state) return move.action === 'start' ? startGame(now) : state;
  if (move.version !== state.version || state.phase === 'solved') return state;

  let next;
  if (move.action === 'vote' && state.phase === 'vote' && !state.eliminated.includes(move.pick)) {
    next = move.pick === puzzle.undercover
      ? { ...state, phase: 'word', feedback: 'found' }
      : afterMiss({ ...state, eliminated: [...state.eliminated, move.pick] }, 'wrongVote');
  } else if (move.action === 'word' && state.phase === 'word') {
    const word = normalizeWord(move.word);
    next = puzzle.good.some(answer => normalizeWord(answer) === word)
      ? { ...state, phase: 'solved', feedback: 'solved', finishedAt: now }
      : afterMiss(state, 'wrongWord');
  } else if (move.action === 'hint' && state.exhausted && !state.usedHint) {
    next = { ...state, phase: 'word', usedHint: true, feedback: 'hint' };
  }

  return next ? { ...next, version: state.version + 1 } : state;
}

export function viewGame(state, puzzle, now) {
  if (!state) return { phase: 'ready', version: 0 };
  const { phase, round, exhausted, eliminated, usedHint, version, feedback } = state;
  return {
    phase, round, exhausted, eliminated, usedHint, version, feedback,
    elapsed: Math.max(0, (state.finishedAt ?? now) - state.startedAt),
    rounds: puzzle.rounds.slice(0, round),
    found: phase === 'vote' ? null : puzzle.undercover,
    hint: usedHint ? puzzle.hint : null,
    answer: phase === 'solved' ? { good: puzzle.good.slice(0, 2), other: puzzle.other } : null,
  };
}
