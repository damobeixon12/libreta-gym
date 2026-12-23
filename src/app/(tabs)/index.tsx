import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { BodyMap } from '@/components/body-map';
import { WeekGoalCard } from '@/components/week-coach';
import { RankBadge } from '@/components/rank-badge';
import { Tap } from '@/components/tap';
import { Button, Card, TabScreen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { groupLabels, MUSCLES } from '@/lib/labels';
import { newEntry, startWorkout, uid, useExerciseMap, useG, useProfile, useStore, useWorkouts } from '@/lib/store';
import { muscleRanks, TIERS } from '@/lib/strength';
import type { Muscle, Routine, SetEntry, Workout } from '@/lib/types';

const blankSets = (n: number): SetEntry[] => Array.from({ length: n }, () => ({ id: uid() }));

function go(id: string) {
  router.push({ pathname: '/workout/[id]', params: { id } });
}

function guardDemo(): boolean {
  if (!useStore.getState().settings.demo) return true;
  Alert.alert('Modo demostración', 'Desactiva los datos de demostración en Ajustes para registrar tus entrenamientos.');
  return false;
}

export default function TrainScreen() {
  const c = useTheme();
  const workouts = useStore((s) => s.workouts);
  const routines = useStore((s) => s.routines);
  const demo = useStore((s) => s.settings.demo);
  const name = useStore((s) => s.settings.name);
  const g = useG();
  const set = useStore((s) => s.set);
  // Demo mode hides personal sessions here too, so nothing links to a workout the other screens can't see.
  const open = demo ? undefined : workouts.find((w) => !w.finishedAt);
  const recent = demo ? [] : workouts.filter((w) => w.finishedAt).slice(0, 5);

  const begin = (fn: () => string) => {
    if (!guardDemo()) return;
    if (open) {
      Alert.alert('Ya hay una sesión en curso', `Termina o descarta «${open.name}» antes de empezar otra.`, [
        { text: 'Ir a la sesión', onPress: () => go(open.id) },
        { text: 'Cancelar', style: 'cancel' },
      ]);
      return;
    }
    go(fn());
  };

  const startDay = (r: Routine, dayId: string) =>
    begin(() => {
      const d = r.days.find((x) => x.id === dayId)!;
      return startWorkout(
        d.name,
        d.exercises.map((e) => ({ ...newEntry(e.exerciseId, { sets: e.sets, reps: e.reps }), sets: blankSets(e.sets) })),
        { routineId: r.id, dayId },
        d.muscles,
      );
    });

  const repeat = (w: Workout) =>
    begin(() =>
      startWorkout(
        w.name,
        w.exercises.map((e) => {
          const n = e.sets.filter((s) => s.done && !s.warmup).length || e.sets.length || 1;
          return { ...newEntry(e.exerciseId, e.planned ?? { sets: n }), sets: blankSets(n), superset: e.superset };
        }),
        w.routineId && w.dayId ? { routineId: w.routineId, dayId: w.dayId } : undefined,
        w.muscles,
      ),
    );

  const newRoutine = () => {
    const r: Routine = { id: uid(), name: 'Nueva rutina', days: [{ id: uid(), name: 'Día 1', exercises: [] }] };
    set((d) => ({ ...d, routines: [...d.routines, r] }));
    router.push({ pathname: '/routine/[id]', params: { id: r.id } });
  };

  return (
    <TabScreen
      title="Entrenar"
      right={
        <Tap onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Ajustes y perfil" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20, color: c.text }}>⚙︎</Text>
        </Tap>
      }>
      {name ? <Text style={{ color: c.textSecondary, fontSize: 16, fontWeight: '600', marginTop: -8, marginHorizontal: 4 }}>Hola, {name}. ¿{g('Listo', 'Lista')} para darle?</Text> : null}
      <Showcase />
      <WeekGoalCard />

      {open ? (
        <Card style={{ padding: 16, gap: 12, backgroundColor: c.accent }}>
          <Text style={{ color: c.onAccent, opacity: 0.8, fontSize: 12, fontWeight: '800' }}>EN CURSO · {fmtDate(open.startedAt, true).toUpperCase()}</Text>
          <Text style={{ color: c.onAccent, fontSize: 24, fontWeight: '800' }}>{open.name}</Text>
          <Tap onPress={() => go(open.id)} strong style={{ backgroundColor: c.onAccent, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: c.accent, fontSize: 17, fontWeight: '800' }}>Continuar  ›</Text>
          </Tap>
        </Card>
      ) : (
        <Button title="＋  Empezar entrenamiento" onPress={() => guardDemo() && router.push('/start')} style={{ minHeight: 58 }} />
      )}

      {routines.map((r, ri) => (
        <View key={r.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
            <Txt v="title">{r.name}</Txt>
            <Tap hitSlop={10} onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })}>
              <Txt style={{ color: c.accent, fontWeight: '600' }}>Editar</Txt>
            </Tap>
          </View>
          {r.days.map((d, i) => {
            const groups = groupLabels(d.muscles);
            return (
              <Card key={d.id} delay={(ri * 3 + i) * 40}>
                <Tap onPress={() => startDay(r, d.id)} scaleTo={0.97} strong accessibilityLabel={`Empezar ${d.name}`} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1, gap: 8 }}>
                    <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{d.name}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {(groups.length ? groups : [`${d.exercises.length} ejercicios`]).map((g) => (
                        <View key={g} style={{ backgroundColor: c.accentSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
                          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '700' }}>{g}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: c.onAccent, fontSize: 18, marginLeft: 3 }}>▶</Text>
                  </View>
                </Tap>
              </Card>
            );
          })}
        </View>
      ))}
      <Button title={routines.length ? 'Nueva rutina' : 'Crear mi rutina (Torso, Pierna…)'} kind="tinted" onPress={newRoutine} />

      {recent.length > 0 && (
        <>
          <Txt v="section">Repetir</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {recent.map((w) => (
              <Tap key={w.id} onPress={() => repeat(w)} style={{ width: 150, padding: 14, borderRadius: 18, backgroundColor: c.card, gap: 6 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '800' }} numberOfLines={1}>{w.name}</Text>
                <Text style={{ color: c.textSecondary, fontSize: 13 }}>{fmtDate(w.startedAt)}</Text>
                <Text style={{ color: c.accent, fontSize: 13, fontWeight: '700' }}>{w.exercises.length} ejercicios ↺</Text>
              </Tap>
            ))}
          </ScrollView>
        </>
      )}
    </TabScreen>
  );
}

/** Body map coloured by the strength rank of each muscle, plus the tier ladder. */
function Showcase() {
  const c = useTheme();
  const profile = useProfile();
  const sex = useStore((s) => s.settings.sex);
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const [sel, setSel] = useState<Muscle>();
  const ranks = useMemo(() => (profile ? muscleRanks(workouts, map, profile) : {}), [workouts, map, profile]);
  const fill = Object.fromEntries(Object.entries(ranks).map(([m, t]) => [m, TIERS[t as number].color]));
  const selTier = sel !== undefined ? ranks[sel] : undefined;

  return (
    <Card style={{ padding: 16, gap: 12, alignItems: 'center' }}>
      <BodyMap fill={fill} base={c.fill} skin={c.separator} height={230} sex={profile?.sex ?? sex} onPress={(m) => setSel(m)} />
      <Text style={{ color: selTier !== undefined ? TIERS[selTier].color : c.textSecondary, fontSize: 15, fontWeight: '800', minHeight: 20 }}>
        {!profile
          ? 'Añade tu peso en Ajustes para ver tus rangos'
          : sel
            ? `${MUSCLES[sel]} · ${selTier !== undefined ? TIERS[selTier].name : 'sin datos'}`
            : Object.keys(ranks).length
              ? 'Toca un músculo para ver su rango'
              : 'Registra series con peso para desbloquear rangos'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 4 }}>
        {TIERS.map((_, i) => <RankBadge key={i} tier={i} size={34} label />)}
      </ScrollView>
    </Card>
  );
}
