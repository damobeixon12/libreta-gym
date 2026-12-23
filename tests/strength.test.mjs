import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import {
  TIERS, e1rm, exerciseRank, hypertrophyReport, muscleRanks, nextRankText,
  rankFromE1rm, setLoad, setVolume, standardFor,
} from '../src/lib/strength.ts';

const byId = Object.fromEntries(EXERCISES.map(exercise => [exercise.id, exercise]));
const bench = byId['press-banca-barra'];
const incline = byId['press-banca-inclinado-mancuernas'];
const squat = byId['sentadilla-trasera-barra'];
const pullup = byId['dominadas-pronas'];
const dips = byId['fondos-paralelas'];
const assistedPullup = byId['dominadas-asistidas-maquina'];
const plank = byId['plancha-abdominal'];
const profile = { bodyweight: 75, sex: 'hombre' };
const day = 24 * 60 * 60 * 1000;
const week = 7 * day;
const now = new Date(2026, 0, 25, 18).getTime();

const set = (kg, reps, extra = {}) => ({ id: 'set', kg, reps, done: true, ...extra });
const entry = (exercise, sets) => ({ id: exercise.id, exerciseId: exercise.id, sets });
const workout = (startedAt, exercises, extra = {}) => ({
  id: String(startedAt), name: 'Entrenamiento', startedAt, finishedAt: startedAt + 1, exercises, ...extra,
});

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);
}

test('Epley conserva una repetición al fallo, incorpora el RIR y limita el esfuerzo a 15', () => {
  assert.equal(e1rm(70, 1), 70);
  assert.equal(e1rm(70, 1, 0), 70);
  close(e1rm(70, 1, 1), 70 * (1 + 2 / 30));
  close(e1rm(60, 8, 2), 80);
  assert.equal(e1rm(60, 14, 4), 90);
  assert.equal(e1rm(60, 25), 90);
  assert.equal(e1rm(60, 0, 3), 0);
});

test('la carga usa kg por mano, añade lastre y resta asistencia según el modo', () => {
  assert.equal(setLoad(set(30, 8), incline, 75), 30);
  assert.equal(setLoad(set(10, 8), pullup, 75), 85);
  assert.equal(setLoad(set(undefined, 8), dips, 75), 75);
  assert.equal(setLoad(set(20, 8), assistedPullup, 75), 55);
  assert.equal(setLoad(set(0, 8), assistedPullup, 75), 75);
  assert.equal(setLoad(set(undefined, 8), assistedPullup, 75), undefined);
  assert.equal(setLoad(set(80, 8), assistedPullup, 75), undefined);
  assert.equal(setLoad(set(5, 8), byId.flexiones, 75), 53.75);
  assert.equal(setLoad(set(20, 8), plank, 75), undefined);
  assert.equal(setLoad(set(undefined, 8), bench, 75), undefined);
});

test('los estándares distinguen patrones, material y modo de registro', () => {
  assert.ok(standardFor(bench));
  assert.equal(standardFor(bench).perHand, false);
  assert.equal(standardFor(incline).perHand, true);
  assert.notEqual(standardFor(incline).key, standardFor(byId['press-banca-mancuernas']).key);
  assert.ok(standardFor(squat));
  assert.deepEqual(standardFor(pullup), standardFor(assistedPullup));
  assert.deepEqual(standardFor(dips), standardFor(byId['fondos-asistidos-maquina']));
  for (const id of ['plancha-abdominal', 'crunch-abdominal', 'crunch-abdominal-maquina', 'remo-ergometro', 'halo-kettlebell']) {
    assert.equal(standardFor(byId[id]), undefined, id);
  }
  assert.equal(standardFor({ ...bench, equipment: 'bandas' }), undefined);
  assert.equal(standardFor({ ...bench, mode: 'duration' }), undefined);
});

test('30 kg por mano × 8 en inclinado es Oro o Platino y una banca de 1 × PC es Oro', () => {
  const rank = rankFromE1rm(incline, e1rm(30, 8), profile);
  assert.ok([3, 4].includes(rank.tier));
  assert.equal(rank.e1rm, 38);
  assert.equal(rankFromE1rm(bench, 75, profile).tier, 3);
  assert.equal(rankFromE1rm(bench, 150, profile).tier, 8);
  assert.equal(rankFromE1rm(bench, 45, { ...profile, sex: 'mujer' }).tier, 3);
  assert.equal(rankFromE1rm(plank, 75, profile), undefined);
  assert.equal(rankFromE1rm(bench, 75, { ...profile, bodyweight: 0 }), undefined);
});

test('los rangos femeninos distinguen un press de hombros excepcional, banca y sentadilla avanzadas y banca inicial', () => {
  const woman = { bodyweight: 60, sex: 'mujer' };
  for (const id of ['press-hombros-sentado-mancuernas', 'press-hombros-pie-mancuernas']) {
    const result = exerciseRank([workout(now - day, [entry(byId[id], [set(30, 8)])])], byId[id], woman, now);
    assert.equal(result.e1rm, 38);
    assert.ok(['Nova', 'Top 1%'].includes(TIERS[result.tier].name), id);
  }
  assert.ok(rankFromE1rm(bench, 60, woman).tier >= 4);
  assert.ok(rankFromE1rm(squat, 100, woman).tier >= 5);
  assert.ok(['Bronce', 'Plata'].includes(TIERS[rankFromE1rm(bench, e1rm(25, 8), woman).tier].name));
});

test('subir el 1RM nunca reduce el rango y cada siguiente umbral tiene una diferencia positiva', () => {
  for (const exercise of EXERCISES.filter(standardFor)) {
    for (const sex of ['hombre', 'mujer']) {
      const currentProfile = { ...profile, sex };
      let info = rankFromE1rm(exercise, 0, currentProfile);
      assert.equal(info.tier, 0);
      for (let tier = 1; tier < TIERS.length; tier++) {
        const { next } = info;
        assert.equal(next.tier, tier, exercise.id);
        assert.ok(next.kgMore > 0);
        assert.equal(next.kgMore * 2 % 1, 0);
        const justBelow = rankFromE1rm(exercise, next.e1rm - 0.01, currentProfile);
        assert.equal(justBelow.tier, tier - 1);
        assert.equal(justBelow.next.kgMore, 0.5);
        info = rankFromE1rm(exercise, next.e1rm, currentProfile);
        assert.equal(info.tier, tier, exercise.id);
      }
      assert.equal(info.next, undefined);
    }
  }
});

test('el texto del siguiente rango invierte Epley con RIR y omite reps que superan el límite', () => {
  const fourKg = rankFromE1rm(bench, 71, profile);
  assert.equal(nextRankText(fourKg), 'Te faltan 4 kg de 1RM estimado para Oro');
  assert.equal(nextRankText(fourKg, { load: 60, reps: 3, rir: 2 }),
    'Te faltan 4 kg de 1RM estimado para Oro: ≈ 3 reps más con 60 kg');
  const oneKg = rankFromE1rm(bench, 74, profile);
  assert.equal(nextRankText(oneKg, { load: 60, reps: 5, rir: 2 }),
    'Te falta 1 kg de 1RM estimado para Oro: ≈ 1 rep más con 60 kg');
  const halfKg = rankFromE1rm(bench, 74.5, profile);
  assert.equal(nextRankText(halfKg, { load: 74.5, reps: 1 }),
    'Te faltan 0,5 kg de 1RM estimado para Oro: ≈ 1 rep más con 74,5 kg');
  assert.equal(nextRankText(fourKg, { load: 45, reps: 14, rir: 1 }), nextRankText(fourKg));
  assert.equal(nextRankText(rankFromE1rm(bench, 150, profile)), 'Rango máximo alcanzado');
});

test('el rango usa el mejor 1RM del historial terminado y respeta la selección demo', () => {
  const recent = workout(now - day, [
    entry(bench, [set(60, 8), set(200, 1, { warmup: true }), set(200, 1, { done: false }), set(200, 1, { done: undefined })]),
    entry(bench, [set(60, 8, { rir: 2 })]),
  ]);
  const old = workout(now - 121 * day, [entry(bench, [set(110, 1)])]);
  const unfinished = workout(now - 2 * day, [entry(bench, [set(130, 1)])], { finishedAt: undefined });
  const demo = workout(now - 3 * day, [entry(bench, [set(150, 1)])], { demo: true });
  const future = workout(now + day, [entry(bench, [set(190, 1)])]);
  assert.equal(exerciseRank([recent, old, unfinished, demo, future], bench, profile, now).e1rm, 80);
  assert.equal(exerciseRank([old], bench, profile, now), undefined);
  assert.equal(exerciseRank([old], bench, profile, now, 122).e1rm, 110);
  assert.equal(exerciseRank([demo], bench, profile, now).tier, 8);
  assert.equal(exerciseRank([old, demo], bench, profile, now), undefined);
});

test('el rango por músculo conserva el mejor rango y solo usa muscles[0]', () => {
  const history = [workout(now - day, [
    entry(bench, [set(75, 1)]), entry(incline, [set(20, 1)]),
    entry(squat, [set(97.5, 1)]), entry(plank, [{ id: 'plancha', done: true, seconds: 60 }]),
  ])];
  assert.ok(squat.muscles.length > 1);
  assert.deepEqual(muscleRanks(history, byId, profile, now), { pecho: 3, cuadriceps: 3 });
});

const row = byId['remo-inclinado-barra'];
const overhead = byId['press-militar-barra'];
const deadlift = byId['peso-muerto-convencional-barra'];

function trainingLog() {
  return Array.from({ length: 6 }, (_, index) => workout(now - (5 - index) * week - day, [
    entry(bench, [set(60 + 2 * index, 8, { rir: 2 }), set(20, 8, { rir: 6 }), set(200, 1, { warmup: true })]),
    entry(bench, [set(30, 8, { done: false })]),
    entry(squat, [set(75 + 2 * index, 8)]),
    entry(row, [set(50 + 2 * index, 8)]),
    entry(incline, [set(8 + 8 * index, 8, { rir: 4 })]),
    entry(overhead, [set(30 + index, 8, { rir: 6 })]),
    entry(deadlift, [set(118 - index, 8)]),
  ]));
}

test('seis semanas producen un índice positivo con pendiente limitada, volumen fraccional y mediana', () => {
  const history = trainingLog();
  const report = hypertrophyReport([...history].reverse(), byId, now);
  assert.equal(report.from, now - 6 * week);
  assert.equal(report.to, now);
  assert.equal(report.weeks, 6);
  assert.equal(report.confidence, 'alta');
  assert.equal(report.exercises.length, 6);
  assert.equal(report.exercises[0].exerciseId, incline.id);
  assert.equal(report.exercises[0].perWeekPct, 5);
  const trend = report.exercises.find(exercise => exercise.exerciseId === bench.id);
  assert.equal(trend.sessions, 6);
  close(trend.e1rmStart, 61 * (1 + 10 / 30));
  close(trend.e1rmEnd, 69 * (1 + 10 / 30));
  close(trend.changePct, 8 / 61 * 100);
  close(trend.perWeekPct, 2 / 65 * 100);
  assert.equal(trend.effectiveSetsPerWeek, 1);
  assert.equal(report.exercises.find(exercise => exercise.exerciseId === overhead.id).effectiveSetsPerWeek, 0);
  assert.equal(report.muscles.length, 17);
  assert.ok(report.muscles.every(volume => volume.muscle !== 'cardio'));
  assert.equal(report.muscles[0].muscle, 'pecho');
  assert.equal(report.muscles[0].effectiveSets, 2);
  assert.equal(report.muscles[0].status, 'por debajo');
  assert.equal(report.muscles.find(volume => volume.muscle === 'abdominales').status, 'sin datos');
  const secondary = squat.muscles[1];
  assert.ok(report.muscles.find(volume => volume.muscle === secondary).effectiveSets >= 0.5);

  const trendFor = id => report.exercises.find(exercise => exercise.exerciseId === id);
  const volumeFor = muscle => report.muscles.find(volume => volume.muscle === muscle);
  const chestMedian = (trend.perWeekPct + 5) / 2;
  const muscleRates = [[bench, chestMedian], [squat, trendFor(squat.id).perWeekPct],
    [row, trendFor(row.id).perWeekPct], [overhead, trendFor(overhead.id).perWeekPct], [deadlift, trendFor(deadlift.id).perWeekPct]];
  const contributors = muscleRates.map(([ex, rate]) => ({ rate, ...volumeFor(ex.muscles[0]) }));
  const weighted = contributors.reduce((sum, { rate, effectiveSets, mev }) => sum + rate * 4.33 * effectiveSets / mev * effectiveSets, 0);
  close(report.score, weighted / contributors.reduce((sum, volume) => sum + volume.effectiveSets, 0));
  assert.ok(report.score > 0);
});

test('una semana no basta y el volumen excluye calentamientos y series con RIR 6', () => {
  const [last] = trainingLog().slice(-1);
  const report = hypertrophyReport([last, { ...last, startedAt: last.startedAt + day }, { ...last, startedAt: last.startedAt - day }], byId, now, 1);
  assert.equal(report.confidence, 'baja');
  assert.equal(report.score, undefined);
  assert.deepEqual(report.exercises, []);
  assert.equal(report.muscles.find(volume => volume.muscle === 'pecho').effectiveSets, 6);

  const separate = hypertrophyReport([workout(now - day, [entry(squat, [set(60, 8, { rir: 4 }),
    set(60, 8, { rir: 5 }), set(120, 8, { warmup: true })])])], byId, now, 1);
  assert.equal(separate.muscles.find(volume => volume.muscle === squat.muscles[0]).effectiveSets, 1);
  assert.equal(separate.muscles.find(volume => volume.muscle === squat.muscles[1]).effectiveSets, 0.5);
});

test('el informe incluye ejercicios sin estándar y normaliza cambios compensados de peso y reps', () => {
  const crunch = byId['crunch-abdominal-maquina'];
  const history = Array.from({ length: 6 }, (_, index) => workout(now - (5 - index) * week - day, [
    entry(crunch, [index < 3 ? set(60, 10) : set(75, 2)]),
    entry(assistedPullup, [set(35 - index, 8)]),
    entry(pullup, [set(undefined, 5 + index)]),
  ]));
  const report = hypertrophyReport(history, byId, now);
  assert.equal(report.confidence, 'media');
  const crunchTrend = report.exercises.find(exercise => exercise.exerciseId === crunch.id);
  close(crunchTrend.e1rmStart, 80);
  close(crunchTrend.e1rmEnd, 80);
  close(crunchTrend.changePct, 0);
  close(crunchTrend.perWeekPct, 0);
  assert.ok(report.exercises.find(exercise => exercise.exerciseId === assistedPullup.id).perWeekPct > 0);
  assert.ok(report.exercises.find(exercise => exercise.exerciseId === pullup.id).perWeekPct > 0);
});

test('el volumen suma los dos lados, las dos mancuernas y el lado izquierdo', () => {
  const press = byId['prensa-inclinada-a-45-grados'];
  assert.equal(setVolume(set(50, 10), press), 1000);
  assert.equal(setVolume(set(50, 10), { ...press, load: 'total' }), 500);
  assert.equal(setVolume(set(20, 10), byId['press-banca-mancuernas']), 400);
  assert.equal(setVolume(set(20, 10, { repsL: 8 }), byId['remo-mancuerna-a-una-mano']), 360);
  assert.equal(setVolume(set(20, 10, { kgL: 18, repsL: 8 }), byId['remo-mancuerna-a-una-mano']), 344);
  assert.equal(setVolume(set(10, 10, { repsL: 10 }), byId['sentadilla-bulgara-mancuernas']), 400);
  assert.equal(setVolume(set(20, 10), byId['sentadilla-goblet-mancuerna']), 200);
  assert.equal(setVolume(set(60, 10), bench), 600);
});

test('el rango usa el peso total en máquinas por lado y el peso por mano en mancuernas', () => {
  const press = byId['prensa-inclinada-a-45-grados'];
  const rank = (ex, kg) => exerciseRank([workout(now - day, [entry(ex, [set(kg, 10)])])], ex, profile, now).tier;
  assert.equal(setLoad(set(60, 10), press, 75), 120);
  assert.equal(rank(press, 60), rank({ ...press, load: 'total' }, 120));
  assert.equal(TIERS[rank(press, 60)].name, 'Plata');
  assert.equal(rank(incline, 30), rank({ ...incline, load: 'total' }, 60));
  assert.equal(setLoad(set(30, 10), { ...byId['remo-mancuerna-a-una-mano'], load: 'total' }, 75), 30);
});
