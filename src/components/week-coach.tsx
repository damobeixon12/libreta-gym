import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { buzz, Tap } from '@/components/tap';
import { Card } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { weekCoach } from '@/lib/coach';
import { weekStart } from '@/lib/progress';
import { useExerciseMap, useStore, useWorkouts } from '@/lib/store';
import type { WeekGoal } from '@/lib/types';

const FOCUS: { k: WeekGoal['focus']; e: string; t: string }[] = [
  { k: 'musculo', e: '💪', t: 'Ganar músculo' },
  { k: 'fuerza', e: '🏋️', t: 'Fuerza' },
  { k: 'mantener', e: '🧘', t: 'Mantener' },
];
const scoreColor = (n: number) => (n >= 80 ? '#30A46C' : n >= 60 ? '#5B9BFF' : n >= 40 ? '#F2A33A' : '#8A8F98');

function useGoal(start: number) {
  const goal = useStore((s) => s.weekGoals[start]);
  const set = useStore((s) => s.set);
  const save = (g: WeekGoal) => (buzz(), set((d) => ({ ...d, weekGoals: { ...d.weekGoals, [start]: g } })));
  return [goal, save] as const;
}

function GoalPicker({ goal, onChange }: { goal?: WeekGoal; onChange: (g: WeekGoal) => void }) {
  const c = useTheme();
  const days = goal?.days ?? 4;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {FOCUS.map((f) => {
          const on = goal?.focus === f.k;
          return (
            <Tap key={f.k} onPress={() => onChange({ focus: f.k, days })} scaleTo={0.93} style={{ flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center', gap: 2, backgroundColor: on ? c.accent : c.fill }}>
              <Text style={{ fontSize: 24 }}>{f.e}</Text>
              <Text style={{ color: on ? c.onAccent : c.text, fontSize: 13, fontWeight: '800' }}>{f.t}</Text>
            </Tap>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ color: c.textSecondary, fontSize: 13, fontWeight: '700', marginRight: 4 }}>DÍAS</Text>
        {[2, 3, 4, 5, 6].map((n) => (
          <Tap key={n} onPress={() => onChange({ focus: goal?.focus ?? 'musculo', days: n })} style={{ width: 40, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: days === n && goal ? c.accent : c.fill }}>
            <Text style={{ color: days === n && goal ? c.onAccent : c.text, fontSize: 15, fontWeight: '800' }}>{n}</Text>
          </Tap>
        ))}
      </View>
    </View>
  );
}

/** Home: ask for this week's goal once; afterwards a one-line status that opens Progreso. */
export function WeekGoalCard() {
  const c = useTheme();
  const demo = useStore((s) => s.settings.demo);
  const [start] = useState(() => weekStart(Date.now()));
  const [goal, save] = useGoal(start);
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const coach = useMemo(() => weekCoach(workouts, map, start, goal), [workouts, map, start, goal]);
  if (demo) return null;
  if (!goal)
    return (
      <Card style={{ padding: 16, gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '900' }}>🎯 ¿Cuál es tu objetivo esta semana?</Text>
        <GoalPicker onChange={save} />
      </Card>
    );
  const f = FOCUS.find((x) => x.k === goal.focus)!;
  return (
    <Tap onPress={() => router.push('/progress')} scaleTo={0.97} style={{ backgroundColor: c.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ fontSize: 26 }}>{f.e}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '800' }}>{f.t} · {coach.sessions}/{goal.days} días</Text>
        <Text style={{ color: c.textSecondary, fontSize: 13 }} numberOfLines={1}>{coach.improve[0] ?? coach.highlights[0] ?? 'Cada sesión suma. Vamos.'}</Text>
      </View>
      <View style={{ minWidth: 48, height: 48, borderRadius: 24, borderWidth: 4, borderColor: scoreColor(coach.score), alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '900' }}>{coach.score}</Text>
      </View>
    </Tap>
  );
}

/** Progreso › Semana: goal, score for that week only, what went well and "aquí tendrías que mejorar". */
export function WeekCoachView({ start }: { start: number }) {
  const c = useTheme();
  const [goal, save] = useGoal(start);
  const demo = useStore((s) => s.settings.demo);
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const r = useMemo(() => weekCoach(workouts, map, start, goal), [workouts, map, start, goal]);
  const col = scoreColor(r.score);
  return (
    <Card style={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 6, borderColor: col, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '900' }}>{r.score}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.textSecondary, fontSize: 12, fontWeight: '900' }}>NOTA DE LA SEMANA</Text>
          <Text style={{ color: col, fontSize: 22, fontWeight: '900' }}>{r.scoreLabel}</Text>
          <Text style={{ color: c.textSecondary, fontSize: 13 }}>Solo cuenta lo que haces esta semana: saltarte un día no te hunde la nota.</Text>
        </View>
      </View>
      {!demo && <GoalPicker goal={goal} onChange={save} />}
      {r.missedNote && <Text style={{ color: c.accent, fontSize: 15, fontWeight: '700' }}>{r.missedNote}</Text>}
      {r.highlights.length > 0 && (
        <View style={{ gap: 4 }}>
          {r.highlights.map((t, i) => (
            <Animated.Text key={t} entering={FadeInDown.delay(i * 60)} style={{ color: c.text, fontSize: 15 }}>✅ {t}</Animated.Text>
          ))}
        </View>
      )}
      {r.improve.length > 0 && (
        <View style={{ backgroundColor: c.warmSoft, borderRadius: 14, padding: 12, gap: 6 }}>
          <Text style={{ color: c.warm, fontSize: 12, fontWeight: '900' }}>👉 AQUÍ TENDRÍAS QUE MEJORAR</Text>
          {r.improve.map((t, i) => (
            <Animated.Text key={t} entering={FadeInDown.delay(150 + i * 60)} style={{ color: c.text, fontSize: 15 }}>• {t}</Animated.Text>
          ))}
        </View>
      )}
    </Card>
  );
}
