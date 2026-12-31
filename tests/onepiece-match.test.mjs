import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { localDatabase } from '../scripts/onepiece-local-db.mjs';
import { d1Store } from '../cloudflare/d1-store.mjs';
import handler from '../server/functions/onepiece-match.mjs';
import questions from '../server/data/onepiece-questions.json' with { type: 'json' };
import englishPrompts from '../server/data/onepiece-prompts.en.json' with { type: 'json' };
import englishLabels from '../server/data/onepiece-options.en.json' with { type: 'json' };
import japanesePrompts from '../server/data/onepiece-prompts.ja.json' with { type: 'json' };
import japaneseLabels from '../server/data/onepiece-options.ja.json' with { type: 'json' };
import koreanPrompts from '../server/data/onepiece-prompts.ko.json' with { type: 'json' };
import koreanLabels from '../server/data/onepiece-options.ko.json' with { type: 'json' };
import { countryLeaderboard } from '../server/lib/onepiece-standings.mjs';

function setup(t, random = 0) {
  const db = localDatabase();
  t.after(() => db.close());
  const getStore = name => d1Store(db, name);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(Math, 'random', typeof random === 'function' ? random : () => random);
  const player = (country, token) => async move => {
    const request = new Request('https://example.com/api/onepiece-match', {
      method: move ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + token.repeat(64), 'content-type': 'application/json' },
      body: move && JSON.stringify(move),
    });
    const response = await handler(request, { getStore, clientCountry: country });
    assert.equal(response.status, 200);
    return response.json();
  };
  const a = player('CN', 'a');
  const b = player('JP', 'b');
  async function prepare(matchId) {
    assert.equal((await a({ action: 'join', matchId })).phase, 'queued');
    const match = await b({ action: 'join', matchId });
    assert.equal(match.phase, 'preparing');
    assert.equal(match.question, undefined);
    assert.equal(match.total, 10);
    assert.ok(match.images.length <= match.total);
    assert.deepEqual((await a()).images, match.images);
    return match.matchId;
  }
  async function start(previous) {
    const matchId = await prepare(previous);
    const ready = { action: 'ready', matchId };
    assert.equal((await a(ready)).ready, true);
    assert.equal((await a(ready)).phase, 'preparing');
    const round = await b(ready);
    assert.equal(round.phase, 'round');
    assert.equal(round.deadline - round.startedAt, 10_000);
    assert.equal(round.correctAnswer, undefined);
    assert.equal(round.question.correct, undefined);
    assert.deepEqual(round.question, (await a()).question);
    assert.equal((await b(pick(round))).index, 0);
    now = round.startedAt;
    return round;
  }
  return { a, b, player, prepare, start, advance: ms => { now += ms; } };
}

test('all questions have unique IDs, four distinct answers and valid source images', async () => {
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  for (const q of questions) {
    assert.ok(q.prompt && q.rank);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options[q.correct]);
    for (const label of q.options) {
      assert.ok(label.trim() && !q.prompt.includes(label), `${q.id} contains a clue from its choices: ${label}`);
    }
    if (q.image) {
      const file = await readFile(new URL('..' + q.image, import.meta.url));
      assert.equal(file.toString('ascii', 8, 12), 'WEBP');
    }
  }
});

test('two players from the same country cannot match', async t => {
  const { a, player } = setup(t);
  const join = { action: 'join' };
  assert.equal((await a(join)).phase, 'queued');
  assert.equal((await player('CN', 'c')(join)).phase, 'queued');
  assert.equal((await a({ action: 'cancel' })).phase, 'idle');
  assert.equal((await player(null, 'd')(join)).phase, 'idle');
});

function pick(round, right = true) {
  const q = questions.find(q => q.id === round.question.id);
  const label = q.options[(q.correct + (right ? 0 : 1)) % 4];
  const answer = round.question.options.find(option => option.label === label).value;
  return { action: 'answer', matchId: round.matchId, index: round.index, answer };
}

test('options are shuffled once per duel and both players see the same order after polling', async t => {
  const { a, b, start } = setup(t, 0);
  const { question } = await start();
  const source = questions.find(q => q.id === question.id);
  const labels = question.options.map(option => option.label);
  assert.notDeepEqual(labels, source.options);
  assert.deepEqual(new Set(labels), new Set(source.options));
  assert.deepEqual((await a()).question, question);
  assert.deepEqual((await b()).question, question);
});

test('closely related alternatives remain together in specialized questions', () => {
  const groups = [
    [['729', '1079'], ['凯撒·库朗', '贝加庞克', '奎因', '文斯莫克·伽治']],
    [['410', '545', '569', '1055'], ['莫里', '卡拉斯', '林德伯格', '贝洛·贝蒂']],
    [['872', '921', '977', '1024'], ['盖达兹', '修罗', '欧姆', '莎德利']],
    [['950', '1080'], ['九里', '白舞', '铃后', '兔碗']],
  ];
  for (const [ids, names] of groups) {
    for (const id of ids) assert.deepEqual(new Set(questions.find(q => q.id === id).options), new Set(names));
  }
});

test('one player can finish while the other is still on question one', async t => {
  const { a, b, start, advance } = setup(t);
  const first = await start();
  assert.ok(first.question.image);
  const ordered = [];
  let current = first;
  for (let i = 0; i < 10; i++) {
    assert.equal(current.index, i);
    assert.equal(current.deadline - current.startedAt, 10000);
    assert.equal(current.opponentIndex, 0);
    assert.equal(current.review, undefined);
    ordered.push(current.question);
    advance(500);
    current = await a(pick(current, i !== 0));
    if (i === 0) assert.equal((await a(pick(first))).index, 1);
  }
  assert.equal(new Set(ordered.map(q => q.id)).size, 10);
  assert.equal(new Set(ordered.map(q => q.rank)).size, 1);
  assert.equal(ordered.filter(q => q.image).length, 7);
  assert.equal(current.phase, 'waiting');
  assert.equal(current.yourScore, 9);
  assert.equal(current.yourTime, 5000);
  assert.equal(current.opponentScore, undefined);
  assert.equal(current.outcome, undefined);
  assert.equal((await a()).yourScore, 9);
  assert.equal(current.review, undefined);
  current = await b();
  assert.equal(current.index, 0);
  assert.equal(current.opponentIndex, 10);
  for (const q of ordered) {
    assert.deepEqual(current.question, q);
    advance(550);
    current = await b(pick(current));
  }
  assert.equal(current.outcome, 'win');
  assert.equal(current.reason, 'score');
  assert.equal(current.yourScore, 10);
  assert.equal(current.opponentScore, 9);
  assert.equal(current.yourTime, 10500);
  assert.equal(current.opponentTime, 5000);
  assert.equal(current.review.length, 10);
  for (const [i, item] of current.review.entries()) {
    assert.equal(item.yours, item.correct);
    assert.equal(item.en.yours, item.en.correct);
    assert.equal(item.en.prompt, ordered[i].promptEn);
    assert.equal(item.en.correct, englishLabels[item.correct]);
    assert.equal(item.en.theirs, englishLabels[item.theirs]);
  }
  assert.equal((await a()).outcome, 'loss');
  assert.equal((await b(pick(first))).leaderboard[0].games, 1);
  const next = await start(first.matchId);
  assert.notEqual(next.matchId, first.matchId);
  // A fresh random draw can repeat a question from a previous match.
  assert.equal(next.question.id, first.question.id);
  assert.equal((await a(pick(first))).index, 0);
});

test('same score uses total time and duplicate submissions do not advance twice', async t => {
  const { a, b, start, advance } = setup(t, 0.7);
  let q = await start();
  assert.equal(q.question.image, undefined);
  for (let i = 0; i < 10; i++) {
    advance(300);
    const move = pick(q);
    const [response, duplicate] = await Promise.all([a(move), a(move)]);
    assert.equal(duplicate.index, response.index);
    advance(120);
    q = await b(move);
  }
  assert.equal(q.reason, 'speed');
  assert.equal(q.outcome, 'loss');
  assert.equal(q.yourTime - q.opponentTime, 120);
  assert.equal((await a()).leaderboard[0].games, 1);
});

test('simultaneous submissions, including all incorrect, still yield a single winner', async t => {
  const { a, b, start, advance } = setup(t);
  let round = await start();
  for (let i = 0; i < 10; i++) {
    advance(500);
    const move = pick(round, false);
    await Promise.all([a(move), b(move)]);
    round = await a();
  }
  assert.deepEqual([round.outcome, (await b()).outcome].sort(), ['loss', 'win']);
  assert.equal(round.reason, 'order');
  assert.equal(round.leaderboard[0].games, 1);
});

test('missing images and unattended players do not affect standings', async t => {
  const { a, b, prepare, start, advance } = setup(t);
  const id = await prepare();
  await a({ action: 'ready', matchId: id });
  advance(15001);
  const expired = await b();
  assert.equal(expired.reason, 'load-timeout');
  assert.deepEqual(expired.review, []);
  const next = await start(id);
  advance(100000);
  assert.equal((await a(pick(next))).reason, 'no-answers');
  const last = await start(next.matchId);
  await b(pick(last));
  advance(100000);
  assert.equal((await a(pick(last))).reason, 'timeout');
  assert.equal((await b()).outcome, 'win');
  assert.deepEqual((await b()).leaderboard, []);
});

test('timeouts skip only expired questions and settle only once on simultaneous polls', async t => {
  const { a, b, start, advance } = setup(t);
  const first = await start();
  advance(1000);
  await a(pick(first));
  advance(9000);
  const second = await b(pick(first));
  assert.equal(second.index, 1);
  assert.equal(second.startedAt, first.deadline);
  assert.equal((await a()).deadline - second.startedAt, 1000);
  advance(1500);
  await b(pick(second));
  assert.equal((await a()).index, 2);
  advance(90000);
  const [left, right] = await Promise.all([a(), b()]);
  assert.equal(left.reason, 'speed');
  assert.equal(left.yourTime, 91000);
  assert.equal(right.yourTime, 91500);
  assert.equal(right.review[0].yours, null);
  assert.equal(right.review[0].en.yours, null);
  assert.equal((await a()).leaderboard[0].games, 1);
});

test('English covers every prompt and choice without giving away a choice', () => {
  assert.equal(Object.keys(englishPrompts).length, questions.length);
  for (const q of questions) {
    const prompt = englishPrompts[q.id];
    assert.ok(prompt?.endsWith('?') && !/\p{Script=Han}/u.test(prompt), q.id);
    const labels = q.options.map(label => englishLabels[label]);
    assert.equal(new Set(labels).size, 4, q.id);
    for (const label of labels) {
      assert.ok(label?.trim() && !/\p{Script=Han}/u.test(label), q.id);
      const words = text => ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
      assert.ok(!words(prompt).includes(words(label)), q.id + ' hints at ' + label);
    }
  }
});

test('Japanese and Korean cover every prompt and choice without giving away a choice', () => {
  assert.equal(Object.keys(japanesePrompts).length, questions.length);
  assert.equal(Object.keys(koreanPrompts).length, questions.length);
  for (const q of questions) {
    const promptJa = japanesePrompts[q.id];
    const promptKo = koreanPrompts[q.id];
    assert.ok(promptJa?.endsWith('？'), `${q.id} JA prompt should end with ？`);
    assert.ok(promptKo?.endsWith('?') && !/\p{Script=Han}/u.test(promptKo), `${q.id} KO prompt invalid`);

    const labelsJa = q.options.map(label => japaneseLabels[label]);
    const labelsKo = q.options.map(label => koreanLabels[label]);
    assert.equal(new Set(labelsJa).size, 4, `${q.id} JA options not distinct`);
    assert.equal(new Set(labelsKo).size, 4, `${q.id} KO options not distinct`);

    for (const label of labelsJa) {
      assert.ok(label?.trim(), `${q.id} empty JA label`);
      assert.ok(!promptJa.toLowerCase().includes(label.toLowerCase()), `${q.id} JA hints at ${label}`);
    }
    for (const label of labelsKo) {
      assert.ok(label?.trim() && !/\p{Script=Han}/u.test(label), `${q.id} invalid KO label`);
      assert.ok(!promptKo.toLowerCase().includes(label.toLowerCase()), `${q.id} KO hints at ${label}`);
    }
  }
});

test('the last bank entry can lead a match, and zero pictures need no preparation downloads', async t => {
  const indices = questions.map((q, i) => q.image ? null : i).filter(i => i !== null).slice(-10).reverse();
  let call = 0;
  const { prepare, a, b } = setup(t, () => {
    const slot = Math.floor(call / 4);
    return call++ % 4 === 0 ? (indices[slot] - slot + 0.5) / (questions.length - slot) : 0;
  });
  const matchId = await prepare();
  assert.deepEqual((await a()).images, []);
  const move = { action: 'ready', matchId };
  await a(move);
  const { question } = await b(move);
  assert.equal(question.id, questions.at(-1).id);
  assert.equal(question.promptEn, englishPrompts[question.id]);
  assert.equal(question.promptJa, japanesePrompts[question.id]);
  assert.equal(question.promptKo, koreanPrompts[question.id]);
  for (const choice of question.options) {
    assert.equal(choice.labelEn, englishLabels[choice.label]);
    assert.equal(choice.labelJa, japaneseLabels[choice.label]);
    assert.equal(choice.labelKo, koreanLabels[choice.label]);
  }
});

test('a skipped last question shows the early finisher their own score', async t => {
  const { start, advance, a, b } = setup(t);
  let round = await start();
  for (let i = 0; i < 9; i++) {
    advance(100);
    round = await a(pick(round));
  }
  advance(10000);
  const mine = await a();
  assert.equal(mine.phase, 'waiting');
  assert.equal(mine.yourTime, 10900);
  assert.equal(mine.yourScore, 9);
  assert.equal(mine.review, undefined);
  assert.equal((await b()).opponentScore, undefined);
});

test('unqualified countries have no rank and tied ratings share a place', () => {
  assert.deepEqual(countryLeaderboard({}), []);
  const rows = countryLeaderboard({
    CN: { wins: 4, draws: 0, losses: 0 },
    US: { wins: 3, draws: 0, losses: 2 },
    JP: { wins: 3, draws: 0, losses: 2 },
    GB: { wins: 1, draws: 0, losses: 4 },
  });
  assert.deepEqual(rows.map(row => row.rank), [1, 1, 3, null]);
  assert.equal(rows.at(-1).score, null);
});
