import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import {
  defaultRange, defaultRest, loadHint, loadLabel, loadModeOf, parseRange, progressionHint,
  sideBalance, sidesOf, simulateWeeks,
} from '../src/lib/training.ts';

const exercises = Object.fromEntries(EXERCISES.map(ex => [ex.id, ex]));
const bench = exercises['press-banca-barra'];
const shoulderPress = exercises['press-hombros-sentado-mancuernas'];
const legPress = exercises['prensa-inclinada-a-45-grados'];
const downFly = exercises['aperturas-pecho-hacia-abajo-maquina'];
const vPushdown = exercises['extension-triceps-polea-v-invertida'];
const pullup = exercises['dominadas-pronas'];
const now = Date.UTC(2026, 11, 6, 19);
const baseOptions = { exercises, now, bodyweight: 75, sex: 'hombre' };
const dayMs = 86_400_000;

const work = (kg, reps, extra = {}) => ({ id: 's', kg, reps, done: true, ...extra });

test('el modo de carga usa preferencia, ficha y material en ese orden', () => {
  assert.equal(loadModeOf(undefined), 'total');
  assert.equal(loadModeOf(bench), 'total');
  assert.equal(loadModeOf(shoulderPress), 'mano');
  assert.equal(loadModeOf(exercises['sentadilla-goblet-mancuerna']), 'total');
  assert.equal(loadModeOf(exercises['pullover-mancuerna']), 'total');
  assert.equal(loadModeOf(legPress), 'lado');
  assert.equal(loadModeOf(legPress, { load: 'total' }), 'total');
  assert.equal(loadModeOf(undefined, { load: 'mano' }), 'mano');
  assert.ok(downFly && vPushdown);
  assert.equal(loadModeOf(downFly), 'total');
  assert.equal(loadModeOf(vPushdown), 'total');
});

test('la etiqueta y el texto de carga explican qué peso se anota', () => {
  assert.deepEqual(['total', 'lado', 'mano'].map(loadLabel), ['kg', 'kg/lado', 'kg/mano']);
  assert.equal(loadHint('total', 15), undefined);
  assert.match(loadHint('lado'), /15 \+ 15 → apunta 15/);
  assert.match(loadHint('lado', 15), /= 30 kg en total/);
  assert.match(loadHint('lado', 7.5), /7,5 kg por lado = 15 kg en total/);
  assert.match(loadHint('lado', 0), /= 0 kg en total/);
  assert.equal(loadHint('mano', 15), 'Peso de cada mancuerna');
});

test('el registro por lados respeta tanto la ficha como una preferencia explícita', () => {
  const row = exercises['remo-mancuerna-a-una-mano'];
  assert.equal(sidesOf(row), true);
  assert.equal(sidesOf(row, { sides: false }), false);
  assert.equal(sidesOf(bench, { sides: true }), true);
  assert.equal(sidesOf(exercises['curl-biceps-alterno-mancuernas']), false);
  assert.equal(sidesOf(undefined), false);
  assert.equal(sidesOf(exercises['extension-triceps-katana-polea']), true);
  assert.equal(sidesOf(exercises['prensa-piernas-a-una-pierna']), true);
});

test('el descanso distingue básicos pesados, compuestos, aislamientos y cardio', () => {
  assert.equal(defaultRest(exercises['sentadilla-trasera-barra']), 180);
  assert.equal(defaultRest(bench), 180);
  assert.equal(defaultRest(exercises['jalon-al-pecho-polea']), 120);
  assert.equal(defaultRest(exercises['elevaciones-laterales-mancuernas']), 60);
  for (const isolation of [downFly, vPushdown, exercises['elevaciones-talones-sentadilla-hack']]) {
    assert.ok([75, 90].includes(defaultRest(isolation)));
  }
  assert.equal(defaultRest(exercises['bicicleta-estatica']), 60);
  assert.equal(defaultRest(exercises['plancha-abdominal']), 60);
  assert.equal(defaultRest(undefined), 120);
});

test('interpreta las variantes de rango y rechaza valores inválidos', () => {
  for (const input of ['8-12', '8–12', '8 a 12', ' 8 — 12 ', '8 A 12']) {
    assert.deepEqual(parseRange(input), [8, 12], input);
  }
  assert.deepEqual(parseRange('10'), [10, 10]);
  for (const input of [undefined, '', '12-8', '0', '-8', '4.5-8', '8 a 12 reps', '8-10-12', '9e2']) {
    assert.equal(parseRange(input), undefined, input);
  }
});

test('el rango por defecto sigue el tipo de movimiento y el modo de registro', () => {
  assert.deepEqual(defaultRange(bench), [6, 10]);
  assert.deepEqual(defaultRange(downFly), [10, 15]);
  assert.deepEqual(defaultRange(exercises['elevaciones-laterales-mancuernas']), [10, 15]);
  assert.deepEqual(defaultRange(pullup), [8, 15]);
  assert.deepEqual(defaultRange(exercises['saltos-al-cajon']), [8, 15]);
  assert.deepEqual(defaultRange(undefined), [6, 10]);
});

test('sube desde la serie efectiva más pesada si todas llegan al objetivo con margen', () => {
  const sets = [
    work(100, 4, { warmup: true }), work(80, 4, { done: false }),
    work(60, 10, { rir: 2 }), work(62.5, 11, { rir: 0 }),
  ];
  assert.deepEqual(progressionHint(sets, [8, 10], bench), {
    kind: 'subir', nextKg: 65, text: '⬆ Sube peso: prueba 65 kg y vuelve a 8 reps',
  });
  assert.equal(progressionHint([work(60, 10)], [8, 10], bench)?.kind, 'subir');
});

test('ajusta el incremento según el material y la forma de anotar la carga', () => {
  for (const [ex, kg, mode, nextKg] of [
    [legPress, 60, undefined, 62.5],
    [legPress, 60, 'total', 65],
    [downFly, 50, undefined, 52.5],
    [vPushdown, 60, undefined, 65],
    [shoulderPress, 8, undefined, 9],
    [shoulderPress, 10, undefined, 12],
    [bench, 60.2, undefined, 62.5],
    [pullup, 5, undefined, 7.5],
  ]) {
    assert.equal(progressionHint([work(kg, 10)], [8, 10], ex, mode)?.nextKg, nextKg, ex.id);
  }
});

test('mantiene al fallo, pide repeticiones dentro del rango y detecta series por debajo', () => {
  assert.deepEqual(progressionHint([work(60, 10, { rir: 0 }), work(60, 10)], [8, 10], bench), {
    kind: 'mantener', text: 'Mismo peso: clava 10 reps con 1 en recámara y subes',
  });
  assert.deepEqual(progressionHint([work(60, 10), work(60, 9)], [8, 10], bench), {
    kind: 'reps', text: 'Mismo peso, busca +1 rep (objetivo 10)',
  });
  assert.deepEqual(progressionHint([work(60, 10), work(60, 7)], [8, 10], bench), {
    kind: 'bajar', text: 'Te quedaste por debajo de 8: baja un poco o mantén y suma reps',
  });
  const row = exercises['remo-mancuerna-a-una-mano'];
  assert.equal(progressionHint([work(20, 10, { kgL: 20, repsL: 9 })], [8, 10], row)?.kind, 'reps');
});

test('omite la progresión sin series efectivas o sin una carga a la que aplicar el incremento', () => {
  assert.equal(progressionHint([], [8, 10], bench), undefined);
  assert.equal(progressionHint([work(60, 10, { warmup: true }), work(60, 10, { done: false })], [8, 10], bench), undefined);
  assert.equal(progressionHint([work(undefined, 10)], [8, 10], pullup), undefined);
  for (const id of ['dominadas-asistidas-maquina', 'saltos-al-cajon', 'plancha-abdominal', 'bicicleta-estatica']) {
    assert.equal(progressionHint([work(10, 10)], [8, 10], exercises[id]), undefined, id);
  }
  assert.equal(progressionHint([work(10, 10)], [8, 10], undefined), undefined);
});

test('el equilibrio bilateral compara volumen y omite calentamientos e incompletas', () => {
  assert.deepEqual(sideBalance([
    work(20, 10, { repsL: 8 }),
    work(20, 10, { kgL: 16, repsL: 10 }),
    work(30, 30, { repsL: 0, warmup: true }),
    work(30, 30, { repsL: 0, done: false }),
    work(30, 30),
  ]), { weaker: 'izquierda', diffPct: 20 });
  assert.deepEqual(sideBalance([work(18, 10, { kgL: 20, repsL: 10 })]), { weaker: 'derecha', diffPct: 10 });
  assert.deepEqual(sideBalance([work(undefined, 20, { repsL: 19 })]), { weaker: 'izquierda', diffPct: 5 });
  assert.equal(sideBalance([work(20, 30, { repsL: 29 })]), undefined);
  assert.equal(sideBalance([work(20, 10)]), undefined);
});

test('la simulación devuelve cuatro semanas deterministas de sesiones terminadas y pesajes', () => {
  const result = simulateWeeks(baseOptions);
  assert.deepEqual(result, simulateWeeks(baseOptions));
  assert.notDeepEqual(result, simulateWeeks({ ...baseOptions, now: now + dayMs }));
  const { workouts, bodyweights } = result;
  assert.equal(workouts.length, 11);
  assert.equal(workouts[0].finishedAt, now);
  const counts = [0, 0, 0, 0];
  const ids = [];
  for (const [i, workout] of workouts.entries()) {
    assert.equal(workout.demo, undefined);
    assert.ok(workout.startedAt < workout.finishedAt && workout.finishedAt <= now);
    const minutes = (workout.finishedAt - workout.startedAt) / 60_000;
    assert.ok(minutes >= 50 && minutes <= 80);
    if (i > 0) assert.ok(workouts[i - 1].startedAt > workout.startedAt);
    counts[Math.floor((now - workout.finishedAt) / (7 * dayMs))]++;
    ids.push(workout.id, ...workout.exercises.flatMap(ex => [ex.id, ...ex.sets.map(set => set.id)]));
    assert.equal(workout.exercises.flatMap(ex => ex.sets).filter(set => set.warmup).length, 1);
    assert.ok(workout.exercises.every(ex => ex.sets.every(set => set.done)));
  }
  assert.deepEqual(counts.slice().sort(), [2, 3, 3, 3]);
  assert.ok(new Set(workouts.map(workout => workout.mood)).size > 1);
  assert.ok(ids.every(id => id.startsWith('sim-')));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(bodyweights.length, 8);
  assert.deepEqual(bodyweights.at(-1), { t: now, kg: 75 });
  assert.ok(bodyweights.every(({ t }, i) => i === 0 || t > bodyweights[i - 1].t));
  assert.ok(Math.abs(bodyweights[0].kg - 75) >= 0.3 && Math.abs(bodyweights[0].kg - 75) <= 1.1);
});

test('la simulación parte de cargas plausibles y progresa en repeticiones antes de subir peso', () => {
  const seriesByDate = (workouts, exerciseId) => workouts.slice().reverse()
    .flatMap(w => w.exercises.filter(ex => ex.exerciseId === exerciseId))
    .map(ex => ex.sets.filter(set => !set.warmup));
  const male = simulateWeeks(baseOptions);
  const female = simulateWeeks({ ...baseOptions, bodyweight: 60, sex: 'mujer' });
  const maleBench = seriesByDate(male.workouts, bench.id);
  assert.ok(maleBench.length >= 3);
  assert.ok(maleBench.flat().every(set => set.kg >= 50 && set.kg <= 110));
  assert.ok(seriesByDate(female.workouts, shoulderPress.id).flat().every(set => set.kg > 0 && set.kg < 20));
  const presses = seriesByDate(male.workouts, shoulderPress.id).map(sets => sets[0]);
  assert.equal(presses[0].kg, presses[1].kg);
  assert.ok(presses[1].reps > presses[0].reps);

  // Torso B remains scheduled in every week and reaches the next load in week four.
  const incline = seriesByDate(male.workouts, 'press-banca-inclinado-mancuernas');
  assert.deepEqual(incline[0].map(set => set.rir), [2, 1, 0]);
  assert.ok(incline[2].every(set => set.reps === 10));
  assert.ok(incline[3].every(set => set.kg === incline[2][0].kg + 2 && set.reps === 8));
  const rows = seriesByDate(male.workouts, 'remo-mancuerna-a-una-mano');
  assert.ok(rows[0].every(set => set.repsL === set.reps - 1 && set.kgL === set.kg));
  assert.equal(sideBalance(rows[0])?.weaker, 'izquierda');
  assert.ok(seriesByDate(male.workouts, 'fondos-paralelas').flat().some(set => set.kg > 0));
});

test('la simulación sigue el orden, la planificación y los modos de una rutina', () => {
  const custom = { ...bench, id: 'press-personalizado', equipment: 'polea' };
  const dailyPlan = [
    { exerciseId: custom.id, sets: 2, reps: '7 a 9' },
    { exerciseId: 'plancha-abdominal', sets: 1 },
    { exerciseId: 'bicicleta-estatica', sets: 1 },
    { exerciseId: 'saltos-al-cajon', sets: 1, reps: '5' },
    { exerciseId: 'dominadas-asistidas-maquina', sets: 2, reps: '8-10' },
    { exerciseId: 'flexiones', sets: 2 },
  ];
  const routine = {
    id: 'r1', name: 'Mi rutina',
    days: ['A', 'B', 'C', 'D'].map(id => ({ id, name: id, muscles: ['pecho'], exercises: dailyPlan })),
  };
  const { workouts, bodyweights } = simulateWeeks({
    ...baseOptions, exercises: { ...exercises, [custom.id]: custom }, routine, weeks: 2,
  });
  assert.equal(workouts.length, 7);
  assert.equal(bodyweights.length, 4);
  const days = workouts.slice().reverse().map(w => w.dayId);
  assert.deepEqual(days.slice(0, 4), ['A', 'B', 'C', 'D']);
  assert.deepEqual(days.slice(4), ['A', 'B', 'C', 'D'].filter(id => days.slice(4).includes(id)));

  const oldest = workouts.at(-1);
  assert.equal(oldest.routineId, routine.id);
  assert.equal(oldest.name, 'A');
  assert.deepEqual(oldest.muscles, ['pecho']);
  assert.deepEqual(oldest.exercises.map(({ exerciseId }) => exerciseId), dailyPlan.map(({ exerciseId }) => exerciseId));
  oldest.exercises.forEach((entry, i) => {
    const { sets, reps } = dailyPlan[i];
    assert.deepEqual(entry.planned, { sets, reps });
    assert.equal(entry.sets.filter(set => !set.warmup).length, sets);
  });
  const [press, plank, bike, jumps, assisted, pushup] = oldest.exercises.map(entry => entry.sets);
  assert.ok(press[0].warmup && press[0].kg < press[1].kg);
  assert.ok(press.slice(1).every(set => set.reps >= 7 && set.reps <= 9));
  assert.ok(plank[0].seconds > 0 && plank[0].reps === undefined);
  assert.ok(bike[0].meters > 0 && bike[0].seconds > 0);
  assert.equal(jumps[0].reps, 5);
  assert.equal(jumps[0].kg, undefined);
  assert.ok(assisted[0].kg > 0 && assisted[0].kg < baseOptions.bodyweight);
  assert.ok(pushup[0].reps > 0 && pushup[0].kg === undefined);
});

test('simulación de mujer: sin fondos ni dominadas con lastre', () => {
  const { workouts } = simulateWeeks({ ...baseOptions, sex: 'mujer', bodyweight: 60 });
  const sets = workouts.flatMap(w => w.exercises).filter(e => /^(fondos-paralelas|dominadas-pronas)/.test(e.exerciseId)).flatMap(e => e.sets);
  assert.ok(sets.every(s => !s.kg), 'una mujer simulada no debería llevar lastre');
  assert.ok(workouts.some(w => w.exercises.some(e => e.exerciseId === 'fondos-asistidos-maquina')));
});

test('el orden real sigue a la primera serie hecha, mantiene juntas las superseries y deja al final lo no hecho', async () => {
  const { realOrder } = await import('../src/lib/training.ts');
  const e = (id, doneAt, extra = {}) => ({ id, exerciseId: id, sets: [{ id: 's', done: doneAt !== undefined }], doneAt, ...extra });
  const ids = (list) => realOrder(list)?.map((x) => x.id);
  assert.deepEqual(ids([e('press', 300), e('sin-hacer'), e('a1', 210, { superset: 'k' }), e('a2', 200, { superset: 'k' }), e('aperturas', 100)]),
    ['aperturas', 'a1', 'a2', 'press', 'sin-hacer']);
  // Sesiones antiguas: hechas pero sin hora → no se toca nada.
  assert.equal(realOrder([e('a', 2), { ...e('b', 1), doneAt: undefined }]), undefined);
});
