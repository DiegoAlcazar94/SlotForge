import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session, formatDuration } from '../src/Session.js';

const clock = () => { const c = { t: 1_000_000, now: () => c.t }; return c; };

test('una sesión nueva empieza a cero', () => {
  const s = new Session(clock().now);
  assert.deepEqual([s.staked, s.won, s.spins, s.net, s.elapsedMs], [0, 0, 0, 0, 0]);
});

test('el neto es lo ganado menos lo apostado', () => {
  const s = new Session(clock().now);
  s.stake(10); s.stake(10); s.win(3.33);
  assert.equal(s.spins, 2);
  assert.equal(s.staked, 20);
  assert.equal(s.net, -16.67);
  s.win(50);
  assert.equal(s.net, 33.33);
});

test('los premios no cuentan como tiradas', () => {
  const s = new Session(clock().now);
  s.win(100);
  assert.equal(s.spins, 0);
});

test('el tiempo se cuenta desde el inicio o desde reset()', () => {
  const c = clock(), s = new Session(c.now);
  c.t += 90_000;
  assert.equal(s.elapsedMs, 90_000);
  s.stake(5);
  s.reset();
  assert.deepEqual([s.elapsedMs, s.staked, s.spins], [0, 0, 0]);
});

test('formatDuration', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65_000), '01:05');
  assert.equal(formatDuration(59 * 60_000 + 59_999), '59:59');
  assert.equal(formatDuration(3_600_000 + 7 * 60_000 + 5_000), '1:07:05');
  assert.equal(formatDuration(-5), '00:00');
});
