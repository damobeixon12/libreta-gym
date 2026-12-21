import { router } from 'expo-router';
import { Alert, Switch, View } from 'react-native';

import { Card, Chip, Input, numText, parseNum, Row, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { showMenu } from '@/components/menu';
import { stopTimer } from '@/components/set-timer';
import { exportBackup, exportCsv, pickBackup } from '@/lib/export';
import { addBodyweight, getExerciseMap, useStore, wipeData } from '@/lib/store';
import { simulateWeeks } from '@/lib/training';
import type { Routine } from '@/lib/types';

const fail = (e: unknown) => Alert.alert('No se pudo completar', e instanceof Error ? e.message : String(e));

export default function SettingsScreen() {
  const c = useTheme();
  const settings = useStore((s) => s.settings);
  const count = useStore((s) => s.workouts.length);
  const set = useStore((s) => s.set);
  const patch = (p: Partial<typeof settings>) => set((d) => ({ ...d, settings: { ...d.settings, ...p } }));

  const restore = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      Alert.alert(
        '¿Restaurar copia?',
        `La copia contiene ${data.workouts.length} entrenamientos y ${data.routines.length} rutinas. Sustituirá tus ${count} entrenamientos actuales. Haz antes una copia si quieres conservarlos.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Restaurar', style: 'destructive', onPress: () => { set(() => data); Alert.alert('Copia restaurada'); } },
        ],
      );
    } catch (e) {
      fail(e);
    }
  };

  const runSim = (routine?: Routine) => {
    const st = useStore.getState();
    const sex = st.settings.sex ?? 'hombre';
    const { workouts, bodyweights } = simulateWeeks({ routine, exercises: getExerciseMap(), now: Date.now(), sex, bodyweight: st.settings.bodyweight ?? (sex === 'mujer' ? 60 : 75) });
    set((d) => ({
      ...d,
      workouts: [...d.workouts.filter((w) => !w.id.startsWith('sim-')), ...workouts].sort((a, b) => b.startedAt - a.startedAt),
      bodyweights: [...d.bodyweights.filter((b) => !bodyweights.some((x) => new Date(x.t).toDateString() === new Date(b.t).toDateString())), ...bodyweights].sort((a, b) => a.t - b.t),
      settings: { ...d.settings, demo: false, bodyweight: d.settings.bodyweight ?? bodyweights.at(-1)?.kg },
    }));
    Alert.alert('Listo 💪', `${workouts.length} sesiones simuladas en 4 semanas. Mira Historial y Progreso.`);
  };
  const routines = useStore((s) => s.routines);
  const simulate = () =>
    routines.length > 1
      ? showMenu('¿Con qué rutina?', routines.map((r) => ({ text: r.name, onPress: () => runSim(r) })))
      : runSim(routines[0]);
  const wipe = () =>
    Alert.alert('¿Borrar todos tus datos?', `Se borrarán ${count} entrenamientos, objetivos, notas y pesos. Tus rutinas se quedan. No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => { stopTimer(); wipeData(); Alert.alert('Datos borrados'); } },
    ]);

  return (
    <Screen>
      <Txt v="section">Perfil</Txt>
      <Card style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt style={{ flex: 1 }}>Nombre</Txt>
          <Input defaultValue={settings.name ?? ''} onChangeText={(t) => patch({ name: t.trim() || undefined })} placeholder="Cómo te llamo" maxLength={24} accessibilityLabel="Nombre" style={{ width: 160 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt style={{ flex: 1 }}>Peso corporal</Txt>
          <Input
            defaultValue={numText(settings.bodyweight)}
            onEndEditing={(e) => { const n = parseNum(e.nativeEvent.text); if (n && n >= 30 && n <= 300) addBodyweight(n); }}
            keyboardType="decimal-pad"
            placeholder="kg"
            accessibilityLabel="Peso corporal en kg"
            style={{ width: 96, textAlign: 'center' }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Hombre" on={settings.sex === 'hombre'} onPress={() => patch({ sex: 'hombre' })} />
          <Chip label="Mujer" on={settings.sex === 'mujer'} onPress={() => patch({ sex: 'mujer' })} />
        </View>
        <Txt v="small">Los rangos comparan tu 1RM estimado con tu peso corporal. Solo se guarda en el teléfono.</Txt>
      </Card>

      <Txt v="section">Contador de descanso</Txt>
      <Card>
        <Row title="Contar solo al completar una serie" subtitle="Avisa al llegar al tiempo elegido y vibra hasta que toques «Voy»" right={<Switch value={settings.restEnabled} onValueChange={(v) => patch({ restEnabled: v })} trackColor={{ true: c.accent }} />} />
        <Row title="Sonido al terminar el descanso" subtitle="Suena aunque uses otra app, tengas el móvil bloqueado o en silencio. No corta tu música." right={<Switch value={settings.restSound} onValueChange={(v) => patch({ restSound: v })} trackColor={{ true: c.accent }} />} last={!settings.restEnabled} />
        {settings.restEnabled && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16 }}>
            <Chip label="Auto según ejercicio" on={!settings.restFixed} onPress={() => patch({ restFixed: false })} />
            {[60, 90, 120, 150, 180, 240].map((s) => (
              <Chip key={s} label={s < 120 ? `${s} s` : `${s / 60} min`.replace('.5', ',5')} on={!!settings.restFixed && settings.restSeconds === s} onPress={() => patch({ restFixed: true, restSeconds: s })} />
            ))}
            <Txt v="small">Auto: 3 min en básicos pesados (sentadilla, banca…), 1–1,5 min en aislamiento. En cada ejercicio puedes tocar ⏱ para fijar el suyo.</Txt>
          </View>
        )}
      </Card>

      <Txt v="section">Orden de los ejercicios</Txt>
      <Card>
        <Row
          title="Ordenar por lo que haga primero"
          subtitle="Al terminar, la sesión se guarda en el orden real en que hiciste los ejercicios. Si lo apagas, se queda como la tengas puesta."
          right={<Switch value={settings.autoOrder} onValueChange={(v) => patch({ autoOrder: v })} trackColor={{ true: c.accent }} />}
          last
        />
      </Card>

      <Txt v="section">Modo experto</Txt>
      <Card>
        <Row
          title="Activar modo experto"
          subtitle="Ficha de máquina en cada ejercicio (asiento, agarre, gimnasio) para repetir la configuración. Aquí irán las funciones avanzadas."
          right={<Switch value={!!settings.expert} onValueChange={(v) => patch({ expert: v })} trackColor={{ true: c.accent }} />}
          last
        />
      </Card>

      <Txt v="section">Tus datos</Txt>
      <Card>
        <Row title="Exportar historial (CSV)" subtitle="Una fila por serie; se abre en Excel o Google Sheets" onPress={() => exportCsv().catch(fail)} />
        <Row title="Crear copia de seguridad" subtitle="Archivo .json con todo: entrenamientos, rutinas, ejercicios propios y notas" onPress={() => exportBackup().catch(fail)} />
        <Row title="Restaurar copia de seguridad" onPress={restore} last />
      </Card>
      <Txt v="small" style={{ marginHorizontal: 4 }}>Todo se guarda en el teléfono al instante y funciona sin conexión. No hay cuenta ni servidor: guarda la copia en tu nube o envíatela para no perderla si cambias de móvil.</Txt>

      <Txt v="section">Demostración</Txt>
      <Card>
        <Row
          title="Ver datos de demostración"
          subtitle="Muestra 8 semanas de ejemplo en Historial y Progreso. No se mezclan ni se guardan con tu historial."
          right={<Switch value={settings.demo} onValueChange={(v) => patch({ demo: v })} trackColor={{ true: c.accent }} />}
        />
        <Row title="Ver el tutorial otra vez" onPress={() => { patch({ tutorialDone: false }); router.back(); }} last />
      </Card>

      <Txt v="section">🛠 Admin · pruebas</Txt>
      <Card>
        <Row title="Simular 4 semanas entrenando" subtitle="Crea un mes de sesiones realistas con tu rutina para ver cómo quedaría la app. Se mezclan con tu historial: bórralas con la opción de abajo." onPress={simulate} />
        <Row title="Borrar todos mis datos" subtitle="Entrenamientos, objetivos, notas, pesos y ajustes por ejercicio. Mantiene tus rutinas, ejercicios propios y perfil." onPress={wipe} />
        <Row title="Repetir el registro inicial" onPress={() => { patch({ onboarded: false }); router.back(); }} last />
      </Card>
    </Screen>
  );
}
