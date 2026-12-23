import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const KEY = 'gymlog-v1';
const disk = new Map();
// Real keys must show up in Object.keys(localStorage), as in a browser.
globalThis.localStorage = new Proxy({
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k),
}, { ownKeys: () => [...disk.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
beforeEach(() => disk.clear());

let n = 0;
const launch = () => import(`../src/lib/store.ts?arranque=${n++}`); // a fresh module = opening the app
const workout = (id) => ({ id, name: id, startedAt: 1, finishedAt: 2, exercises: [] });
const copies = () => [...disk.keys()].filter((k) => k.startsWith('copias/copia-')).sort();
const saved = (...ids) => JSON.stringify({ workouts: ids.map(workout) });

test('el primer cambio del día guarda una copia de lo que había antes', async () => {
  disk.set(KEY, saved('a'));
  const { useStore } = await launch();
  useStore.getState().set((d) => ({ ...d, workouts: [] }));
  useStore.getState().set((d) => ({ ...d, favorites: ['x'] }));
  assert.equal(copies().length, 1);
  assert.deepEqual(JSON.parse(disk.get(copies()[0])).data.workouts.map((w) => w.id), ['a']);
});

test('solo se conservan las 7 copias más nuevas', async () => {
  for (let d = 1; d <= 9; d++) disk.set(`copias/copia-2020-01-0${d}.json`, '{}');
  disk.set(KEY, saved('a'));
  const { saveCopy } = await launch();
  saveCopy();
  assert.equal(copies().length, 7);
  assert.equal(copies()[0], 'copias/copia-2020-01-04.json');
});

test('con los datos dañados recupera la última copia buena y guarda lo dañado', async () => {
  disk.set(KEY, saved('a', 'b'));
  (await launch()).saveCopy();
  disk.set('copias/copia-2999-01-01.json', '{"rota');
  for (const bad of ['{"workouts":[{"id"', 'null', '{}']) {
    disk.set(KEY, bad);
    const { useStore, loadProblem } = await launch();
    assert.deepEqual(useStore.getState().workouts.map((w) => w.id), ['a', 'b']);
    assert.match(loadProblem, /recuperado/);
    assert.ok([...disk].some(([k, v]) => k.startsWith('copias/danado-') && v === bad));
  }
});

test('sin copia que recuperar avisa, y un arranque normal no dice nada', async () => {
  disk.set(KEY, '{"wor');
  assert.match((await launch()).loadProblem, /no hay ninguna copia/);
  disk.clear();
  assert.equal((await launch()).loadProblem, undefined);
  disk.set(KEY, saved('a'));
  assert.equal((await launch()).loadProblem, undefined);
});

test('quitar la simulación deja los entrenos y pesos propios', async () => {
  const { withoutSim, hasSim } = await launch();
  const d = { workouts: [workout('sim-1-0'), workout('mío')], bodyweights: [{ t: 1, kg: 70 }, { t: 2, kg: 71, sim: true }] };
  assert.equal(hasSim(d), true);
  const clean = withoutSim(d);
  assert.deepEqual(clean.workouts.map((w) => w.id), ['mío']);
  assert.deepEqual(clean.bodyweights, [{ t: 1, kg: 70 }]);
  assert.equal(hasSim(clean), false);
});

test('la forma de apuntar los kg elegida por el usuario llega a los cálculos', async () => {
  const { getExerciseMap } = await launch();
  const id = 'prensa-inclinada-a-45-grados';
  assert.equal(getExerciseMap([], {})[id].load, 'lado');
  assert.equal(getExerciseMap([], { [id]: { load: 'total' } })[id].load, 'total');
  assert.equal(getExerciseMap([], {})[id].load, 'lado');
});
