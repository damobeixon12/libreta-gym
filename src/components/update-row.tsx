import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Alert, Linking } from 'react-native';

import { Row } from '@/components/ui';
import { fmtDate } from '@/lib/dates';
import { latestTag, newer, RELEASES } from '@/lib/release';
import { useStore } from '@/lib/store';

const VERSION = Constants.expoConfig?.version ?? '';

/**
 * Version of the app and the button to look for a newer one. It is not needed to get updates: expo-updates looks for
 * them on every launch and uses them on the next one.
 */
export function UpdateRow() {
  const { currentlyRunning, isUpdatePending } = Updates.useUpdates();
  const training = useStore((s) => s.workouts.some((w) => !w.finishedAt));
  const [busy, setBusy] = useState(false);

  const look = async () => {
    setBusy(true);
    try {
      let failed = false;
      if (Updates.isEnabled && !__DEV__) {
        try {
          const found = await Updates.checkForUpdateAsync();
          if (found.isAvailable || found.isRollBackToEmbedded) {
            await Updates.fetchUpdateAsync(); // the row turns into «Actualización lista»
            return;
          }
        } catch {
          failed = true; // GitHub may still answer, and tells a server problem from having no connection
        }
      }
      // Changes in the native part (permissions, the island…) cannot arrive that way: those need the whole app.
      if (newer(await latestTag(), VERSION))
        Alert.alert('Hay una versión nueva', 'Esta hay que descargarla e instalarla encima. No borres la app: tus datos se quedan.', [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Descargar', onPress: () => { Linking.openURL(RELEASES).catch(() => {}); } },
        ]);
      else if (failed) Alert.alert('No se pudo comprobar', 'El servidor de actualizaciones no responde. No es tu conexión: prueba más tarde.');
      else Alert.alert('Estás al día', 'Tienes la última versión.');
    } catch {
      Alert.alert('No se pudo comprobar', 'Mira si tienes internet y prueba otra vez.');
    } finally {
      setBusy(false);
    }
  };
  const restart = () => {
    if (training) return Alert.alert('Termina antes el entreno', 'La actualización ya está descargada. Se pondrá sola la próxima vez que abras la app.');
    Updates.reloadAsync().catch(() => Alert.alert('No se pudo reiniciar', 'Cierra la app del todo y ábrela otra vez.'));
  };

  if (isUpdatePending) return <Row title="Actualización lista" subtitle="Toca para reiniciar la app y ponerla." onPress={restart} last />;
  const from = !currentlyRunning.isEmbeddedLaunch && currentlyRunning.createdAt ? ` · actualizada el ${fmtDate(currentlyRunning.createdAt.getTime())}` : '';
  return <Row title="Buscar actualizaciones" subtitle={busy ? 'Buscando…' : `Versión ${VERSION}${from}`} onPress={busy ? undefined : look} last />;
}
