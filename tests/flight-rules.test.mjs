import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CEILING_LIMIT,
  CLEAR_POINTS,
  CLOSE_CALL_MARGIN,
  CLOSE_CALL_POINTS,
  FLOOR_LIMIT,
  GAP_MIN,
  GAP_START,
  HIT_HEIGHT,
  HIT_WIDTH,
  PLAYER_START_Y,
  advance,
  flap,
  gateBounds,
  gateKind,
  newRound,
  wingAngle,
} from '../casual/flight/rules.mjs';

test('newRound initializes valid player state and lookahead cloud gates', () => {
  const round = newRound({ random: () => 0.5, avatar: 'pig' });
  assert.equal(round.alive, true);
  assert.equal(round.score, 0);
  assert.equal(round.closeCalls, 0);
  assert.equal(round.player.y, PLAYER_START_Y);
  assert.ok(round.gates.length >= 3, 'should pre-populate multiple gates ahead');
  assert.equal(round.gates[0].kind, 'still');
  assert.equal(round.gates[0].gap, GAP_START);
});

test('gate progression introduces slide, stretch, and mixed gates while tightening gap', () => {
  assert.equal(gateKind(1, () => 0.5), 'still');
  assert.equal(gateKind(5, () => 0.5), 'slide');
  assert.equal(gateKind(9, () => 0.5), 'stretch');
  assert.equal(gateKind(13, () => 0.5), 'mixed');

  const round = newRound({ random: () => 0.5 });
  // Advance gate generation far ahead to verify GAP_MIN floor
  round.distance = 9000;
  advance(round, 0.01);
  const lateGate = round.gates.at(-1);
  assert.ok(lateGate.gap >= GAP_MIN - 0.001 && lateGate.gap <= GAP_START);
});

test('flap applies upward lift and wing flap animation', () => {
  const round = newRound({ random: () => 0.5 });
  assert.equal(flap(round), true);
  advance(round, 0.04);
  assert.ok(round.player.velocity < 0, 'player should move upward after flap');
  assert.ok(round.player.y < PLAYER_START_Y, 'player y should rise');
  assert.ok(wingAngle(round) < 0, 'wing should flap downward during stroke');
});

test('clearing a gate cleanly awards 1 point without triggering a close call', () => {
  const round = newRound({ random: () => 0.5 });
  const gate = round.gates[0];
  gate.kind = 'still';
  gate.shift = 0;
  gate.stretch = 0;
  gate.center = 200;
  gate.gap = 140; // top = 130, bottom = 270
  gate.distance = 10;

  let clearedEvents = [];
  for (let i = 0; i < 15; i++) {
    round.player.y = 200;
    round.player.velocity = 0;
    const ev = advance(round, 0.03);
    clearedEvents.push(...ev.cleared);
  }

  assert.equal(round.alive, true);
  assert.equal(round.score, CLEAR_POINTS);
  assert.equal(round.closeCalls, 0);
  assert.equal(clearedEvents.length, 1);
  assert.equal(clearedEvents[0].closeCall, false);
  assert.equal(clearedEvents[0].points, CLEAR_POINTS);
});

test('clearing a gate with a close call awards 2 points', () => {
  const round = newRound({ random: () => 0.5 });
  const gate = round.gates[0];
  gate.kind = 'still';
  gate.shift = 0;
  gate.stretch = 0;
  gate.center = 200;
  gate.gap = 140; // top = 130, bottom = 270
  gate.distance = 10;

  // Position player near upper lip within CLOSE_CALL_MARGIN (top = 130, player top = y - HIT_HEIGHT)
  const clearance = CLOSE_CALL_MARGIN - 5;
  round.player.y = 130 + HIT_HEIGHT + clearance;
  round.player.velocity = 0;

  // Keep player roughly level across the gate by placing distance so it passes quickly
  let clearedEvents = [];
  for (let i = 0; i < 15; i++) {
    round.player.y = 130 + HIT_HEIGHT + clearance;
    round.player.velocity = 0;
    const ev = advance(round, 0.03);
    clearedEvents.push(...ev.cleared);
  }

  assert.equal(round.alive, true);
  assert.equal(round.score, CLOSE_CALL_POINTS);
  assert.equal(round.closeCalls, 1);
  assert.equal(clearedEvents.length, 1);
  assert.equal(clearedEvents[0].closeCall, true);
  assert.equal(clearedEvents[0].points, CLOSE_CALL_POINTS);
});

test('colliding with gate pillar or floor/ceiling ends round with impact details', () => {
  // 1. Gate collision
  const r1 = newRound({ random: () => 0.5 });
  const gate = r1.gates[0];
  gate.shift = 0;
  gate.stretch = 0;
  gate.center = 260;
  gate.gap = 120; // top = 200
  gate.distance = 0;
  r1.player.y = 180; // clearly above top=200

  const ev1 = advance(r1, 0.016);
  assert.equal(r1.alive, false);
  assert.ok(ev1.impact);
  assert.equal(ev1.impact.side, 'upper');
  assert.equal(ev1.impact.gate, gate);

  // 2. Floor collision
  const r2 = newRound({ random: () => 0.5 });
  r2.gates.length = 0;
  r2.nextGateDistance = 99999;
  r2.player.y = FLOOR_LIMIT - 1;
  r2.player.velocity = 300;
  const ev2 = advance(r2, 0.05);
  assert.equal(r2.alive, false);
  assert.equal(ev2.impact.side, 'lower');
  assert.equal(ev2.impact.gate, null);
  assert.equal(r2.player.y, FLOOR_LIMIT);

  // 3. Ceiling collision
  const r3 = newRound({ random: () => 0.5 });
  r3.gates.length = 0;
  r3.nextGateDistance = 99999;
  r3.player.y = CEILING_LIMIT + 1;
  r3.player.velocity = -300;
  const ev3 = advance(r3, 0.05);
  assert.equal(r3.alive, false);
  assert.equal(ev3.impact.side, 'upper');
  assert.equal(r3.player.y, CEILING_LIMIT);
});

test('gateBounds centers relative to player distance', () => {
  const gate = {
    distance: 300,
    center: 200,
    gap: 150,
    shift: 0,
    stretch: 0,
    phase: 0,
    rate: 1,
  };
  const b = gateBounds(gate, 0, 100);
  assert.equal(b.x, 200);
  assert.equal(b.top, 125);
  assert.equal(b.bottom, 275);
  assert.ok(b.right - b.left > HIT_WIDTH * 2);
});
