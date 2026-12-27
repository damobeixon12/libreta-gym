import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type ComponentProps, type ReactNode } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { Tap } from '@/components/tap';
import { Card, Chip, Icon, Input, numText, parseNum, Row, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { showMenu } from '@/components/menu';
import { stopTimer, tryVolume } from '@/components/set-timer';
import { UpdateRow } from '@/components/update-row';
import { exportBackup, exportCsv, pickBackup } from '@/lib/export';
import { fmtDate } from '@/lib/dates';
import { addBodyweight, copyNames, getExerciseMap, hasSim, readCopy, saveCopy, useStore, wipeData, withoutSim, type Data, type Settings } from '@/lib/store';
import { simulateWeeks } from '@/lib/training';
import type { Routine } from '@/lib/types';
import { WEIGH_HOW } from '@/lib/weigh';

const fail = (e: unknown) => Alert.alert('No se pudo completar', e instanceof Error ? e.message : String(e));

type Symbol = Pick<ComponentProps<typeof Icon>, 'ios' | 'md'>;
const SECTIONS = {
  perfil: { title: 'Perfil y peso', color: '#0A84FF', ios: 'person.fill', md: 'person' },
  focus: { title: 'Modo Focus', color: '#D6336C', ios: 'target', md: 'target' },
  chat: { title: 'Tu entrenador', color: '#0B7A88', ios: 'bubble.left.and.text.bubble.right.fill', md: 'forum' },
  descanso: { title: 'Descanso', color: '#E8830C', ios: 'timer', md: 'timer' },
  entreno: { title: 'Durante el entreno', color: '#1FA855', ios: 'dumbbell.fill', md: 'fitness_center' },
  datos: { title: 'Copias y datos', color: '#5E5CE6', ios: 'externaldrive.fill', md: 'database' },
  pruebas: { title: 'Ejemplo y pruebas', color: '#6B7280', ios: 'testtube.2', md: 'science' },
} satisfies Record<string, Symbol & { title: string; color: string }>;
type Section = keyof typeof SECTIONS;

const VOLUMES = [['Suave', 0.25], ['Normal', 0.5], ['Alto', 0.75], ['Máximo', 1]] as const;
const secs = (s: number) => (s < 120 ? `${s} s` : `${s / 60} min`.replace('.', ','));

function Tile({ ios, md, color }: Symbol & { color: string }) {
  return (
    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} md={md} size={20} color="#fff" />
    </View>
  );
}

/** Label on top, choices below. */
function Choice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <Txt style={{ fontWeight: '600' }}>{title}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </Card>
  );
}

/** Settings: a short menu; each entry opens its own page (`?s=`). */
export default function SettingsScreen() {
  const c = useTheme();
  const { s } = useLocalSearchParams<{ s?: Section }>();
  const settings = useStore((s) => s.settings);
  const count = useStore((s) => s.workouts.length);
  const set = useStore((s) => s.set);
  const patch = (p: Partial<Settings>) => set((d) => ({ ...d, settings: { ...d.settings, ...p } }));

  const restore = async (pick: () => Data | undefined | Promise<Data | undefined>) => {
    try {
      const data = await pick();
      if (!data) return;
      Alert.alert(
        '¿Restaurar copia?',
        `La copia contiene ${data.workouts.length} entrenamientos y ${data.routines.length} rutinas. Sustituirá tus ${count} entrenamientos actuales. Haz antes una copia si quieres conservarlos.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Restaurar', style: 'destructive', onPress: () => { stopTimer(); set(() => data); Alert.alert('Copia restaurada'); } },
        ],
      );
    } catch (e) {
      fail(e);
    }
  };

  const autoCopies = () => {
    const names = copyNames();
    if (!names.length) return Alert.alert('Aún no hay copias', 'La primera se guarda sola el próximo día que uses la app o al terminar un entrenamiento.');
    showMenu('Restaurar copia automática', names.map((n) => ({ text: fmtDate(new Date(`${n.slice(6, 16)}T12:00`).getTime()), onPress: () => restore(() => readCopy(n)) })));
  };

  const runSim = (routine?: Routine) => {
    const st = useStore.getState();
    const sex = st.settings.sex ?? 'hombre';
    const { workouts, bodyweights } = simulateWeeks({ routine, exercises: getExerciseMap(), now: Date.now(), sex, bodyweight: st.settings.bodyweight ?? (sex === 'mujer' ? 60 : 75) });
    set((all) => {
      const d = withoutSim(all);
      const mine = new Set(d.bodyweights.map((b) => new Date(b.t).toDateString())); // a real weight always wins
      return {
        ...d,
        workouts: [...d.workouts, ...workouts].sort((a, b) => b.startedAt - a.startedAt),
        bodyweights: [...d.bodyweights, ...bodyweights.filter((b) => !mine.has(new Date(b.t).toDateString())).map((b) => ({ ...b, sim: true }))].sort((a, b) => a.t - b.t),
        settings: { ...d.settings, demo: false, bodyweight: d.settings.bodyweight ?? bodyweights.at(-1)?.kg },
      };
    });
    Alert.alert('Listo 💪', `${workouts.length} sesiones simuladas en 4 semanas. Mira Historial y Progreso.`);
  };
  const simulated = useStore(hasSim);
  const routines = useStore((s) => s.routines);
  const simulate = () =>
    routines.length > 1
      ? showMenu('¿Con qué rutina?', routines.map((r) => ({ text: r.name, onPress: () => runSim(r) })))
      : runSim(routines[0]);
  const wipe = () =>
    Alert.alert('¿Borrar todos tus datos?', `Se borrarán ${count} entrenamientos, objetivos, notas, pesos y medidas. Tus rutinas y tus fotos se quedan. Antes guardo una copia automática por si te arrepientes.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => { stopTimer(); saveCopy(); wipeData(); Alert.alert('Datos borrados'); } },
    ]);

  type Flag = { [K in keyof Settings]-?: Settings[K] extends boolean ? K : never }[keyof Settings];
  const toggle = (key: Flag, title: string, subtitle?: string, last?: boolean) => (
    <Row title={title} subtitle={subtitle} last={last} right={<Switch accessibilityLabel={title} value={settings[key]} onValueChange={(v) => patch({ [key]: v })} trackColor={{ true: c.accent }} />} />
  );

  if (!s) {
    // «Perfil» is the card on top.
    const state = {
      focus: settings.focus ? 'Activado · 12–20 series, 8–12 reps, RIR 1–2' : 'Apagado · rangos generales',
      chat: settings.chat ? 'Activado · pregúntale lo que quieras' : 'Apagado · resuelve dudas de tus entrenos',
      descanso: settings.restEnabled ? `${settings.restFixed ? secs(settings.restSeconds) : 'Automático'} · ${settings.restSound ? `sonido ${VOLUMES.find((v) => v[1] === settings.restVolume)?.[0].toLowerCase() ?? ''}` : 'sin sonido'}` : 'No cuenta solo',
      entreno: settings.expert ? 'Modo experto activado' : 'Modo experto apagado',
      datos: `${count} ${count === 1 ? 'entreno guardado' : 'entrenos guardados'}`,
      pruebas: settings.demo ? 'Viendo datos de ejemplo' : 'Datos de ejemplo, simulación y borrado',
    };
    return (
      <Screen>
        <Tap onPress={() => router.push({ pathname: '/settings', params: { s: 'perfil' } })} accessibilityLabel="Editar perfil" style={{ backgroundColor: c.card, borderRadius: 18, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: c.onAccent, fontSize: 26, fontWeight: '900' }}>{(settings.name ?? '?')[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="title" style={{ fontWeight: '800' }}>{settings.name ?? 'Ponte un nombre'}</Txt>
            <Txt v="secondary">{settings.bodyweight ? `${numText(settings.bodyweight)} kg` : 'Añade tu peso'}{settings.sex ? ` · ${settings.sex === 'mujer' ? 'Mujer' : 'Hombre'}` : ''}</Txt>
          </View>
          <Txt v="secondary">›</Txt>
        </Tap>
        <Card>
          {(Object.keys(state) as (keyof typeof state)[]).map((k, i, all) => (
            <Row key={k} icon={<Tile {...SECTIONS[k]} />} title={SECTIONS[k].title} subtitle={state[k]} onPress={() => router.push({ pathname: '/settings', params: { s: k } })} last={i === all.length - 1} />
          ))}
        </Card>
        <Card><Row icon={<Tile ios="questionmark.circle.fill" md="help" color="#0A84FF" />} title="Ayuda" subtitle="Pregunta cómo se hace cualquier cosa." onPress={() => router.push('/ask')} last /></Card>
        <Card><UpdateRow /></Card>
        <Txt v="small" style={{ textAlign: 'center' }}>Todo se guarda solo en este móvil.</Txt>
      </Screen>
    );
  }

  const page: Record<Section, ReactNode> = {
    perfil: (
      <>
        <Card style={{ padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt style={{ flex: 1 }}>Nombre</Txt>
            <Input defaultValue={settings.name ?? ''} onChangeText={(t) => patch({ name: t.trim() || undefined })} placeholder="Cómo te llamo" maxLength={24} accessibilityLabel="Nombre" style={{ width: 160 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt style={{ flex: 1 }}>Peso corporal (kg)</Txt>
            <Input
              defaultValue={numText(settings.bodyweight)}
              onEndEditing={(e) => { const n = parseNum(e.nativeEvent.text); if (n && n >= 30 && n <= 300 && n !== settings.bodyweight) addBodyweight(n); }}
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
          <Txt v="small">Se usan para calcular tus rangos.</Txt>
        </Card>
        <Card>{toggle('weighIn', 'Recordarme que me pese', 'Una vez al mes, al abrir la app.', true)}</Card>
        {settings.weighIn && (
          <Choice title="Si lo pospongo, avisarme">
            {([['Cada día', 1], ['Cada 3 días', 3], ['Cada semana', 7]] as const).map(([t, v]) => <Chip key={v} label={t} on={settings.weighEvery === v} onPress={() => patch({ weighEvery: v })} />)}
            <Txt v="small">A las 8:00. Pésate siempre igual: {WEIGH_HOW[0].toLowerCase() + WEIGH_HOW.slice(1)}</Txt>
          </Choice>
        )}
      </>
    ),
    focus: (
      <>
        <Card>{toggle('focus', 'Modo Focus', 'Mucho volumen, bien hecho y cerca del fallo.', true)}</Card>
        <Card style={{ padding: 16, gap: 14 }}>
          <Txt style={{ fontWeight: '600' }}>Lo que persigue</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[['12–20', 'series por músculo y semana'], ['8–12', 'repeticiones por serie'], ['1–2', 'en recámara (RIR)']].map(([n, t]) => (
              <View key={t} style={{ flex: 1, backgroundColor: c.fill, borderRadius: 14, padding: 10, gap: 2, opacity: settings.focus ? 1 : 0.5 }}>
                <Text style={{ color: c.text, fontSize: 20, fontWeight: '900' }}>{n}</Text>
                <Txt v="small">{t}</Txt>
              </View>
            ))}
          </View>
          <Txt v="small">Inspirado en La Meseta. La app mide con esto tus barras, tu nota de la semana, los avisos de subir peso y el análisis. Los músculos pequeños, como antebrazo u oblicuos, piden menos.</Txt>
          <Txt v="small">Si lo apagas, cada músculo y cada ejercicio usan su rango general y vale dejar hasta 3 en recámara. Tus rutinas no cambian.</Txt>
        </Card>
      </>
    ),
    chat: (
      <>
        <Card>
          {toggle('chat', 'Botón para preguntarle', 'Sale en Entrenar y en Progreso.', !settings.chat)}
          {settings.chat && <Row title="Hacerle una pregunta" onPress={() => router.push('/ask')} last />}
        </Card>
        <Card style={{ padding: 16, gap: 12 }}>
          <Txt style={{ fontWeight: '600' }}>Qué sabe hacer</Txt>
          {['Explicarte cómo funciona la app y dónde está cada cosa.', 'Decirte qué toca hoy, cómo vas o por qué no subes en un ejercicio.', 'Contarte lo que hiciste la última vez y qué peso poner.', 'Buscarte otro ejercicio si la máquina está ocupada.', 'Resolver dudas básicas: descanso, proteína, agujetas, cardio…'].map((t) => <Txt key={t} v="small">• {t}</Txt>)}
          <Txt v="small">Funciona dentro del móvil, sin internet y gratis. Contesta con tus datos y con lo que sabe de la app, así que no vale para charlar de otros temas.</Txt>
        </Card>
      </>
    ),
    descanso: (
      <>
        <Card>{toggle('restEnabled', 'Empezar a contar solo', 'Al completar cada serie.', true)}</Card>
        {settings.restEnabled && (
          <Choice title="Tiempo de descanso">
            <Chip label="Automático" on={!settings.restFixed} onPress={() => patch({ restFixed: false })} />
            {[60, 90, 120, 150, 180, 240].map((n) => (
              <Chip key={n} label={secs(n)} on={!!settings.restFixed && settings.restSeconds === n} onPress={() => patch({ restFixed: true, restSeconds: n })} />
            ))}
            {!settings.restFixed && <Txt v="small">3 min en básicos pesados y entre 1 y 2 en el resto. Toca ⏱ en un ejercicio para fijar el suyo.</Txt>}
          </Choice>
        )}
        <Card>
          {toggle('restSound', 'Sonido al terminar', 'También en silencio o con el móvil bloqueado.')}
          {toggle('restNag', 'Avisarme si me paso', '3 avisos seguidos si descansas el doble.', true)}
        </Card>
        {settings.restSound && (
          <Choice title="Volumen del sonido">
            {VOLUMES.map(([t, v]) => <Chip key={t} label={t} on={settings.restVolume === v} onPress={() => { patch({ restVolume: v }); tryVolume(v); }} />)}
          </Choice>
        )}
      </>
    ),
    entreno: (
      <Card>
        {toggle('sessionClock', 'Tiempo total arriba', 'Cuánto llevas de sesión.')}
        {toggle('autoOrder', 'Ordenar por lo que hago', 'El ejercicio que empiezas sube a su puesto.')}
        {toggle('expert', 'Modo experto', 'Ficha de cada máquina: asiento, agarre y gimnasio.', true)}
      </Card>
    ),
    datos: (
      <>
        <Txt v="section">Copia de seguridad</Txt>
        <Card>
          <Row title="Crear copia" subtitle="Guárdala fuera del móvil, en tu nube. No lleva tus fotos." onPress={() => exportBackup().catch(fail)} />
          <Row title="Restaurar una copia" onPress={() => restore(pickBackup)} />
          <Row title="Copias automáticas" subtitle="Las 7 últimas. Se borran si borras la app." onPress={autoCopies} last />
        </Card>
        <Txt v="section">Excel</Txt>
        <Card><Row title="Exportar historial" subtitle="Un archivo CSV con una fila por serie." onPress={() => exportCsv().catch(fail)} last /></Card>
      </>
    ),
    pruebas: (
      <>
        <Card>
          {/* With a history of one's own it would only hide it. */}
          {(count === 0 || settings.demo) && toggle('demo', 'Ver datos de ejemplo', 'Se quitan solos al empezar un entreno.')}
          <Row title="Ver el tutorial otra vez" onPress={() => { patch({ tutorialDone: false }); router.dismissAll(); }} />
          <Row title="Repetir el registro inicial" onPress={() => { patch({ onboarded: false }); router.dismissAll(); }} last />
        </Card>
        <Card>
          <Row title="Simular 4 semanas entrenando" subtitle="No toca tus entrenos ni tus pesos." onPress={simulate} last={!simulated} />
          {simulated && <Row title="Quitar la simulación" onPress={() => { set(withoutSim); Alert.alert('Simulación quitada'); }} last />}
        </Card>
        <Card><Row danger title="Borrar todos mis datos" subtitle="Se quedan tus rutinas, ejercicios propios, fotos y perfil." onPress={wipe} last /></Card>
      </>
    ),
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: SECTIONS[s].title }} />
      {page[s]}
    </Screen>
  );
}
