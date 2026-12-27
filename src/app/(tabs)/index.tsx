import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AskButton } from '@/components/ask-button';
import { BodyMap } from '@/components/body-map';
import { DayBody, dayColor, WeekStrip } from '@/components/week-strip';
import { WeekGoalCard } from '@/components/week-coach';
import { RankBadge } from '@/components/rank-badge';
import { Tap } from '@/components/tap';
import { TrainedDays } from '@/components/trained-days';
import { Button, Card, Icon, TabScreen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { MUSCLES } from '@/lib/labels';
import { isSoft, lighter } from '@/lib/apply';
import { agenda, DAY_NAMES, dayGroups, scheduled, splitOf, SPLITS } from '@/lib/plan';
import { newEntry, startWorkout, uid, useExerciseMap, useG, useProfile, useStore, useWorkouts } from '@/lib/store';
import { muscleRanks, TIERS } from '@/lib/strength';
import type { Muscle, Routine, SetEntry, Workout } from '@/lib/types';

const blankSets = (n: number): SetEntry[] => Array.from({ length: n }, () => ({ id: uid() }));

function go(id: string) {
  router.push({ pathname: '/workout/[id]', params: { id } });
}

export default function TrainScreen() {
  const c = useTheme();
  const workouts = useStore((s) => s.workouts);
  const routines = useStore((s) => s.routines);
  const demo = useStore((s) => s.settings.demo);
  const name = useStore((s) => s.settings.name);
  const g = useG();
  const set = useStore((s) => s.set);
  const updateRoutine = useStore((s) => s.updateRoutine);
  const map = useExerciseMap();
  const plan = useAgenda();
  // Demo mode hides personal sessions here too, so nothing links to a workout the other screens can't see.
  const open = demo ? undefined : workouts.find((w) => !w.finishedAt);
  const endDemo = () => set((d) => ({ ...d, settings: { ...d.settings, demo: false } }));
  const recent = demo ? [] : workouts.filter((w) => w.finishedAt).slice(0, 5);

  const begin = (fn: () => string) => {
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
      const planned = r.days.find((x) => x.id === dayId)!;
      const d = isSoft(useStore.getState().settings.softUntil, Date.now()) ? lighter(planned) : planned;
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

  return (
    <TabScreen
      title="Entrenar"
      right={
        <Tap onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Ajustes y perfil" style={{ height: 40, borderRadius: 20, backgroundColor: c.accentSoft, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 }}>
          <Icon ios="gearshape.fill" md="settings" size={20} color={c.accent} />
          <Text style={{ fontSize: 15, fontWeight: '700', color: c.accent }}>Ajustes</Text>
        </Tap>
      }>
      {name ? <Text style={{ color: c.textSecondary, fontSize: 16, fontWeight: '600', marginTop: -8, marginHorizontal: 4 }}>Hola, {name}. ¿{g('Listo', 'Lista')} para darle?</Text> : null}
      {demo && (
        <View style={{ backgroundColor: c.warmSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ flex: 1, color: c.warm, fontSize: 14, fontWeight: '600' }}>Estás viendo datos de ejemplo. Se quitan solos al empezar tu primer entreno.</Text>
          <Tap onPress={endDemo} hitSlop={10}><Text style={{ color: c.warm, fontSize: 14, fontWeight: '900' }}>Quitar</Text></Tap>
        </View>
      )}
      {!demo && <SoftWeek />}
      {!open && !demo && <Today onStart={startDay} />}
      <Showcase />
      <AskButton />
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
        <Button title={plan.today.some((p) => !p.done) ? 'Entrenar otra cosa' : '＋  Empezar entrenamiento'} kind={plan.today.some((p) => !p.done) ? 'tinted' : 'filled'} onPress={() => router.push('/start')} style={{ minHeight: 54 }} />
      )}

      {routines.map((r) => {
        const split = splitOf(r, map);
        const edit = () => router.push({ pathname: '/routine/[id]', params: { id: r.id } });
        return (
          <View key={r.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
              <View style={{ flex: 1 }}>
                <Txt v="title">{r.name}</Txt>
                {split && SPLITS[split].name !== r.name && <Txt v="small">{SPLITS[split].name}</Txt>}
              </View>
              <Tap hitSlop={10} onPress={edit}><Txt style={{ color: c.accent, fontWeight: '600' }}>Editar</Txt></Tap>
            </View>
            {scheduled(r) ? (
              <Card style={{ padding: 12 }}><WeekStrip days={r.days} /></Card>
            ) : !r.free && r.days.length > 0 && (
              <Card style={{ padding: 16, gap: 12, backgroundColor: c.warmSoft }}>
                <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>¿Qué días haces cada sesión?</Text>
                <Txt v="small">Así te digo qué toca hoy nada más abrir la app.</Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button title="Poner días" style={{ flex: 1, minHeight: 44 }} onPress={edit} />
                  <Button title="No son fijos" kind="tinted" style={{ flex: 1, minHeight: 44 }} onPress={() => updateRoutine(r.id, (x) => ({ ...x, free: true }))} />
                </View>
              </Card>
            )}
            <Card>
              {r.days.map((d, i) => (
                <Tap key={d.id} onPress={() => startDay(r, d.id)} strong accessibilityLabel={`Empezar ${d.name}`} style={{ paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.separator }}>
                  <DayBody day={d} color={dayColor(i)} height={56} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{d.name}</Text>
                    <Txt v="small">{dayGroups(d, map)}</Txt>
                  </View>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: dayColor(i), alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#fff', fontSize: 14, marginLeft: 2 }}>▶</Text>
                  </View>
                </Tap>
              ))}
            </Card>
          </View>
        );
      })}
      <Button title={routines.length ? 'Nueva rutina' : 'Crear mi rutina'} kind="tinted" onPress={() => router.push('/new-routine')} />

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

/** Reminder of the easy week that was applied in Progreso, with the way out of it. */
function SoftWeek() {
  const c = useTheme();
  const until = useStore((s) => s.settings.softUntil);
  const set = useStore((s) => s.set);
  const [now] = useState(() => Date.now());
  if (!isSoft(until, now)) return null;
  return (
    <View style={{ backgroundColor: c.warmSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={{ flex: 1, color: c.warm, fontSize: 14, fontWeight: '600' }}>Semana suave hasta el {fmtDate(until!)}: la mitad de series y 3 en recámara.</Text>
      <Tap onPress={() => set((d) => ({ ...d, settings: { ...d.settings, softUntil: undefined } }))} hitSlop={10} accessibilityRole="button"><Text style={{ color: c.warm, fontSize: 14, fontWeight: '900' }}>Quitar</Text></Tap>
    </View>
  );
}

/** What the routine says for today: the session, a rest day (and what was left behind) or already done. */
function Today({ onStart }: { onStart: (r: Routine, dayId: string) => void }) {
  const c = useTheme();
  const map = useExerciseMap();
  const plan = useAgenda();
  const softUntil = useStore((s) => s.settings.softUntil);
  const [now] = useState(() => Date.now());
  if (!plan.fixed) return null;
  const after = plan.next && `${plan.next.inDays === 1 ? 'Mañana' : `El ${DAY_NAMES[(new Date().getDay() + plan.next.inDays) % 7]}`}: ${plan.next.day.name}`;
  const todo = plan.today.filter((p) => !p.done);
  if (!todo.length)
    return (
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '900' }}>{plan.today.length ? '✓ Lo de hoy ya está' : 'Hoy descansas'}</Text>
        {after && <Txt v="secondary">{after}</Txt>}
        {plan.pending && (
          <Button title={`Recuperar ${plan.pending.day.name} (${DAY_NAMES[plan.pending.weekday]})`} kind="tinted" style={{ minHeight: 44, paddingVertical: 10 }} onPress={() => onStart(plan.pending!.routine, plan.pending!.day.id)} />
        )}
      </Card>
    );
  return todo.map(({ routine, day: planned }) => {
    const day = isSoft(softUntil, now) ? lighter(planned) : planned;
    const color = dayColor(routine.days.findIndex((d) => d.id === day.id));
    const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
    return (
      <Card key={day.id} style={{ padding: 16, gap: 14, borderWidth: 2, borderColor: color }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <DayBody day={day} color={color} height={96} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: c.textSecondary, fontSize: 13, fontWeight: '800' }}>HOY TOCA</Text>
            <Text style={{ color: c.text, fontSize: 24, fontWeight: '900' }}>{day.name}</Text>
            <Txt v="small">{dayGroups(day, map)}</Txt>
            <Txt v="small">{day.exercises.length} {day.exercises.length === 1 ? 'ejercicio' : 'ejercicios'} · {sets} series</Txt>
          </View>
        </View>
        <Tap onPress={() => onStart(routine, day.id)} strong accessibilityRole="button" style={{ backgroundColor: color, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '900' }}>Empezar</Text>
        </Tap>
      </Card>
    );
  });
}

function useAgenda() {
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  // The app can stay open overnight: look at the date again when it comes back.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(Date.now()));
    return () => sub.remove();
  }, []);
  return useMemo(() => agenda(routines, workouts, Math.max(now, ...workouts.slice(0, 1).map((w) => w.startedAt))), [routines, workouts, now]);
}

/** Home showcase: the body coloured by rank and the days trained. They take turns until you touch them. */
function Showcase() {
  const c = useTheme();
  const reduced = useReducedMotion();
  const ref = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched || reduced || !width) return;
    const t = setTimeout(() => ref.current?.scrollTo({ x: page ? 0 : width, animated: true }), 7000);
    return () => clearTimeout(t);
  }, [page, touched, reduced, width]);

  return (
    <Card style={{ paddingVertical: 16, gap: 12 }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onTouchStart={() => setTouched(true)}>
        <ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => width > 0 && setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
          <View style={{ width, paddingHorizontal: 16 }}><Physique /></View>
          <View style={{ width, paddingHorizontal: 16 }}><TrainedDays /></View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {['Físico', 'Días entrenados'].map((t, i) => (
          <Pressable key={t} hitSlop={10} accessibilityRole="tab" accessibilityLabel={t} accessibilityState={{ selected: page === i }} onPress={() => { setTouched(true); ref.current?.scrollTo({ x: i * width, animated: !reduced }); }} style={{ width: page === i ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: page === i ? c.accent : c.separator }} />
        ))}
      </View>
    </Card>
  );
}

/** Body map coloured by the strength rank of each muscle, plus the tier ladder. */
function Physique() {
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
    <View style={{ gap: 12, alignItems: 'center' }}>
      <BodyMap fill={fill} height={250} sex={profile?.sex ?? sex} selected={sel} onPress={setSel} />
      <Text style={{ color: selTier !== undefined ? TIERS[selTier].color : c.textSecondary, fontSize: 15, fontWeight: '800', minHeight: 20, textAlign: 'center' }}>
        {!profile
          ? 'Añade tu peso en Ajustes para ver tus rangos'
          : sel
            ? `${MUSCLES[sel]} · ${selTier !== undefined ? TIERS[selTier].name : 'sin datos'}`
            : Object.keys(ranks).length
              ? 'Toca un músculo para ver su rango'
              : 'Registra series con peso para desbloquear rangos'}
      </Text>
      {/* All nine at a glance, no scrolling. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 10 }}>
        {TIERS.map((t, i) => <View key={t.name} style={{ width: '20%' }}><RankBadge tier={i} size={38} label /></View>)}
      </View>
    </View>
  );
}
