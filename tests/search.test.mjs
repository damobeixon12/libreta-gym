import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISES } from '../src/data/exercises.ts';
import { norm, searchExercises } from '../src/lib/search.ts';

test('normaliza mayúsculas, tildes, espacios y signos', () => {
  assert.equal(norm('  ¡JALÓN!  Agarre-V.  '), 'jalon agarre v');
  assert.equal(norm('Banco a 45º'), 'banco a 45');
});

test('press militar mancuernas encuentra las variantes sentada y de pie mediante sus alias', () => {
  const hits = searchExercises(EXERCISES, 'press militar mancuernas');

  assert.equal(hits[0]?.ex.id, 'press-hombros-sentado-mancuernas');
  assert.equal(hits[0]?.via, 'Press militar con mancuernas');
  assert.equal(
    hits.find(({ ex }) => ex.id === 'press-hombros-pie-mancuernas')?.via,
    'Press militar de pie con mancuernas'
  );
});

test('el vocabulario de gimnasio encuentra las fichas correspondientes', () => {
  const queries = [
    ['posterior maquina', 'pajaros-maquina'],
    ['peck deck posterior', 'pajaros-maquina'],
    ['pec deck', 'aperturas-maquina'],
    ['contractora', 'aperturas-maquina'],
    ['press militar en máquina', 'press-hombros-maquina'],
    ['remo hammer', 'remo-horizontal-maquina-apoyo-pecho'],
    ['polea al pecho', 'jalon-al-pecho-polea'],
    ['jalón agarre V', 'jalon-al-pecho-agarre-estrecho'],
    ['remo gironda', 'remo-sentado-polea-agarre-estrecho'],
    ['remo en T', 'remo-barra-t-apoyo-pecho'],
    ['remo bajo', 'remo-bajo-maquina-palanca'],
    ['curl araña', 'curl-arana-mancuernas'],
    ['fondos en máquina', 'fondos-maquina-triceps'],
    ['abductores máquina', 'abduccion-cadera-maquina'],
    ['aductores máquina', 'aduccion-cadera-maquina'],
    ['patada de glúteo', 'patada-gluteo-polea'],
    ['hip thrust', 'hip-thrust-barra'],
    ['crunch polea', 'crunch-rodillas-polea'],
    ['elevaciones laterales en polea', 'elevacion-lateral-a-una-mano-polea-baja'],
    ['pullover en polea', 'jalon-brazos-rectos-polea'],
    ['francés', 'press-frances-tumbado-barra-z'],
    ['prensa', 'prensa-inclinada-a-45-grados'],
    ['prensa vertical', 'prensa-vertical-piernas'],
    ['hack', 'sentadilla-hack-maquina'],
    ['gemelo sentado', 'elevaciones-talones-sentado-maquina'],
    ['sissy', 'sentadilla-sissy-maquina'],
    ['nordic', 'curl-nordico'],
  ];

  for (const [query, id] of queries) {
    const hits = searchExercises(EXERCISES, query);
    assert.ok(hits.some(({ ex }) => ex.id === id), `"${query}" debe encontrar ${id}`);
  }

  assert.equal(searchExercises(EXERCISES, 'contractora')[0]?.ex.id, 'aperturas-maquina');
});

test('jalon encuentra varios jalones y bench encuentra press banca por el nombre inglés', () => {
  const jalones = searchExercises(EXERCISES, 'jalon');
  assert.equal(jalones[0]?.via, undefined);
  assert.ok(jalones.filter(({ ex }) => ex.name.startsWith('Jalón')).length > 1);

  const banca = searchExercises(EXERCISES, 'bench')
    .find(({ ex }) => ex.id === 'press-banca-barra');
  assert.match(banca?.via ?? '', /bench/i);
});

test('combina palabras de varios campos en cualquier orden y admite plurales simples', () => {
  const query = 'TRIÁNGULOS en remos, cable';
  const [hit] = searchExercises(EXERCISES, query);
  assert.equal(hit?.ex.id, 'remo-sentado-polea-agarre-estrecho');
  assert.equal(hit?.via, 'Remo con triángulo');
  assert.deepEqual(searchExercises(EXERCISES, query + ' inexistente'), []);

  const press = searchExercises(EXERCISES, 'mancuerna de press inclinado banca')
    .find(({ ex }) => ex.id === 'press-banca-inclinado-mancuernas');
  assert.ok(press);
  assert.equal(press.via, undefined);
  assert.ok(searchExercises(EXERCISES, 'jalones').some(({ ex }) => ex.id === 'jalon-al-pecho-polea'));
});

test('ordena por campo, posición y nombre, y muestra via solo si aporta una coincidencia', () => {
  const base = EXERCISES[0];
  const list = [
    { ...base, id: 'ingles', name: 'Aperturas', en: 'Pec deck / Fly' },
    { ...base, id: 'alias-medio', name: 'Banco', aliases: ['Máquina Pec deck'] },
    { ...base, id: 'nombre-medio', name: 'Zeta Pec deck' },
    { ...base, id: 'nombre-inicio-z', name: 'Pec deck Zeta' },
    { ...base, id: 'nombre-inicio-a', name: 'Pec deck Álamo' },
    { ...base, id: 'alias-inicio', name: 'Cajón', aliases: ['Pec deck invertido'] },
  ];

  const hits = searchExercises(list, 'pec deck');
  assert.deepEqual(hits.map(({ ex, via }) => [ex.id, via]), [
    ['nombre-inicio-a', undefined],
    ['nombre-inicio-z', undefined],
    ['nombre-medio', undefined],
    ['alias-inicio', 'Pec deck invertido'],
    ['alias-medio', 'Máquina Pec deck'],
    ['ingles', 'Pec deck'],
  ]);
});

test('las consultas vacías devuelven el catálogo en su orden original y sin via', () => {
  const expected = EXERCISES.map((ex) => ({ ex }));
  for (const query of ['', ' \t ', '¡En el!']) {
    assert.deepEqual(searchExercises(EXERCISES, query), expected);
  }
});

test('los alias son únicos y no repiten los nombres propios del ejercicio', () => {
  const owners = new Map();
  for (const { id, name, en, aliases = [] } of EXERCISES) {
    assert.ok(aliases.length <= 5, `${id} tiene más de cinco alias`);
    const ownNames = new Set([name, ...en.split('/')].map(norm));

    for (const alias of aliases) {
      const key = norm(alias);
      assert.ok(key, `Alias vacío en ${id}`);
      assert.ok(!ownNames.has(key), `"${alias}" repite un nombre de ${id}`);
      assert.ok(!owners.has(key), `"${alias}" duplicado en ${owners.get(key)} y ${id}`);
      owners.set(key, id);
    }
  }
});

test('la palabra que aún escribes cuenta como prefijo', () => {
  const ids = searchExercises(EXERCISES, 'press mil').map((h) => h.ex.id);
  assert.ok(ids.includes('press-hombros-sentado-mancuernas'));
  assert.ok(searchExercises(EXERCISES, 'jal').length > 0);
  assert.equal(searchExercises(EXERCISES, 'jal ').length, 0); // finished word: no prefix
});
