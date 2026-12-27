import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysOf, fmtClock, isoDate, moveSession } from '../src/lib/dates.ts';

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

test('el calendario va de martes a martes, de un año a otro y por meses enteros', () => {
  const tue = new Date(2026, 3, 14, 20).getTime(); // martes 14 de abril
  const iso = (l) => [isoDate(l[0]), isoDate(l.at(-1)), l.length];
  assert.deepEqual(iso(daysOf('week', tue)), ['2026-04-07', '2026-04-14', 8]);
  assert.deepEqual(iso(daysOf('month', tue)), ['2026-04-01', '2026-04-30', 30]);
  assert.deepEqual(iso(daysOf('year', tue)), ['2025-04-14', '2026-04-14', 366]);
  const year = daysOf('year', tue).map(isoDate);
  assert.equal(new Set(year).size, year.length); // los cambios de hora no repiten ni saltan días
});

test('el reloj de la sesión', () => {
  assert.equal(fmtClock(0), '0:00:00');
  assert.equal(fmtClock((3600 + 125) * 1000), '1:02:05');
});
