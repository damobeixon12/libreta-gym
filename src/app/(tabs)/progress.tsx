import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { HypertrophyView, RanksView } from '@/components/progress-views';
import { Tap } from '@/components/tap';
import { WeekCoachView } from '@/components/week-coach';
import { Button, Card, Empty, Input, Row, TabScreen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { MUSCLES } from '@/lib/labels';
import { compareWeeks, fmtNum, weekStart, weeklySummary } from '@/lib/progress';
import { useExerciseMap, useStore, useWorkouts } from '@/lib/store';
import type { Muscle } from '@/lib/types';

const WEEK = 7 * 864e5;
// DST-safe: step via Date, then snap to Monday 00:00 again.
const shiftWeek = (start: number, n: number) => weekStart(start + n * WEEK + 12 * 36e5);

function WeekView() {
  const c = useTheme();
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const demo = useStore((s) => s.settings.demo);
  const notes = useStore((s) => s.weekNotes);
  const set = useStore((s) => s.set);
  const [start, setStart] = useState(() => weekStart(Date.now()));
  const [thisWeek] = useState(() => weekStart(Date.now()));

  const cur = weeklySummary(workouts, map, start);
  const prev = weeklySummary(workouts, map, shiftWeek(start, -1));
  const diffs = compareWeeks(cur, prev);
  const muscles = (Object.entries(cur.setsByMuscle) as [Muscle, number][]).sort((a, b) => b[1] - a[1]);
  const maxSets = Math.max(1, ...muscles.map((m) => m[1]));

  // Exercises with history, most recently trained first.
  const trained = useMemo(() => {
    const seen = new Map<string, number>();
    for (const w of workouts) if (w.finishedAt) for (const e of w.exercises) if (e.sets.some((s) => s.done && !s.warmup)) seen.set(e.exerciseId, Math.max(seen.get(e.exerciseId) ?? 0, w.startedAt));
    return [...seen.entries()].sort((a, b) => b[1] - a[1]);
  }, [workouts]);

  const stat = (label: string, value: string) => (
    <View style={{ flex: 1, padding: 14, gap: 2 }}>
      <Txt v="large">{value}</Txt>
      <Txt v="small">{label}</Txt>
    </View>
  );

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setStart(shiftWeek(start, -1))} hitSlop={12} accessibilityLabel="Semana anterior" style={{ padding: 8 }}>
          <Txt style={{ color: c.accent, fontSize: 22 }}>‹</Txt>
        </Pressable>
        <Txt v="title" style={{ fontSize: 17 }}>{start === thisWeek ? 'Esta semana' : `Semana del ${fmtDate(start)}`}</Txt>
        <Pressable onPress={() => start < thisWeek && setStart(shiftWeek(start, 1))} hitSlop={12} accessibilityLabel="Semana siguiente" style={{ padding: 8, opacity: start < thisWeek ? 1 : 0.3 }}>
          <Txt style={{ color: c.accent, fontSize: 22 }}>›</Txt>
        </Pressable>
      </View>

      <WeekCoachView start={start} />

      <Card style={{ flexDirection: 'row' }}>
        {stat('sesiones', String(cur.sessions))}
        {stat('ejercicios', String(cur.exercises))}
        {stat('series de trabajo', String(cur.workSets))}
      </Card>

      <Card style={{ padding: 16, gap: 6 }}>
        <Txt v="small">RESPECTO A LA SEMANA ANTERIOR</Txt>
        {diffs.map((d) => <Txt key={d}>{d}</Txt>)}
      </Card>

      <Txt v="section">Series de trabajo por grupo muscular</Txt>
      <Card style={{ padding: 16, gap: 10 }}>
        {muscles.length === 0 && <Txt v="secondary">Sin series de trabajo registradas esta semana.</Txt>}
        {muscles.map(([m, n]) => (
          <View key={m} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt>{MUSCLES[m]}</Txt>
              <Txt v="secondary">{n}</Txt>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.fill }}>
              <View style={{ width: `${(n / maxSets) * 100}%`, height: 6, borderRadius: 3, backgroundColor: c.accent }} />
            </View>
          </View>
        ))}
        <Txt v="small">Cada serie completada cuenta para cada músculo principal del ejercicio. Los calentamientos no cuentan.</Txt>
      </Card>

      <Card style={{ padding: 16, gap: 4 }}>
        <Txt v="small">VOLUMEN REGISTRADO</Txt>
        <Txt v="large">{cur.volumeKg > 0 ? `${fmtNum(Math.round(cur.volumeKg)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} kg` : '—'}</Txt>
        <Txt v="small">
          Suma de kg × repeticiones de las series de trabajo completadas en ejercicios con carga, contando los dos lados y las dos mancuernas. Excluye calentamientos, peso corporal, asistidos, tiempo y distancia. Es una métrica orientativa, no una medida de progreso.
        </Txt>
      </Card>

      <Txt v="section">Sensaciones y notas de la semana</Txt>
      <Input
        value={demo ? '' : notes[start] ?? ''}
        editable={!demo}
        onChangeText={(t) => set((d) => ({ ...d, weekNotes: { ...d.weekNotes, [start]: t } }))}
        placeholder={demo ? 'No disponible en modo demostración' : '¿Cómo te has sentido? Sueño, energía, molestias…'}
        multiline
        style={{ minHeight: 100, paddingTop: 12, textAlignVertical: 'top' }}
      />

      <Txt v="section">Tus ejercicios</Txt>
      {trained.length === 0 ? (
        <Empty>Cuando completes series, tus ejercicios aparecerán aquí con su historial y gráficas.</Empty>
      ) : (
        <Card>
          {trained.map(([id, last], i) => (
            <Row key={id} title={map[id]?.name ?? 'Ejercicio eliminado'} subtitle={`Último: ${fmtDate(last)}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id } })} last={i === trained.length - 1} />
          ))}
        </Card>
      )}
      <Button title="Explorar catálogo de ejercicios" kind="tinted" onPress={() => router.push('/picker')} />
    </>
  );
}

const VIEWS = ['Semana', 'Hipertrofia', 'Rangos'] as const;

export default function ProgressScreen() {
  const c = useTheme();
  const [view, setView] = useState<(typeof VIEWS)[number]>('Semana');
  return (
    <TabScreen title="Progreso">
      <View style={{ flexDirection: 'row', backgroundColor: c.fill, borderRadius: 14, padding: 4 }} accessibilityRole="tablist">
        {VIEWS.map((v) => (
          <Tap key={v} onPress={() => setView(v)} accessibilityRole="tab" accessibilityState={{ selected: view === v }} style={{ flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: view === v ? c.card : 'transparent' }}>
            <Txt style={{ fontSize: 15, fontWeight: view === v ? '800' : '500', color: view === v ? c.text : c.textSecondary }}>{v}</Txt>
          </Tap>
        ))}
      </View>
      {view === 'Semana' ? <WeekView /> : view === 'Hipertrofia' ? <HypertrophyView /> : <RanksView />}
    </TabScreen>
  );
}
