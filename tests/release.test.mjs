import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { newer } from '../src/lib/release.ts';

test('solo avisa de una versión mayor que la instalada', () => {
  for (const [tag, installed, expected] of [['v1.6.0', '1.5.0', true], ['v1.10.0', '1.9.3', true], ['v2.0.0', '1.9.9', true], ['v1.6.0', '1.6.0', false], ['v1.5.9', '1.6.0', false], ['prueba', '1.6.0', false], [undefined, '1.6.0', false], ['v1.6.0', '', false]])
    assert.equal(newer(tag, installed), expected, `${tag} / ${installed}`);
});

test('la app está enlazada a sus actualizaciones', () => {
  const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.equal(expo.updates.url, `https://u.expo.dev/${expo.extra.eas.projectId}`);
  assert.equal(expo.updates.requestHeaders['expo-channel-name'], 'production');
  assert.deepEqual(expo.runtimeVersion, { policy: 'appVersion' });
});
