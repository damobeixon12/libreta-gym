import assert from 'node:assert/strict';
import test from 'node:test';
import { addMeasures, dropLast, photoName, readPhotoName, seriesOf, takenAt, validCm } from '../src/lib/body.ts';

const day = (d, h = 9) => new Date(2026, 5, d, h).getTime();

test('las medidas del mismo día se juntan y las de otro van aparte', () => {
  let log = addMeasures([], { cintura: 82, brazo: 36 }, day(1));
  log = addMeasures(log, { brazo: 36.5 }, day(1, 20));
  assert.deepEqual(log, [{ t: day(1), cm: { cintura: 82, brazo: 36.5 } }]);
  log = addMeasures(log, { brazo: 37 }, day(30));
  assert.deepEqual(seriesOf(log, 'brazo').map((p) => p.y), [36.5, 37]);
  assert.deepEqual(seriesOf(log, 'cintura').map((p) => p.y), [82]);
  // Deleting the last one leaves the day out only when it has nothing else.
  assert.equal(dropLast(log, 'brazo').length, 1);
  assert.deepEqual(seriesOf(dropLast(log, 'cintura'), 'brazo').length, 2);
  assert.deepEqual([validCm(82), validCm(3), validCm(undefined), validCm('82')], [true, false, false, false]);
});

test('el nombre de la foto guarda la fecha y la postura', () => {
  const name = photoName(day(3), 'lado', 'file:///tmp/IMG_1.HEIC');
  assert.equal(name, `${day(3)}-lado.heic`);
  assert.deepEqual(readPhotoName(name), { t: day(3), pose: 'lado' });
  assert.equal(photoName(day(3), 'frente', 'data:image/png;base64,AA'), `${day(3)}-frente.jpg`);
  assert.equal(readPhotoName('.DS_Store'), undefined);
});

test('una foto antigua va a su fecha, y una fecha rara a hoy', () => {
  assert.equal(takenAt({ DateTimeOriginal: '2026:06:01 09:00:00' }, day(9)), day(1));
  for (const bad of [undefined, null, {}, { DateTimeOriginal: '0000:00:00 00:00:00' }, { DateTimeOriginal: '2030:01:01 00:00:00' }]) assert.equal(takenAt(bad, day(9)), day(9));
});
