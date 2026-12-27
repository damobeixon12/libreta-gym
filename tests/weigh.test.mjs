import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askWeight, putOff, weighDue } from '../src/lib/weigh.ts';

const at = (m, d, h = 10) => new Date(2026, m - 1, d, h).getTime();
const data = (p = {}, settings = {}) => ({
  bodyweights: [{ t: at(3, 5), kg: 75 }], workouts: [], ...p, settings: { weighIn: true, demo: false, onboarded: true, ...settings },
});

test('toca pesarse al mes del último peso, no antes', () => {
  assert.equal(weighDue(data(), at(4, 4)), false);
  assert.equal(weighDue(data(), at(4, 5)), true);
  const simulated = data({ bodyweights: [{ t: at(3, 5), kg: 75 }, { t: at(4, 1), kg: 76, sim: true }] });
  assert.equal(weighDue(simulated, at(4, 5)), true);
});

test('sin ningún peso cuenta desde el primer entreno, y recién instalada no pregunta', () => {
  const w = (d) => ({ startedAt: at(3, d), finishedAt: at(3, d, 11) });
  assert.equal(weighDue(data({ bodyweights: [], workouts: [w(20), w(8)] }), at(4, 8)), true);
  assert.equal(weighDue(data({ bodyweights: [], workouts: [w(20), w(8)] }), at(4, 7)), false);
  assert.equal(weighDue(data({ bodyweights: [] }), at(9, 1)), false);
});

test('no pregunta si está apagado, con datos de ejemplo, a mitad de sesión o si te has saltado el mes', () => {
  assert.equal(weighDue(data({}, { weighIn: false }), at(6, 1)), false);
  assert.equal(weighDue(data({}, { demo: true }), at(6, 1)), false);
  assert.equal(askWeight(data({ workouts: [{ startedAt: at(6, 1) }] }), at(6, 1)), false);
  assert.equal(weighDue(data({}, { weighFrom: at(4, 6) }), at(5, 5)), false);
  assert.equal(weighDue(data({}, { weighFrom: at(4, 6) }), at(5, 6)), true);
});

test('posponer avisa a las 8 cada x días y vuelve a preguntar esa misma mañana', () => {
  const now = at(4, 5, 19);
  const { until, reminders } = putOff(now, 3, 2);
  assert.deepEqual(reminders, [at(4, 8, 8), at(4, 11, 8)]);
  const later = data({}, { weighSnooze: until });
  assert.equal(askWeight(later, at(4, 7, 20)), false);
  assert.equal(askWeight(later, at(4, 8, 7)), true);
  assert.equal(weighDue(later, at(4, 6)), true); // los avisos siguen en pie mientras tanto
});
