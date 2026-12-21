import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Empty, Row, TabScreen, Txt } from '@/components/ui';
import { fmtDate, fmtDuration } from '@/lib/dates';
import { weekStart } from '@/lib/progress';
import { exerciseName, useExerciseMap, useWorkouts } from '@/lib/store';
import type { Workout } from '@/lib/types';

export default function HistoryScreen() {
  const workouts = useWorkouts();
  const map = useExerciseMap();

  // Group by week, newest first (the list is already sorted newest first).
  const groups: { start: number; items: Workout[] }[] = [];
  for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt)) {
    const start = weekStart(w.startedAt);
    if (groups[groups.length - 1]?.start !== start) groups.push({ start, items: [] });
    groups[groups.length - 1].items.push(w);
  }

  return (
    <TabScreen title="Historial">
      {groups.length === 0 && <Empty>Aquí aparecerán tus entrenamientos. Empieza uno desde «Entrenar».</Empty>}
      {groups.map((g) => (
        <View key={g.start} style={{ gap: 6 }}>
          <Txt v="section">Semana del {fmtDate(g.start)}</Txt>
          <Card>
            {g.items.map((w, i) => {
              const work = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && !s.warmup).length, 0);
              return (
                <Row
                  key={w.id}
                  title={`${w.name}${w.finishedAt ? '' : ' · en curso'}`}
                  subtitle={`${fmtDate(w.startedAt, true)}${w.finishedAt ? ` · ${fmtDuration(w.finishedAt - w.startedAt)}` : ''} · ${work} series de trabajo\n${w.exercises.map((e) => exerciseName(map, e.exerciseId)).join(', ')}`}
                  onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}
                  last={i === g.items.length - 1}
                />
              );
            })}
          </Card>
        </View>
      ))}
    </TabScreen>
  );
}
