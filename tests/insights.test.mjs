import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { analyse, NEEDED } from '../src/lib/insights.ts';
import { FOCUS, FREE, methodOf } from '../src/lib/method.ts';
import { weekStart } from '../src/lib/progress.ts';
import { defaultRange, progressionHint } from '../src/lib/training.ts';

const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const DAY = 864e5;
const now = new Date(2026, 5, 10, 12).getTime();
const bench = 'press-banca-barra';
const squat = 'sentadilla-trasera-barra';
const row = 'remo-inclinado-barra';
const curl = 'curl-biceps-barra-z';
const sets = (n, kg, reps, rir) => Array.from({ length: n }, (_, i) => ({ id: `${i}`, kg, reps, rir, done: true }));
const entry = (exerciseId, s) => ({ id: exerciseId, exerciseId, sets: s });
const day = (ago, ...exercises) => ({ id: `d${ago}`, name: 'x', startedAt: now - ago * DAY, finishedAt: now - ago * DAY + 36e5, exercises });
const run = (workouts, o = {}) => analyse(workouts, byId, { now, method: FOCUS, ...o });
const find = (r, id) => r.insights.find((i) => i.id === id);
// Twice a week for `weeks` weeks, oldest first.
const weeks = (n, make) => Array.from({ length: n * 2 }, (_, i) => day((n * 2 - 1 - i) * 3.5 + 1, ...make(i)));

test('no opina hasta tener entrenos suficientes', () => {
  const few = Array.from({ length: NEEDED - 1 }, (_, i) => day(i + 1, entry(bench, sets(3, 60, 10, 1))));
  assert.deepEqual(run(few), { sessions: NEEDED - 1, insights: [] });
  assert.equal(run([...few, { ...day(5, entry(bench, sets(3, 60, 10, 1))), finishedAt: undefined }]).sessions, NEEDED - 1);
  assert.deepEqual(run([]), { sessions: 0, insights: [] });
});

test('el mismo estancamiento recibe un consejo distinto según el esfuerzo, el volumen y el orden', () => {
  const advice = (n, rir, before = () => []) => {
    const i = find(run(weeks(7, (i) => [...before(i), entry(bench, sets(n, 60, 10, rir))])), `freno-${bench}`);
    return i?.title;
  };
  assert.match(advice(7, 4), /apura más/);
  assert.match(advice(7, 0), /deja de ir al fallo/);
  assert.match(advice(3, 1), /añádele series/);
  assert.match(advice(13, 1), /quítale series/);
  assert.match(advice(7, 1, (i) => [squat, row, curl].map((id) => entry(id, sets(3, 40 + i, 10, 1)))), /ponlo antes/);
  assert.match(advice(7, undefined), /apunta el RIR/);
  assert.match(advice(7, 1), /cambia de variante/);
});

test('perdiendo peso, aguantar la fuerza es buena noticia y no un freno', () => {
  const flat = weeks(7, () => [entry(bench, sets(7, 60, 10, 1))]);
  const r = run(flat, { bodyweights: [{ t: now - 28 * DAY, kg: 80 }, { t: now - DAY, kg: 77 }] });
  assert.ok(find(r, 'dieta'));
  assert.ok(!find(r, `freno-${bench}`));
});

test('si todo cae en días distintos es cansancio; si cae en un solo día, no', () => {
  const steady = weeks(4, () => [bench, squat, row].map((id) => entry(id, sets(4, 80, 10, 1)))).slice(0, -2);
  const bad = (id) => entry(id, sets(4, 70, 10, 1));
  const r = run([...steady, day(3, bad(bench), bad(squat)), day(1, bad(row))]);
  assert.equal(r.insights[0].id, 'fatiga');
  assert.ok(!r.insights.some((i) => i.id.startsWith('bajo-')), 'no pide más series a quien está cansado');
  assert.ok(!find(run([...steady, day(1, bad(bench), bad(squat), bad(row))]), 'fatiga'));
});

test('el volumen se sube poco a poco, y sin prisa si ya progresa', () => {
  const r = run(weeks(4, () => [entry(bench, sets(3, 60, 10, 1)), entry(squat, sets(6, 90, 10, 1))]));
  const chest = run(weeks(4, () => [entry(bench, sets(3, 60, 10, 1))].concat([squat, row, 'press-militar-barra', curl, 'hip-thrust-barra', 'curl-femoral-tumbado-maquina', 'extension-triceps-polea-cuerda', 'elevaciones-talones-pie-maquina'].map((id) => entry(id, sets(7, 40, 10, 1))))));
  assert.match(find(chest, 'bajo-pecho').title, /sube a 8 series/);
  assert.match(find(chest, 'bajo-pecho').why, /poco a poco/);
  assert.equal(r.insights.filter((i) => i.id.startsWith('bajo-')).length, 2);
  const up = run(weeks(4, (i) => [entry(bench, sets(3, 60 + i * 2, 10, 1))].concat([squat, row, 'press-militar-barra', curl, 'hip-thrust-barra', 'curl-femoral-tumbado-maquina', 'extension-triceps-polea-cuerda', 'elevaciones-talones-pie-maquina'].map((id) => entry(id, sets(7, 40, 10, 1))))));
  assert.match(find(up, 'bajo-pecho').why, /no hay prisa/);
  assert.ok(find(up, `sube-${bench}`));
});

test('aprende el volumen que mejor le va a cada uno', () => {
  // Weeks alternate 6 and 16 sets; strength moves up only after the 16-set ones.
  let kg = 60;
  const log = Array.from({ length: 12 }, (_, w) => {
    const many = w % 2 === 1;
    const d = day((11 - w) * 7 + 1, entry(bench, sets(many ? 16 : 6, kg, 10, 1)));
    if (many) kg += 3;
    return d;
  });
  const own = find(run(log), 'tuyo-pecho');
  assert.match(own.title + own.why, /16/);
  assert.match(own.why, /que con 6/);
});

test('avisa del esfuerzo, del reparto y de las repeticiones, según el método y el objetivo', () => {
  const easy = weeks(4, () => [entry(bench, sets(6, 60, 10, 3))]);
  assert.ok(find(run(easy), 'esfuerzo'));
  assert.ok(find(run(easy, { method: FREE }), 'esfuerzo-bien'), 'RIR 3 vale fuera del modo Focus');
  const once = [22, 15, 8, 1].map((ago) => day(ago, entry(bench, sets(14, 60, 5, 1))));
  assert.ok(find(run(once), 'reparte-pecho'));
  assert.match(find(run(once), 'reps').why, /abajo/);
  assert.ok(!find(run(once, { method: FREE }), 'reps'));
  assert.ok(!find(run(once, { weekGoals: { [weekStart(now)]: { focus: 'fuerza', days: 3 } } }), 'reps'));
  assert.equal(run(once.map((w) => ({ ...w, startedAt: w.startedAt - 14 * DAY }))).insights[0].id, 'vuelta');
});

test('el modo Focus fija 8–12 repeticiones y avisa antes de que sobran', () => {
  assert.equal(methodOf(true), FOCUS);
  assert.deepEqual(FOCUS.landmarks.biceps, { mev: 8, mavLow: 12, mavHigh: 20, mrv: 24 });
  assert.equal(FOCUS.landmarks.antebrazos, FREE.landmarks.antebrazos);
  assert.deepEqual(defaultRange(byId[bench], FOCUS), [8, 12]);
  assert.deepEqual(defaultRange(byId[bench], FREE), [6, 10]);
  assert.deepEqual(defaultRange(byId['dominadas-pronas'], FOCUS), [8, 15]);
  const last = sets(3, 60, 10, 3);
  assert.deepEqual(progressionHint(last, [8, 12], byId[bench], undefined, FOCUS.rir[1]), { kind: 'subir', nextKg: 62.5, text: '⬆ Te sobraban repeticiones: prueba 62,5 kg' });
  assert.equal(progressionHint(last, [8, 12], byId[bench], undefined, FREE.rir[1]).kind, 'reps');
  assert.equal(progressionHint(sets(3, 60, 10, 2), [8, 12], byId[bench], undefined, 2).kind, 'reps');
});
