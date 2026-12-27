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

test('los datos de ejemplo salen solo al estrenar la app y se van al empezar un entreno', async () => {
  let m = await launch();
  assert.equal(m.useStore.getState().settings.demo, true);
  m.startWorkout('Mi primer día', []);
  assert.equal(m.useStore.getState().settings.demo, false);
  assert.equal(m.useStore.getState().workouts.length, 1);
  disk.set(KEY, saved('a')); // quien ya usaba la app sigue viendo lo suyo, con el modo experto puesto
  m = await launch();
  assert.equal(m.useStore.getState().settings.demo, false);
  assert.equal(m.useStore.getState().settings.expert, true);
});

test('las medidas van en la copia y al restaurar se descartan las que no valen', async () => {
  const { useStore, backupJson, parseBackup } = await launch();
  useStore.getState().set((d) => ({ ...d, measures: [{ t: 5, cm: { cintura: 82 } }] }));
  const copy = JSON.parse(backupJson());
  assert.deepEqual(parseBackup(JSON.stringify(copy)).measures, [{ t: 5, cm: { cintura: 82 } }]);
  copy.data.measures = [{ t: 5, cm: { cintura: 'x', brazo: 36, nariz: 20 } }, { t: 6, cm: {} }, null, { cm: { brazo: 36 } }];
  assert.deepEqual(parseBackup(JSON.stringify(copy)).measures, [{ t: 5, cm: { brazo: 36 } }]);
  delete copy.data.measures; // a copy from an older version
  assert.deepEqual(parseBackup(JSON.stringify(copy)).measures, []);
});

test('los datos de ejemplo nunca tapan entrenos propios', async () => {
  const demoOn = (...ids) => JSON.stringify({ workouts: ids.map(workout), settings: { demo: true } });
  disk.set(KEY, demoOn('a')); // left on by 1.5
  assert.equal((await launch()).useStore.getState().settings.demo, false);
  disk.set(KEY, demoOn());
  assert.equal((await launch()).useStore.getState().settings.demo, true);
});
