import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { MUSCLE_TARGETS, sessionResult, weekCoach } from '../src/lib/coach.ts';

const byId = Object.fromEntries(EXERCISES.map(exercise => [exercise.id, exercise]));
const bench = 'press-banca-barra';
const squat = 'sentadilla-trasera-barra';
const row = 'remo-inclinado-barra';
const overhead = 'press-militar-barra';
const pullup = 'dominadas-pronas';
const minute = 60_000;
const day = 24 * 60 * minute;
const start = new Date(2026, 0, 5).getTime();

const set = (kg, reps, extra = {}) => ({ id: 'set', kg, reps, done: true, ...extra });
const exercise = (id, sets) => ({ id, exerciseId: id, sets });
const workout = (days, exercises, extra = {}) => {
  const startedAt = start + days * day;
  return { id: String(days), name: 'Entrenamiento', startedAt, finishedAt: startedAt + 60 * minute, exercises, ...extra };
};

test('la sesión excluye calentamientos e incompletas y detecta solo récords frente a todo el historial previo', () => {
  const old = workout(-150, [exercise(bench, [set(100, 1)]), exercise(squat, [set(90, 1)])]);
  const last = workout(-3, [exercise(bench, [set(80, 1)]), exercise(squat, [set(80, 1), set(190, 1, { warmup: true })])]);
  const current = workout(1, [
    exercise(bench, [set(100, 1, { rir: 0 }), set(120, 1, { warmup: true, rir: 0 })]),
    exercise(squat, [set(95, 1), set(100, 1, { rir: 0 }), set(200, 1, { done: false, rir: 5 })]),
    exercise(row, [set(50, 5, { rir: 5 })]),
    exercise(overhead, [set(20, 1, { warmup: true })]),
  ]);
  const demo = workout(-4, [exercise(squat, [set(120, 1)])], { demo: true });
  const unfinished = workout(-2, [exercise(squat, [set(120, 1)])], { finishedAt: undefined });
  const future = workout(3, [exercise(squat, [set(120, 1)])]);
  const result = sessionResult(current, [current, last, future, demo, old, unfinished], byId);
  assert.equal(result.durationMin, 60);
  assert.equal(result.exercises, 3);
  assert.equal(result.workSets, 4);
  assert.equal(result.effectiveSets, 3);
  assert.equal(result.failureSets, 2);
  assert.equal(result.avgRir, 5 / 3);
  assert.equal(result.volumeKg, 545);
  assert.deepEqual(result.records, [{ exerciseId: squat, name: byId[squat].name, e1rm: 100, prev: 90 }]);
  assert.ok(result.intensityWhy.some(line => line.includes('1,7')));
});

test('el récord de dominadas usa el peso corporal del perfil y el lastre', () => {
  const old = workout(-1, [exercise(pullup, [set(undefined, 1)])]);
  const current = workout(1, [exercise(pullup, [set(5, 1)])]);
  const result = sessionResult(current, [old], byId, { bodyweight: 62, sex: 'mujer' });
  assert.deepEqual(result.records, [{ exerciseId: pullup, name: byId[pullup].name, e1rm: 67, prev: 62 }]);
  assert.equal(result.volumeKg, 0);
  assert.equal(result.volumeChangePct, undefined);
  assert.equal(result.avgRir, undefined);
});

test('el volumen compara cada ejercicio con su última sesión, incluso si fueron días distintos', () => {
  const previousBench = workout(-3, [exercise(bench, [set(40, 5), set(150, 5, { warmup: true })])]);
  const previousRow = workout(-2, [exercise(row, [set(30, 10)])]);
  const unrelated = workout(-1, [exercise(squat, [set(90, 5)])]);
  const current = workout(1, [
    exercise(bench, [set(30, 4)]), exercise(bench, [set(30, 4)]), exercise(row, [set(32, 10)]),
    exercise(overhead, [set(20, 5)]), exercise(pullup, [set(12, 8)]),
  ]);
  const result = sessionResult(current, [previousBench, unrelated, previousRow], byId);
  assert.equal(result.exercises, 4);
  assert.equal(result.volumeKg, 660);
  assert.equal(result.volumeChangePct, 12);
  assert.ok(result.intensityWhy.some(line => line.includes('+12 %')));
  assert.equal(sessionResult(current, [unrelated], byId).volumeChangePct, undefined);
});

test('muchas series al fallo dan Brutal y una tanda con RIR 5 sigue siendo Suave', () => {
  const intense = workout(0, [exercise(bench, Array.from({ length: 20 }, () => set(60, 8, { rir: 0 })))], { mood: 'mal' });
  const easy = workout(1, [exercise(bench, Array.from({ length: 20 }, () => set(30, 8, { rir: 5 })))], { mood: 'prime' });
  const hardResult = sessionResult(intense, [], byId);
  assert.equal(hardResult.intensityLabel, 'Brutal');
  assert.equal(hardResult.failureSets, 20);
  assert.ok(hardResult.moodNote);
  assert.ok(hardResult.intensityWhy.length >= 2 && hardResult.intensityWhy.length <= 4);
  const easyResult = sessionResult(easy, [], byId);
  assert.equal(easyResult.intensityLabel, 'Suave');
  assert.equal(easyResult.effectiveSets, 0);
  assert.ok(easyResult.moodNote);
});

test('una semana vacía ofrece un mensaje amable y excluye las sesiones fuera del intervalo y las abiertas', () => {
  const goal = { focus: 'musculo', days: 4 };
  const benchWork = [exercise(bench, [set(50, 8)])];
  const result = weekCoach([workout(-1, benchWork), workout(7, benchWork), workout(1, benchWork, { finishedAt: undefined })], byId, start, goal);
  assert.equal(result.start, start);
  assert.deepEqual(result.goal, goal);
  assert.equal(result.sessions, 0);
  assert.equal(result.score, 0);
  assert.equal(result.scoreLabel, 'Sin entrenos aún');
  assert.deepEqual(result.improve, []);
  assert.ok(result.missedNote);
  assert.doesNotMatch(result.missedNote, /racha/i);
});

test('dos días con buenas series puntúan bien de cuatro previstos y señalan el músculo que queda corto', () => {
  const sets = count => Array.from({ length: count }, () => set(50, 8, { rir: 2 }));
  const workouts = [workout(0, [exercise(bench, sets(3)), exercise(squat, sets(3))]),
    workout(3, [exercise(bench, sets(2)), exercise(squat, sets(3))])];
  const result = weekCoach(workouts, byId, start, { focus: 'musculo', days: 4 });
  assert.equal(result.sessions, 2);
  assert.ok(result.score >= 60);
  assert.match(result.missedNote, /2 de 4 días/);
  assert.doesNotMatch(result.missedNote, /racha/i);
  assert.ok(result.improve.some(line => line.includes('Pecho') && line.includes('5 series efectivas')));
  assert.ok(result.highlights.length <= 3);
  assert.deepEqual(MUSCLE_TARGETS.pecho, { mev: 8, mavLow: 12, mavHigh: 20 });
  assert.deepEqual(MUSCLE_TARGETS.cardio, { mev: 0, mavLow: 0, mavHigh: 0 });
  assert.equal(weekCoach(workouts, byId, start).score,
    weekCoach(workouts, byId, start, { focus: 'musculo', days: 2 }).score);
});

test('el coach limita las mejoras aunque haya muchos músculos con poco volumen', () => {
  const entries = [bench, squat, row, overhead, 'hip-thrust-barra'].map(id => exercise(id, [set(30, 8, { rir: 5 })]));
  const result = weekCoach([workout(0, entries)], byId, start);
  assert.equal(result.improve.length, 4);
  assert.ok(result.improve.some(line => line.includes('RIR ≤ 2')));
});

test('fuerza usa la semana inmediatamente anterior para detectar mejoras en básicos', () => {
  const goal = { focus: 'fuerza', days: 2 };
  const current = workout(1, [exercise(bench, [set(55, 5, { rir: 3 })])]);
  const previous = workout(-7, [exercise(bench, [set(50, 5, { rir: 3 })])]);
  const previousHigher = workout(-7, [exercise(bench, [set(60, 5, { rir: 3 })])]);
  const old = workout(-8, [exercise(bench, [set(90, 5, { rir: 3 })])]);
  const result = weekCoach([current, previous, old], byId, start, goal);
  assert.equal(result.sessions, 1);
  assert.ok(result.score > weekCoach([current, previousHigher, old], byId, start, goal).score);
  assert.ok(result.highlights.some(line => line.includes(byId[bench].name)));
});

test('mantenimiento valora la cobertura de grupos a medio MEV y separa el historial de muestra', () => {
  const entries = [bench, squat, row, overhead, 'hip-thrust-barra', 'peso-muerto-rumano-barra']
    .map(id => exercise(id, Array.from({ length: 2 }, () => set(45, 8, { rir: 3 }))));
  const goal = { focus: 'mantener', days: 2 };
  const result = weekCoach([workout(0, entries), workout(1, entries, { demo: true })], byId, start, goal);
  assert.equal(result.sessions, 1);
  assert.equal(result.score, 100);
  assert.deepEqual(result.improve, []);
});

test('el orden de los ejercicios cuenta en la nota y avisa si cambió respecto a la última vez', () => {
  const sets = n => Array.from({ length: n }, () => set(50, 8, { rir: 2 }));
  const at = (id, n, doneAt) => ({ ...exercise(id, sets(n)), doneAt });
  const fly = 'pullover-mancuerna';
  const first = workout(-3, [at(bench, 4, 1), at(fly, 4, 2)]);
  const last = workout(1, [at(bench, 4, 2), at(fly, 4, 1)]);
  const tired = sessionResult(last, [first], byId);
  assert.match(tired.orderNotes[0], /Press banca.*4 series de pecho antes \(la última vez, 0\)/);
  assert.ok(tired.intensity > sessionResult({ ...first, id: 'x' }, [], byId).intensity);
  // Sin horas (sesiones antiguas) no se inventa nada.
  const old = workout(2, [exercise(fly, sets(4)), exercise(bench, sets(4))]);
  assert.deepEqual(sessionResult(old, [first], byId).orderNotes, []);
});
