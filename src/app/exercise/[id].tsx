import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { LineChart } from '@/components/line-chart';
import { RankBar, useRanks } from '@/components/progress-views';
import { RankBadge } from '@/components/rank-badge';
import { Button, Card, Chip, Empty, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { EQUIPMENT, MODES, MUSCLES } from '@/lib/labels';
import { chartSeries, compareSessions, exerciseHistory, formatSet, summarizeSets, type ChartPoint } from '@/lib/progress';
import { useExerciseMap, useStore, useWorkouts } from '@/lib/store';
import type { TrackMode } from '@/lib/types';

type Metric = { key: keyof ChartPoint; label: string; unit: string };
const METRICS: Record<TrackMode, Metric[]> = {
  weight_reps: [
    { key: 'topKg', label: 'Peso máximo', unit: 'kg' },
    { key: 'topReps', label: 'Reps con ese peso', unit: 'reps' },
    { key: 'bestReps', label: 'Mejores reps', unit: 'reps' },
    { key: 'volume', label: 'Volumen', unit: 'kg' },
  ],
  bodyweight: [{ key: 'bestReps', label: 'Mejores reps', unit: 'reps' }, { key: 'topKg', label: 'Lastre', unit: 'kg' }],
  assisted: [{ key: 'topKg', label: 'Asistencia mínima', unit: 'kg' }, { key: 'bestReps', label: 'Mejores reps', unit: 'reps' }],
  reps: [{ key: 'bestReps', label: 'Mejores reps', unit: 'reps' }],
  duration: [{ key: 'seconds', label: 'Duración', unit: 's' }],
  distance: [{ key: 'meters', label: 'Distancia', unit: 'm' }],
};

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const map = useExerciseMap();
  const workouts = useWorkouts();
  const fav = useStore((s) => s.favorites.includes(id));
  const set = useStore((s) => s.set);
  const ex = map[id];
  const mode = ex?.mode ?? 'weight_reps';
  const history = exerciseHistory(workouts, id);
  const series = chartSeries(history, mode, ex);
  const metrics = METRICS[mode];
  const [metric, setMetric] = useState(metrics[0]);
  const rank = useRanks().find((r) => r.ex.id === id);
  const [sel, setSel] = useState<string[]>(() => history.slice(0, 2).map((h) => h.workout.id));

  const picked = history.filter((h) => sel.includes(h.workout.id)).sort((a, b) => a.workout.startedAt - b.workout.startedAt);
  const toggle = (wid: string) => setSel((p) => (p.includes(wid) ? p.filter((x) => x !== wid) : [...p.slice(-1), wid]));

  const removeCustom = () =>
    Alert.alert('¿Eliminar ejercicio propio?', 'Se quitará del catálogo. Las series ya registradas se conservan en el historial.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { router.back(); set((d) => ({ ...d, customExercises: d.customExercises.map((e) => (e.id === id ? { ...e, archived: true } : e)) })); } },
    ]);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () =>
            ex ? (
              <Pressable hitSlop={10} accessibilityLabel={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'} onPress={() => set((d) => ({ ...d, favorites: fav ? d.favorites.filter((x) => x !== id) : [...d.favorites, id] }))}>
                <Text style={{ color: c.accent, fontSize: 24 }}>{fav ? '★' : '☆'}</Text>
              </Pressable>
            ) : null,
        }}
      />
      <View style={{ gap: 4 }}>
        <Txt v="large">{ex?.name ?? 'Ejercicio eliminado'}</Txt>
        {ex && (
          <Txt v="secondary">
            {ex.muscles.map((m) => MUSCLES[m]).join(', ')} · {EQUIPMENT[ex.equipment]} · {MODES[ex.mode]}
            {ex.en ? `\n${ex.en}` : ''}
          </Txt>
        )}
        {ex?.aliases?.length ? <Txt v="small">También lo llaman: {ex.aliases.join(' · ')}</Txt> : null}
      </View>

      {rank && (
        <Card style={{ padding: 16, flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <RankBadge tier={rank.info.tier} size={64} label />
          <View style={{ flex: 1, gap: 8 }}>
            <Txt v="small" style={{ fontWeight: '800' }}>{rank.info.standard.toUpperCase()}</Txt>
            <RankBar info={rank.info} />
            <Txt style={{ fontSize: 15 }}>{rank.hint}</Txt>
          </View>
        </Card>
      )}

      {history.length === 0 ? (
        <Empty>Todavía no hay series completadas de este ejercicio.</Empty>
      ) : (
        <>
          <Card style={{ padding: 16, gap: 12 }}>
            {metrics.length > 1 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {metrics.map((m) => <Chip key={m.key} label={m.label} on={metric.key === m.key} onPress={() => setMetric(m)} />)}
              </View>
            )}
            <LineChart unit={metric.unit} points={series.filter((p) => typeof p[metric.key] === 'number').map((p) => ({ x: p.date, y: p[metric.key] as number }))} />
            {metric.key === 'topKg' && mode === 'weight_reps' && <Txt v="small">Un peso mayor con menos repeticiones no implica por sí solo una mejora: mira también las repeticiones.</Txt>}
          </Card>

          <Card style={{ padding: 16, gap: 6 }}>
            <Txt v="small">COMPARAR SESIONES</Txt>
            {picked.length === 2 ? (
              <>
                <Txt v="secondary">{fmtDate(picked[0].workout.startedAt)} → {fmtDate(picked[1].workout.startedAt)}</Txt>
                {compareSessions(picked[0].entry.sets, picked[1].entry.sets, mode).map((t) => <Txt key={t}>{t}</Txt>)}
              </>
            ) : (
              <Txt v="secondary">Marca dos sesiones del historial para compararlas.</Txt>
            )}
          </Card>

          <Txt v="section">Historial ({history.length} sesiones)</Txt>
          {history.map((h) => {
            const on = sel.includes(h.workout.id);
            let n = 0;
            return (
              <Card key={h.workout.id} style={{ padding: 14, gap: 6, borderWidth: 2, borderColor: on ? c.accent : 'transparent' }}>
                <Pressable onPress={() => toggle(h.workout.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Txt style={{ fontWeight: '600' }}>{fmtDate(h.workout.startedAt)} · {h.workout.name}</Txt>
                    <Txt v="small">{summarizeSets(h.entry.sets, mode)}</Txt>
                  </View>
                  <Txt style={{ color: on ? c.accent : c.textSecondary }}>{on ? 'Comparando' : 'Comparar'}</Txt>
                </Pressable>
                {h.entry.sets.filter((s) => s.done).map((s) => (
                  <View key={s.id} style={{ flexDirection: 'row', gap: 12 }}>
                    <Txt v="secondary" style={{ width: 24 }}>{s.warmup ? 'C' : ++n}</Txt>
                    <View style={{ flex: 1 }}>
                      <Txt style={s.warmup ? { color: c.textSecondary } : undefined}>{formatSet(s, mode)}</Txt>
                      {s.note ? <Txt v="small">{s.note}</Txt> : null}
                    </View>
                  </View>
                ))}
                <Pressable onPress={() => router.push({ pathname: '/workout/[id]', params: { id: h.workout.id } })}>
                  <Txt v="small" style={{ color: c.accent }}>Abrir entrenamiento</Txt>
                </Pressable>
              </Card>
            );
          })}
        </>
      )}
      {ex?.custom && !ex.archived && <Button title="Eliminar ejercicio propio" kind="danger" onPress={removeCustom} />}
    </Screen>
  );
}
