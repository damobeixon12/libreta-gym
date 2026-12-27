import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { HELP } from '../src/data/help.ts';
import { answer, appHelp, ideas, named, reply, swaps } from '../src/lib/ask.ts';
import { FOCUS } from '../src/lib/method.ts';
import { buildDays } from '../src/lib/plan.ts';

const map = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const now = new Date(2026, 11, 26, 19).getTime(); // Saturday
const DAY = 864e5;
const PRESS = 'press-pecho-maquina';
const LEG = 'prensa-inclinada-a-45-grados';
const session = (daysAgo, exercises) => ({
  id: `w${daysAgo}`, name: 'Día', startedAt: now - daysAgo * DAY, finishedAt: now - daysAgo * DAY + 1,
  exercises: Object.entries(exercises).map(([exerciseId, [n, kg, reps]]) => ({ id: exerciseId, exerciseId, sets: Array.from({ length: n }, (_, i) => ({ id: `${i}`, kg, reps, rir: 1, done: true })) })),
});
const data = {
  workouts: [1, 8, 15, 22].map((d) => session(d, { [PRESS]: [14, 50, 10], [LEG]: [4, 100, 12], 'elevaciones-talones-prensa': [3, 60, 10] })),
  routines: [{ id: 'r', name: 'Mi rutina', days: buildDays('ppl', [1, 3, 6], ((n) => () => `d${n++}`)(0)) }],
  weekGoals: {}, bodyweights: [{ t: now - DAY, kg: 75 }],
};
const ask = (q, d = data) => answer(q, d, map, FOCUS, now).join('\n');

test('contesta con los datos de la persona, también con faltas y sin tildes', () => {
  assert.match(ask('hago suficente pecho?'), /^Pecho: sí, haces suficiente\. Haces 14 series por semana y tu objetivo va de 12 a 20/);
  assert.match(ask('¿Hago gemelos?'), /^Gemelos: te quedas corto\. Haces 3 series/);
  assert.match(ask('q me toca hoy'), /^Hoy, sábado, toca Legs/);
  assert.match(ask('que musculo me falta'), /gemelos \(3 de 12/);
  assert.match(ask('mi rutina'), /3 sesiones y es Push \/ Pull \/ Legs/);
  assert.match(ask('cuanta proteina necesito'), /entre 120 y 165 gramos/);
});

test('«la prensa» es la prensa y no los gemelos en prensa', () => {
  assert.deepEqual(named('subo peso en la prnsa', [PRESS, 'elevaciones-talones-prensa', LEG], map), [LEG]);
  assert.match(ask('cuanto peso pongo en la prensa'), /^Prensa inclinada a 45 grados: la última vez.*4 series de 12 con 100 kg/);
});

test('las palabras parecidas no se confunden', () => {
  assert.doesNotMatch(ask('que musculo me falta'), /Saltarte/); // falta / falto
  assert.doesNotMatch(ask('es bueno el curl predicador'), /dormir/); // bueno / sueño
  assert.match(ask('es bueno el curl predicador'), /No has apuntado todavía curl/);
});

test('si la máquina está ocupada propone otros que trabajan lo mismo', () => {
  assert.match(ask('esta ocupada la prensa'), /^En lugar de prensa inclinada/);
  for (const id of [PRESS, LEG, 'jalon-al-pecho-polea', 'curl-martillo-mancuernas']) {
    const other = swaps(id, map, new Set());
    assert.equal(other.length, 3, id);
    for (const o of other) assert.ok(o !== id && map[o].muscles[0] === map[id].muscles[0]);
    assert.equal(new Set(other.map((o) => map[o].equipment)).size, 3);
  }
});

test('con dolor no aconseja entrenar y lo que no sabe no se lo inventa', () => {
  assert.match(ask('me duele el hombro en el press'), /médico o un fisio/);
  assert.equal(ask('me duele el hombro').split('\n').length, 1);
  assert.equal(ask('cual es la capital de francia'), '');
  assert.equal(ask('cuentame un chiste'), '');
});

test('entiende lo que sigue a la pregunta anterior', () => {
  const r = (q, before) => reply(q, before, data, map, FOCUS, now).join('\n');
  assert.match(r('y la última vez?', 'subo peso en la prensa'), /^Prensa inclinada/);
  assert.match(r('y pecho?', 'hago gemelos'), /^Pecho/);
  assert.match(r('por qué?', 'subo peso en la prensa'), /^Prensa inclinada/);
  assert.equal(r('cuentame un chiste', 'hago gemelos'), ''); // no repite la respuesta anterior
});

test('sin entrenos ni rutina también responde, y cada idea que propone tiene respuesta', () => {
  const empty = { workouts: [], routines: [], weekGoals: {}, bodyweights: [] };
  assert.match(ask('como voy', empty), /no has apuntado ningún entreno/);
  assert.match(ask('que toca hoy', empty), /No tienes rutina/);
  for (const d of [data, empty]) for (const q of ideas(d, map, FOCUS, now)) assert.ok(ask(q, d), q);
});

test('sabe explicar la app, también con faltas', () => {
  for (const [q, a] of [
    ['de que va esta app', /tu libreta de gimnasio/], ['como funsiona la app', /tu libreta de gimnasio/], ['¿Cómo empiezo?', /Crea tu rutina/], ['eres una ia?', /entrenador de Libreta Gym/],
    ['necesito internet', /sin internet/], ['como cambio los dias de mi rutina', /«Editar»/], ['como borro una rutina', /«Eliminar rutina»/], ['donde pongo el peso', /se guarda sola/],
    ['como apunto mi peso', /Progreso › Cuerpo/], ['como pongo el rir', /casilla RIR/], ['como quito el cronometro', /Ajustes › Descanso/], ['no me llegan las notificaciones', /permite las notificaciones/],
    ['como corrijo un entreno', /«Corregir fecha y duración»/], ['como repito un entreno', /«Repetir»/], ['q son los rangos', /Hierro/], ['como quito el modo focus', /Ajustes › Modo Focus/],
    ['donde pongo fotos de progreso', /Progreso › Cuerpo/], ['como me mido el brazo', /«Apuntar medidas»/], ['como aplico un consejo', /«Aplicar»/], ['que es una semana suave', /mitad de series/], ['cambio de movil, que hago', /«Crear copia»/], ['me molesta el sonido', /«Sonido al terminar»/],
  ]) assert.match(ask(q), a, q);
});

test('las preguntas sobre los entrenos no las contesta la ayuda', () => {
  for (const q of ['como voy', 'que me toca hoy', 'hago suficiente pecho', 'que cambiarias de mi rutina', 'mi rutina esta bien', 'cuanto descanso entre series', 'que es el rir', 'subo peso en la prensa', 'cuanto peso pongo en el press', 'que musculo me falta', 'he subido de peso', 'puedo cambiar el curl martillo', 'no hay hack en mi gym', 'como mejoro mi espalda', 'que rutina hago', 'cuentame un chiste'])
    assert.equal(appHelp(q), undefined, q);
});

test('los botones que nombra la ayuda existen en la app', () => {
  const root = new URL('../src/', import.meta.url);
  const code = readdirSync(root, { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/help\.ts$|exercises\.ts$|ask\.ts$/.test(f)).map((f) => readFileSync(new URL(f.replaceAll('\\', '/').split('/').map(encodeURIComponent).join('/'), root), 'utf8')).join('\n');
  for (const { t } of HELP) for (const [, name] of t.matchAll(/«([^»]+)»/g)) assert.ok(code.includes(name), name);
});
