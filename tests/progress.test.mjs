import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chartSeries,
  compareSessions,
  compareWeeks,
  exerciseHistory,
  fmtNum,
  formatSet,
  lastPerformance,
  summarizeSets,
  weeklySummary,
  weekStart,
} from '../src/lib/progress.ts';

const set = (kg, reps, extra = {}) => ({ id: 'set', kg, reps, done: true, ...extra });
const entry = (exerciseId, sets) => ({ id: exerciseId, exerciseId, sets });
const workout = (id, startedAt, exercises, extra = {}) => ({
  id, name: id, startedAt, finishedAt: startedAt + 1, exercises, ...extra,
});

test('formatea números y series de los seis modos', () => {
  assert.equal(fmtNum(42.5), '42,5');
  assert.equal(fmtNum(40), '40');
  assert.equal(formatSet(set(40, 10), 'weight_reps'), '40 kg × 10');
  assert.equal(formatSet(set(undefined, 8), 'bodyweight'), 'PC × 8');
  assert.equal(formatSet(set(0, 8), 'bodyweight'), 'PC × 8');
  assert.equal(formatSet(set(10, 8), 'bodyweight'), 'PC +10 kg × 8');
  assert.equal(formatSet(set(20, 6), 'assisted'), '−20 kg asist. × 6');
  assert.equal(formatSet(set(undefined, 12), 'reps'), '12 reps');
  assert.equal(formatSet({ seconds: 45 }, 'duration'), '45 s');
  assert.equal(formatSet({ seconds: 90 }, 'duration'), '1 min 30 s');
  assert.equal(formatSet({ seconds: 60.1 }, 'duration'), '1 min 0,1 s');
  assert.equal(formatSet({ kg: 20, seconds: 45 }, 'duration'), '20 kg · 45 s');
  assert.equal(formatSet({ meters: 500 }, 'distance'), '500 m');
  assert.equal(formatSet({ meters: 500, seconds: 125 }, 'distance'), '500 m · 2:05');
  assert.equal(formatSet({ meters: 500.5, seconds: 125.1 }, 'distance'), '500,5 m · 2:05,1');
});

test('resume series iguales, distintas y únicas en el formato de su modo', () => {
  assert.equal(summarizeSets(Array(3).fill(set(40, 10)), 'weight_reps'), '3 series de 10 con 40 kg');
  assert.equal(summarizeSets([set(40, 10), set(42.5, 8), set(45, 6)], 'weight_reps'), '3 series: 40×10, 42,5×8, 45×6');
  assert.equal(summarizeSets([set(40, 10)], 'weight_reps'), '1 serie de 10 con 40 kg');
  assert.equal(summarizeSets(Array(3).fill(set(10, 8)), 'bodyweight'), '3 series de 8 con PC +10 kg');
  assert.equal(summarizeSets(Array(3).fill(set(undefined, 12)), 'reps'), '3 series de 12 reps');
  assert.equal(summarizeSets(Array(2).fill(set(undefined, undefined, { seconds: 45 })), 'duration'), '2 series de 45 s');
  assert.equal(summarizeSets([], 'weight_reps'), 'Sin series de trabajo');
});

test('los calentamientos y las series sin completar quedan fuera del resumen y de la comparación', () => {
  const warmup = set(10, 20, { warmup: true });
  const pending = set(90, 2, { done: false });
  const unset = set(50, 6, { done: undefined });
  assert.equal(summarizeSets([warmup, pending, unset], 'weight_reps'), 'Sin series de trabajo');
  assert.equal(summarizeSets([warmup, pending, set(40, 10)], 'weight_reps'), '1 serie de 10 con 40 kg');
  assert.deepEqual(compareSessions([warmup, set(40, 10)], [pending, set(40, 10)], 'weight_reps'), [
    'Mismas cargas y repeticiones que la vez anterior',
  ]);
});

test('el historial une las entradas repetidas y conserva solo sesiones terminadas con series de trabajo', () => {
  const first = entry('press', [set(20, 12, { warmup: true }), set(40, 10)]);
  const duplicate = entry('press', [set(45, 8)]);
  const old = workout('antigua', 10, [first]);
  const recent = workout('reciente', 20, [first, entry('remo', [set(30, 12)]), duplicate]);
  const noWork = workout('sin trabajo', 30, [entry('press', [set(50, 8, { done: false })])]);
  const unfinished = workout('en curso', 40, [first], { finishedAt: undefined });

  const history = exerciseHistory([old, noWork, recent, unfinished], 'press');
  assert.deepEqual(history.map(({ workout }) => workout.id), ['reciente', 'antigua']);
  assert.deepEqual(history[0].entry.sets, [...first.sets, ...duplicate.sets]);
  assert.equal(recent.exercises[0].sets.length, 2);
});

test('los historiales demo y personales quedan separados, también al buscar desde una sesión demo', () => {
  const press = entry('press', [set(40, 10)]);
  const personal = workout('personal', 10, [press]);
  const demo = workout('demo', 20, [press], { demo: true });
  const currentDemo = workout('demo actual', 30, [press], { demo: true, finishedAt: undefined });
  const explicitPersonal = workout('personal actual', 30, [press], { demo: false });

  assert.deepEqual(exerciseHistory([demo, personal], 'press').map(({ workout }) => workout.id), ['personal']);
  assert.deepEqual(exerciseHistory([demo], 'press').map(({ workout }) => workout.id), ['demo']);
  assert.equal(lastPerformance([personal, demo], 'press').workout.id, 'personal');
  assert.equal(lastPerformance([personal, demo], 'press', currentDemo).workout.id, 'demo');
  assert.equal(lastPerformance([personal, demo], 'press', explicitPersonal).workout.id, 'personal');
  assert.equal(lastPerformance([personal], 'press', currentDemo), undefined);
});

test('la sesión anterior empieza estrictamente antes de la actual y tiene un ID distinto', () => {
  const press = entry('press', [set(40, 10)]);
  const previous = workout('anterior', 10, [press], { finishedAt: 20 });
  const olderWithCurrentId = workout('actual', 15, [press]);
  const unfinished = workout('en curso', 19, [press], { finishedAt: undefined });
  const sameTime = workout('simultánea', 20, [press]);
  const current = workout('actual', 20, [press]);
  const next = workout('siguiente', 30, [press]);

  assert.equal(lastPerformance([next, sameTime, unfinished, current, previous, olderWithCurrentId], 'press', current).workout.id, 'anterior');
});

test('la gráfica ordena las fechas y calcula los máximos y el volumen de trabajo', () => {
  const older = workout('antigua', 10, [entry('press', [set(40, 10)])]);
  const newer = workout('reciente', 20, [entry('press', [
    set(100, 30, { warmup: true }), set(90, 20, { done: false }), set(45, 6), set(45, 8), set(40, 12),
  ])]);
  const history = exerciseHistory([older, newer], 'press');
  assert.deepEqual(chartSeries(history, 'weight_reps'), [
    { date: 10, topKg: 40, topReps: 10, bestReps: 10, volume: 400 },
    { date: 20, topKg: 45, topReps: 8, bestReps: 12, volume: 1110 },
  ]);
  assert.deepEqual(chartSeries(history, 'assisted')[1], { date: 20, topKg: 40, topReps: 12, bestReps: 12 });

  const cardio = workout('cardio', 30, [entry('remo', [
    set(undefined, undefined, { seconds: 60, meters: 500 }),
    set(undefined, undefined, { seconds: 70, meters: 450 }),
  ])]);
  assert.deepEqual(chartSeries(exerciseHistory([cardio], 'remo'), 'distance'), [{ date: 30, seconds: 70, meters: 500 }]);
});

test('la comparación puede sumar repeticiones cuando todas las series usan el mismo peso', () => {
  assert.deepEqual(compareSessions([set(40, 8), set(40, 8)], [set(40, 9), set(40, 9)], 'weight_reps'), [
    'Con el mismo peso (40 kg) hiciste 2 repeticiones más en total',
  ]);
});

test('la comparación describe el intercambio entre peso y repeticiones sin calificarlo como mejora', () => {
  const comparison = compareSessions([set(40, 10)], [set(45, 8)], 'weight_reps').join(' ');
  assert.match(comparison, /de 40 a 45 kg/);
  assert.match(comparison, /2 repeticiones menos/);
  assert.doesNotMatch(comparison, /mejor/i);
});

test('la comparación empareja series por orden e informa cuando cambia el número de series', () => {
  assert.deepEqual(compareSessions([set(40, 10), set(45, 8)], [set(40, 10), set(45, 7), set(45, 7)], 'weight_reps'), [
    'Serie 2: mismo peso, 1 repetición menos',
    'Hiciste 1 serie de trabajo más que la vez anterior',
  ]);

  assert.deepEqual(compareSessions([set(20, 6)], [set(15, 6)], 'assisted'), [
    'Serie 1: bajaste la asistencia de −20 kg asist. a −15 kg asist. con las mismas repeticiones',
  ]);
  assert.deepEqual(compareSessions([], [set(40, 10)], 'weight_reps'), ['No hay datos comparables']);
  assert.deepEqual(compareSessions([set(40, 10)], [set(80, 5, { warmup: true })], 'weight_reps'), ['No hay datos comparables']);
});

test('la comparación de distancia y duración informa de los cambios en ambas medidas', () => {
  const distance = compareSessions(
    [set(undefined, undefined, { meters: 500, seconds: 120 })],
    [set(undefined, undefined, { meters: 550, seconds: 135 })],
    'distance',
  ).join(' ');
  assert.match(distance, /50 metros más/);
  assert.match(distance, /15 segundos más/);
  assert.doesNotMatch(distance, /mejor/i);

  assert.deepEqual(compareSessions(
    [set(10, undefined, { seconds: 45 })],
    [set(10, undefined, { seconds: 46 })],
    'duration',
  ), ['Serie 1: hiciste 1 segundo más']);
});

test('weekStart devuelve el lunes a medianoche en hora local para domingo y lunes', () => {
  const sunday = new Date(2026, 11, 6, 18);
  const monday = new Date(2026, 11, 7, 9, 15);
  assert.equal(weekStart(sunday), new Date(2026, 10, 30).getTime());
  assert.equal(weekStart(monday.getTime()), new Date(2026, 11, 7).getTime());
  assert.equal(sunday.getHours(), 18);
});

test('el resumen semanal usa el intervalo local, cuenta ejercicios desconocidos y suma las series por músculo', () => {
  const start = new Date(2026, 11, 7).getTime();
  const end = new Date(2026, 11, 14).getTime();
  const entries = [
    entry('press', [set(100, 20, { warmup: true }), set(80, 4, { done: false }), set(40, 10), set(42.5, 8)]),
    entry('dominadas', [set(20, 6)]),
    entry('asistidas', [set(20, 6)]),
    entry('plancha', [set(20, undefined, { seconds: 30 })]),
    entry('remo', [set(20, 6, { meters: 200 })]),
    entry('flexiones', [set(20, 6)]),
    entry('desconocido', [set(90, 20)]),
  ];
  const exercises = {
    press: { mode: 'weight_reps', muscles: ['pecho', 'triceps'] },
    dominadas: { mode: 'bodyweight', muscles: ['espalda'] },
    asistidas: { mode: 'assisted', muscles: ['espalda'] },
    plancha: { mode: 'duration', muscles: ['abdominales'] },
    remo: { mode: 'distance', muscles: ['cardio'] },
    flexiones: { mode: 'reps', muscles: ['pecho'] },
  };
  const first = workout('inicio', start, entries);
  const last = workout('último', end - 1, [entry('press', [set(20, 1)])]);
  const demo = workout('demo', start, entries, { demo: true });
  const workouts = [
    first, last, demo,
    workout('anterior', start - 1, entries),
    workout('semana siguiente', end, entries),
    workout('en curso', start + 1, entries, { finishedAt: undefined }),
  ];

  assert.deepEqual(weeklySummary(workouts, exercises, start), {
    start, end, sessions: 2, exercises: 7, workSets: 9,
    setsByMuscle: { pecho: 4, triceps: 3, espalda: 2, abdominales: 1, cardio: 1 },
    volumeKg: 760,
  });
  assert.equal(weeklySummary([demo], exercises, start).sessions, 1);
});

test('el intervalo semanal termina el siguiente lunes local incluso si cambia la hora', () => {
  const start = new Date(2026, 2, 23).getTime();
  const end = new Date(2026, 2, 30).getTime();
  assert.equal(weeklySummary([], {}, start).end, end);
});

test('la comparación semanal contempla semanas sin sesiones y formatea diferencias y volumen', () => {
  const empty = weeklySummary([], {}, new Date(2026, 11, 7).getTime());
  const prev = { ...empty, sessions: 1, workSets: 7, setsByMuscle: { pecho: 3, espalda: 2, gemelos: 1 }, volumeKg: 11500 };
  const curr = { ...empty, sessions: 2, workSets: 10, setsByMuscle: { pecho: 6, gemelos: 1 }, volumeKg: 12400 };

  assert.deepEqual(compareWeeks(curr, empty), ['No hay datos de la semana anterior para comparar']);
  assert.deepEqual(compareWeeks(empty, prev), ['Aún no hay sesiones esta semana']);
  assert.deepEqual(compareWeeks(curr, prev), [
    '+1 sesión',
    '+3 series de trabajo',
    '+3 series de trabajo de pecho',
    '−2 series de trabajo de espalda',
    'Volumen: 12.400 kg (+8 % respecto a la semana anterior)',
  ]);
  assert.equal(compareWeeks(curr, { ...prev, volumeKg: 0 }).at(-1), 'Volumen: 12.400 kg (0 kg la semana anterior)');
});

test('compareSessions agrupa el mismo cambio en series consecutivas', () => {
  const prev = [1, 2, 3].map((i) => ({ id: `p${i}`, kg: 67.5, reps: 9, done: true }));
  const curr = [1, 2, 3].map((i) => ({ id: `c${i}`, kg: 70, reps: 8, done: true }));
  const out = compareSessions(prev, curr, 'weight_reps');
  assert.equal(out.length, 1);
  assert.match(out[0], /^Series 1–3: subiste de 67,5 a 70 kg/);
  assert.doesNotMatch(out[0], /mejor/i);
});

test('comparar por lados ve la mejora de uno solo', () => {
  const side = (reps, repsL, extra) => set(20, reps, { repsL, ...extra });
  const compare = (a, b) => compareSessions([a], [b], 'weight_reps');
  assert.deepEqual(compare(side(10, 8), side(10, 10)), ['Serie 1: izquierda, mismo peso, 2 repeticiones más']);
  assert.deepEqual(compare(side(8, 8), side(10, 10)), ['Serie 1: mismo peso, 2 repeticiones más']);
  assert.deepEqual(compare(side(10, 8), side(11, 7)), ['Serie 1: izquierda, mismo peso, 1 repetición menos; derecha, mismo peso, 1 repetición más']);
  assert.deepEqual(compare(side(10, 8), side(10, 8, { kgL: 20 })), ['Mismas cargas y repeticiones que la vez anterior']);
  assert.equal(formatSet(side(10, 8, { kgL: 18 }), 'weight_reps'), '20 kg × 10 · I 18×8');
  assert.equal(summarizeSets([side(10, 8)], 'weight_reps'), '1 serie: 20 kg × 10 · I 8');
});

test('una sesión sin series de trabajo no cuenta como sesión', () => {
  const start = new Date(2026, 11, 7).getTime();
  const empty = [workout('vacía', start, []), workout('calentar', start, [entry('press', [set(20, 10, { warmup: true })])])];
  assert.equal(weeklySummary(empty, {}, start).sessions, 0);
});
