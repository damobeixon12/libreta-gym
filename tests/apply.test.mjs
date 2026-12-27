import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { currentRoutine, isSoft, lighter, propose } from '../src/lib/apply.ts';
import { weeklySets } from '../src/lib/plan.ts';

const map = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const PRESS = 'press-pecho-maquina';
const FLY = 'aperturas-maquina';
const LEG = 'prensa-inclinada-a-45-grados';
const it = (exerciseId, sets, reps) => ({ exerciseId, sets, reps });
const routine = (...days) => ({ id: 'r', name: 'x', days: days.map((exercises, i) => ({ id: `d${i}`, name: `Día ${i + 1}`, exercises, weekdays: [i + 1] })) });
const chest = (r) => weeklySets(r.days, map).pecho;
const up = (target, exerciseId) => ({ do: 'sets', muscle: 'pecho', target, up: true, exerciseId });

test('sube las series hasta el objetivo semanal, y aplicarlo otra vez no cambia nada', () => {
  const r = routine([it(PRESS, 3), it(FLY, 3)], [it(LEG, 4)]);
  const copy = structuredClone(r);
  const p = propose(up(8), r, map);
  assert.equal(chest(p.next), 8);
  assert.deepEqual(p.lines, ['Día 1: press de pecho en máquina, de 3 a 4 series', 'Día 1: aperturas en máquina (contractora), de 3 a 4 series'].map((l, i) => l.replace(/aperturas.*?,/, `${map[FLY].name[0].toLowerCase()}${map[FLY].name.slice(1)},`)));
  assert.deepEqual(r, copy); // the one given stays as it was, so it can be undone
  const again = propose(up(8), p.next, map);
  assert.equal(again.next, undefined);
  assert.match(again.lines[0], /ya tiene 8 series de pecho/);
});

test('empieza por el ejercicio frenado y no pasa de 5 series por ejercicio', () => {
  const p = propose(up(8, FLY), routine([it(PRESS, 3), it(FLY, 3)]), map);
  assert.deepEqual(p.next.days[0].exercises.map((e) => e.sets), [3, 5]);
  const capped = propose(up(30), routine([it(PRESS, 3), it(FLY, 3)]), map);
  assert.deepEqual(capped.next.days[0].exercises.map((e) => e.sets), [5, 5]);
});

test('una sesión que se hace dos días cuenta dos veces y no se pasa', () => {
  const r = routine([it(PRESS, 3)]);
  r.days[0].weekdays = [1, 4]; // 6 per week
  assert.equal(chest(propose(up(8), r, map).next), 8);
  assert.equal(chest(propose(up(9), r, map).next), 10);
});

test('si el músculo no está en la rutina añade un ejercicio', () => {
  const p = propose({ do: 'sets', muscle: 'gemelos', target: 6, up: true }, routine([it(PRESS, 3)], [it(LEG, 3)]), map);
  const added = p.next.days.flatMap((d) => d.exercises).filter((e) => map[e.exerciseId].muscles[0] === 'gemelos');
  assert.equal(added.length, 1);
  assert.match(p.lines[0], /añade .*, 5 series/);
});

test('quita series sin bajar de 2 por ejercicio', () => {
  const p = propose({ do: 'sets', muscle: 'pecho', target: 7, up: false }, routine([it(PRESS, 5), it(FLY, 4)]), map);
  assert.equal(chest(p.next), 7);
  const least = propose({ do: 'sets', muscle: 'pecho', target: 1, up: false }, routine([it(PRESS, 5), it(FLY, 4)]), map);
  assert.deepEqual(least.next.days[0].exercises.map((e) => e.sets), [2, 2]);
});

test('ponerlo antes, cambiarlo por otro y ajustar las repeticiones', () => {
  const r = routine([it(PRESS, 3, '8-12'), it(FLY, 4, '15-20')]);
  const first = propose({ do: 'first', exerciseId: FLY }, r, map);
  assert.deepEqual(first.next.days[0].exercises.map((e) => e.exerciseId), [FLY, PRESS]);
  assert.equal(propose({ do: 'first', exerciseId: FLY }, first.next, map).next, undefined);

  const swapped = propose({ do: 'swap', exerciseId: PRESS }, r, map).next.days[0].exercises;
  assert.ok(![PRESS, FLY].includes(swapped[0].exerciseId));
  assert.equal(map[swapped[0].exerciseId].muscles[0], 'pecho');
  assert.deepEqual([swapped[0].sets, swapped[0].reps], [3, '8-12']);
  assert.equal(propose({ do: 'swap', exerciseId: LEG }, r, map), undefined); // not in the routine

  assert.deepEqual(propose({ do: 'reps', range: [8, 12] }, r, map).next.days[0].exercises.map((e) => e.reps), ['8-12', '8-12']);
});

test('la semana suave quita la mitad de series y se acaba sola', () => {
  assert.deepEqual(lighter({ id: 'd', name: 'x', exercises: [it(PRESS, 4), it(FLY, 3), it(LEG, 1)] }).exercises.map((e) => e.sets), [2, 2, 1]);
  assert.deepEqual([isSoft(undefined, 5), isSoft(10, 5), isSoft(10, 10)], [false, true, false]);
});

test('cambia la rutina que se está usando, no la primera', () => {
  const [a, b] = [{ id: 'a', days: [] }, { id: 'b', days: [] }];
  assert.equal(currentRoutine([a, b], [{ startedAt: 1, routineId: 'a' }, { startedAt: 2, routineId: 'b' }, { startedAt: 3, routineId: 'borrada' }]), b);
  assert.equal(currentRoutine([a, b], []), a);
  assert.equal(currentRoutine([], []), undefined);
});
