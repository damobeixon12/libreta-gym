import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveSession } from '../src/lib/dates.ts';

const at = (...a) => new Date(2026, 11, ...a).getTime();
const now = at(20, 12);
const w = { startedAt: at(18, 18, 30), finishedAt: at(18, 19, 30) };

test('cambiar el día o la hora mantiene la duración, y cambiar la duración mantiene el inicio', () => {
  assert.deepEqual(moveSession(w, { days: -1 }, now), { startedAt: at(17, 18, 30), finishedAt: at(17, 19, 30) });
  assert.deepEqual(moveSession(w, { hour: 9 }, now), { startedAt: at(18, 9, 30), finishedAt: at(18, 10, 30) });
  assert.deepEqual(moveSession(w, { minute: 5 }, now), { startedAt: at(18, 18, 5), finishedAt: at(18, 19, 5) });
  assert.deepEqual(moveSession(w, { minutes: 90 }, now), { startedAt: at(18, 18, 30), finishedAt: at(18, 20) });
});

test('un entreno no puede empezar en el futuro', () => {
  assert.deepEqual(moveSession(w, { days: 2 }, now), w);
});
