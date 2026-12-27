import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { inMatrix, MATRIX } from '../src/data/matrix.ts';
import { searchExercises } from '../src/lib/search.ts';

const MUSCLES = [
  'pecho', 'espalda', 'dorsales', 'trapecio', 'hombros', 'biceps', 'triceps',
  'antebrazos', 'abdominales', 'oblicuos', 'lumbares', 'gluteos', 'cuadriceps',
  'isquiotibiales', 'aductores', 'abductores', 'gemelos', 'cardio',
];

const EQUIPMENT = [
  'maquina', 'polea', 'barra', 'mancuernas', 'bandas', 'peso_corporal', 'kettlebell', 'otro',
];

const MODES = [
  'weight_reps', 'bodyweight', 'assisted', 'reps', 'duration', 'distance',
];

function normalizeName(name) {
  return name.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

function assertUnique(keyFor) {
  const seen = new Map();

  for (const exercise of EXERCISES) {
    const key = keyFor(exercise);
    assert.ok(!seen.has(key), `Duplicado "${key}" en ${seen.get(key)} y ${exercise.id}`);
    seen.set(key, exercise.id);
  }
}

test('el catálogo contiene al menos 320 ejercicios', () => {
  assert.ok(EXERCISES.length >= 320, `Solo hay ${EXERCISES.length} ejercicios`);
});

test('el catálogo incluye las aperturas hacia abajo y la extensión con V invertida', () => {
  for (const [name, equipment, muscle] of [
    ['Aperturas de pecho hacia abajo en máquina', 'maquina', 'pecho'],
    ['Extensión de tríceps en polea con agarre en V invertido', 'polea', 'triceps'],
  ]) {
    const exercise = EXERCISES.find(ex => normalizeName(ex.name).includes(normalizeName(name)));
    assert.ok(exercise, `Falta "${name}"`);
    assert.equal(exercise.equipment, equipment);
    assert.equal(exercise.muscles[0], muscle);
    assert.ok(exercise.aliases?.length >= 2 && exercise.aliases.length <= 4);
  }
});

test('los ejercicios con carga explícita o lados usan modos compatibles', () => {
  for (const { id, load, uni, mode } of EXERCISES) {
    if (load !== undefined) assert.ok(['total', 'lado', 'mano'].includes(load), `Carga no válida en ${id}`);
    if (uni) assert.ok(mode !== 'duration' && mode !== 'distance', `Registro por lados no válido en ${id}`);
  }
});

test('los identificadores son slugs únicos en minúsculas', () => {
  for (const { id } of EXERCISES) {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }

  assertUnique(({ id }) => id);
});

test('los nombres en español son únicos sin distinguir mayúsculas ni acentos', () => {
  assertUnique(({ id, name }) => {
    const normalized = normalizeName(name);
    assert.ok(normalized, `Falta el nombre en español de ${id}`);
    return normalized;
  });
});

test('los pares de nombre en inglés y material son únicos', () => {
  assertUnique(({ id, en, equipment }) => {
    const normalized = normalizeName(en);
    assert.ok(normalized, `Falta el nombre en inglés de ${id}`);
    return JSON.stringify([normalized, equipment]);
  });
});

test('cada ejercicio tiene de uno a tres músculos válidos y aparecen todos los grupos', () => {
  const covered = new Set();

  for (const { id, muscles } of EXERCISES) {
    assert.ok(Array.isArray(muscles), `${id} debe tener una lista de músculos`);
    assert.ok(muscles.length >= 1 && muscles.length <= 3, `${id} debe indicar de 1 a 3 músculos`);
    assert.equal(new Set(muscles).size, muscles.length, `${id} repite músculos`);

    for (const muscle of muscles) {
      assert.ok(MUSCLES.includes(muscle), `Músculo no válido en ${id}: ${muscle}`);
      covered.add(muscle);
    }
  }

  assert.deepEqual(covered, new Set(MUSCLES));
});

test('los materiales y modos son válidos y todos los materiales están representados', () => {
  const covered = new Set();

  for (const { id, equipment, mode } of EXERCISES) {
    assert.ok(EQUIPMENT.includes(equipment), `Material no válido en ${id}: ${equipment}`);
    assert.ok(MODES.includes(mode), `Modo no válido en ${id}: ${mode}`);
    covered.add(equipment);
  }

  assert.deepEqual(covered, new Set(EQUIPMENT));
});

test('hay al menos 15 ejercicios con bandas y 12 con kettlebell', () => {
  const bandCount = EXERCISES.filter(({ equipment }) => equipment === 'bandas').length;
  const kettlebellCount = EXERCISES.filter(({ equipment }) => equipment === 'kettlebell').length;

  assert.ok(bandCount >= 15, `Solo hay ${bandCount} ejercicios con bandas`);
  assert.ok(kettlebellCount >= 12, `Solo hay ${kettlebellCount} ejercicios con kettlebell`);
});

test('cada máquina Matrix lleva a ejercicios que existen y ninguna máquina de fuerza nueva se queda sin ellos', () => {
  const ids = new Set(EXERCISES.map(({ id }) => id));
  for (const id of Object.keys(MATRIX)) assert.ok(ids.has(id), `Matrix apunta a un ejercicio que no existe: ${id}`);
  assert.ok(MATRIX['remo-barra-t-maquina-agarre-estrecho'].includes('Matrix Magnum T-bar Row'));
  assert.equal(EXERCISES.find(({ id }) => id === 'remo-barra-t-maquina-agarre-ancho').muscles[0], 'espalda');
  assert.equal(EXERCISES.find(({ id }) => id === 'remo-barra-t-maquina-agarre-estrecho').muscles[0], 'dorsales');
  assert.ok(searchExercises(EXERCISES, 'matrix').length >= 80);
  assert.ok(searchExercises(EXERCISES, 'matrix remo').every(({ ex }) => MATRIX[ex.id]));
  assert.ok(inMatrix({ id: 'face-pull-cuerda', equipment: 'polea' }));
  assert.ok(!inMatrix({ id: 'flexiones', equipment: 'peso_corporal' }));
});
