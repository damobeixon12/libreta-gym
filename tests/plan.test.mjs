import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { FOCUS } from '../src/lib/method.ts';
import { agenda, buildDays, recommend, setWeekday, splitOf, SPLITS, suggest, weeklySets } from '../src/lib/plan.ts';

const map = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const ids = () => { let n = 0; return () => `d${n++}`; };
const at = (day, hour = 12) => new Date(2026, 5, day, hour).getTime(); // 1 June 2026 is a Monday
const session = (dayId, t) => ({ id: `${dayId}-${t}`, name: dayId, dayId, startedAt: t, finishedAt: t + 1, exercises: [] });
const routine = (days, extra) => ({ id: 'r', name: 'R', days, ...extra });

test('las sesiones se reparten por los días elegidos y vuelven a empezar si sobran días', () => {
  const show = (split, wd) => buildDays(split, wd, ids()).map((d) => `${d.name}:${d.weekdays ?? '-'}`);
  assert.deepEqual(show('ul', [5, 1, 4, 2]), ['Upper A:1', 'Lower A:2', 'Upper B:4', 'Lower B:5']);
  assert.deepEqual(show('ppl', [1, 2, 3, 4, 5]), ['Push A:1', 'Pull A:2', 'Legs:3', 'Push B:4', 'Pull B:5']);
  assert.deepEqual(show('ppl', [0, 1]), ['Push:1', 'Pull:0', 'Legs:-']); // Sunday closes the week
  assert.deepEqual(show('full', [1, 3, 5]), ['Full body A:1', 'Full body B:3', 'Full body C:5']);
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(recommend), ['full', 'full', 'ul', 'pplul', 'ppl', 'ppl']);
});

test('reconoce la división de una rutina hecha a mano, aunque algún día no tenga grupos', () => {
  for (const id of Object.keys(SPLITS)) assert.equal(splitOf(routine(buildDays(id, [1, 2, 3, 4, 5], ids())), map), id, id);
  const own = [
    { id: 'a', name: 'Pecho hombro triceps', muscles: ['pecho', 'hombros', 'triceps'], exercises: [] },
    { id: 'b', name: 'Espalda biceps', muscles: ['biceps', 'espalda', 'dorsales'], exercises: [] },
    { id: 'c', name: 'Pierna', muscles: [], exercises: [{ exerciseId: 'extension-cuadriceps-maquina', sets: 3 }] },
  ];
  assert.equal(splitOf(routine(own), map), 'ppl');
  assert.equal(splitOf(routine(own, { split: 'arnold' }), map), 'arnold');
  assert.equal(splitOf(routine([]), map), undefined);
});

test('cada día de la semana tiene una sesión y poner otra la sustituye', () => {
  let r = routine(buildDays('ppl', [], ids()), { free: true });
  r = setWeekday(setWeekday(setWeekday(r, 4, 'd0'), 1, 'd0'), 2, 'd1');
  assert.deepEqual(r.days.map((d) => d.weekdays), [[1, 4], [2], []]);
  assert.equal(r.free, undefined);
  assert.deepEqual(setWeekday(r, 1, 'd2').days.map((d) => d.weekdays), [[4], [2], [1]]);
  assert.deepEqual(setWeekday(r, 1).days.map((d) => d.weekdays), [[4], [2], []]);
});

test('propone primero lo que ya haces, sin repetir entre sesiones, y no toca lo que ya está puesto', () => {
  const mine = 'remo-barra-t-maquina-agarre-estrecho';
  const log = [session('x', at(1)), session('y', at(2))].map((w) => ({ ...w, exercises: [{ id: 'e', exerciseId: mine, sets: [] }] }));
  const days = suggest(buildDays('ul', [1, 2, 4, 5], ids()), log, map, FOCUS);
  for (const d of days) {
    assert.ok(d.exercises.length >= 5 && d.exercises.length <= 7, d.name);
    for (const e of d.exercises) {
      assert.ok(d.muscles.includes(map[e.exerciseId].muscles[0]), e.exerciseId);
      assert.ok(e.reps === '8-12' && (e.sets === 3 || e.sets === 4));
    }
  }
  assert.ok(days[0].exercises.some((e) => e.exerciseId === mine));
  assert.ok(!days[2].exercises.some((e) => e.exerciseId === mine));
  const kept = suggest([{ ...days[0], exercises: [{ exerciseId: mine, sets: 2 }] }, { ...days[1], exercises: [] }], [], map, FOCUS);
  assert.deepEqual(kept[0].exercises, [{ exerciseId: mine, sets: 2 }]);
  // Every suggestion of every split exists in the catalogue.
  for (const id of Object.keys(SPLITS)) for (const d of suggest(buildDays(id, [1, 2, 3, 4, 5, 6], ids()), [], map, FOCUS)) assert.ok(d.exercises.length >= 3, `${id} ${d.name}`);
});

test('las series por semana cuentan cuántas veces se hace cada sesión', () => {
  const day = (weekdays) => ({ id: 'a', name: 'a', exercises: [{ exerciseId: 'press-pecho-maquina-discos', sets: 4 }], weekdays });
  assert.deepEqual(weeklySets([day([1, 4])], map), { pecho: 8, triceps: 4 });
  assert.deepEqual(weeklySets([day()], map), { pecho: 4, triceps: 2 });
  assert.deepEqual(weeklySets([day([1]), { ...day(), id: 'b' }], map), { pecho: 4, triceps: 2 });
});

test('la agenda dice qué toca hoy, qué quedó pendiente y qué viene después', () => {
  const r = [routine(buildDays('ppl', [1, 3, 5], ids()))]; // L push, X pull, V legs
  const name = (p) => p?.day.name;
  let a = agenda(r, [], at(1));
  assert.deepEqual([name(a.today[0]), a.today[0].done, a.pending, name(a.next), a.next.inDays], ['Push', false, undefined, 'Pull', 2]);
  a = agenda(r, [session('d0', at(1, 9))], at(1));
  assert.equal(a.today[0].done, true);
  a = agenda(r, [session('d0', at(1))], at(4)); // Thursday: Pull was missed
  assert.deepEqual([a.today.length, name(a.pending), a.pending.weekday, name(a.next), a.next.inDays], [0, 'Pull', 3, 'Legs', 1]);
  a = agenda(r, [session('d0', at(1)), session('d1', at(2))], at(4)); // done a day early
  assert.equal(a.pending, undefined);
  assert.equal(agenda(r, [], at(8)).pending, undefined, 'el lunes no arrastra la semana pasada');
  assert.deepEqual(agenda([routine([{ id: 'x', name: 'x', exercises: [] }])], [], at(1)), { fixed: false, today: [], pending: undefined, next: undefined });
});
