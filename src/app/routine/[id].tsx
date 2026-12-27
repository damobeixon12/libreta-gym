import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { toast } from '@/components/intro';
import { showMenu } from '@/components/menu';
import { GroupPicker } from '@/components/group-picker';
import { Tap } from '@/components/tap';
import { Button, Card, Empty, Input, Screen, Txt } from '@/components/ui';
import { DayBody, dayColor, RoutineVolume, WeekStrip } from '@/components/week-strip';
import { useTheme } from '@/hooks/use-theme';
import { groupLabels } from '@/lib/labels';
import { DAY_NAMES, scheduled, setWeekday, splitOf, SPLITS, suggest } from '@/lib/plan';
import { exerciseName, insertAt, uid, useExerciseMap, useMethod, useStore } from '@/lib/store';
import type { RoutineDay, SplitId } from '@/lib/types';

const swap = <T,>(a: T[], i: number, j: number) => {
  if (j < 0 || j >= a.length) return a;
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};
type Item = RoutineDay['exercises'][number];
/** Copies start without days: a weekday belongs to one session. */
const copyDay = (d: RoutineDay): RoutineDay => ({ ...d, id: uid(), weekdays: undefined, exercises: d.exercises.map((e) => ({ ...e })) });

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const r = useStore((s) => s.routines.find((x) => x.id === id));
  const { updateRoutine, set } = useStore();
  const map = useExerciseMap();
  const method = useMethod();
  const [open, setOpen] = useState<string>();
  if (!r) return <Screen><Empty>Esta rutina ya no existe.</Empty></Screen>;

  const upDay = (did: string, fn: (d: RoutineDay) => RoutineDay) => updateRoutine(r.id, (x) => ({ ...x, days: x.days.map((d) => (d.id === did ? fn(d) : d)) }));
  const upItem = (did: string, i: number, p: Partial<Item>) => upDay(did, (x) => ({ ...x, exercises: x.exercises.map((y, k) => (k === i ? { ...y, ...p } : y)) }));

  const removeDay = (d: RoutineDay, i: number) => {
    updateRoutine(r.id, (x) => ({ ...x, days: x.days.filter((y) => y.id !== d.id) }));
    toast(`${d.name || 'Día'} eliminado`, () => updateRoutine(r.id, (x) => ({ ...x, days: insertAt(x.days, i, d) })));
  };
  const removeExercise = (d: RoutineDay, i: number) => {
    upDay(d.id, (x) => ({ ...x, exercises: x.exercises.filter((_, k) => k !== i) }));
    toast(`${exerciseName(map, d.exercises[i].exerciseId)} quitado`, () => upDay(d.id, (x) => ({ ...x, exercises: insertAt(x.exercises, i, d.exercises[i]) })));
  };
  const addDay = () => {
    const did = uid();
    updateRoutine(r.id, (x) => ({ ...x, days: [...x.days, { id: did, name: `Día ${x.days.length + 1}`, exercises: [] }] }));
    setOpen(did);
  };

  const pickWeekday = (wd: number) =>
    showMenu(`¿Qué haces el ${DAY_NAMES[wd]}?`, [
      ...r.days.map((d, i) => ({ text: `${d.name || `Día ${i + 1}`}${d.weekdays?.includes(wd) ? '  ✓' : ''}`, onPress: () => updateRoutine(r.id, (x) => setWeekday(x, wd, d.id)) })),
      { text: 'Descanso', onPress: () => updateRoutine(r.id, (x) => setWeekday(x, wd)) },
    ]);
  const split = splitOf(r, map);
  const pickSplit = () =>
    showMenu('¿Qué división haces?', (Object.keys(SPLITS) as SplitId[]).map((k) => ({ text: `${SPLITS[k].name}${k === split ? '  ✓' : ''}`, onPress: () => updateRoutine(r.id, (x) => ({ ...x, split: k })) })));

  const step = (label: string, fn: () => void, a11y: string) => (
    <Tap onPress={fn} hitSlop={6} accessibilityRole="button" accessibilityLabel={a11y} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{label}</Text>
    </Tap>
  );

  const duplicate = () => {
    const copy = { ...r, id: uid(), name: `${r.name} (copia)`, free: undefined, days: r.days.map(copyDay) };
    set((d) => ({ ...d, routines: [...d.routines, copy] }));
    router.replace({ pathname: '/routine/[id]', params: { id: copy.id } });
  };

  const remove = () =>
    Alert.alert('¿Eliminar la rutina?', 'Tus entrenamientos registrados no se borran.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { router.back(); set((d) => ({ ...d, routines: d.routines.filter((x) => x.id !== r.id) })); } },
    ]);

  return (
    <Screen>
      <Input value={r.name} onChangeText={(t) => updateRoutine(r.id, (x) => ({ ...x, name: t }))} placeholder="Nombre de la rutina" accessibilityLabel="Nombre de la rutina" style={{ fontSize: 20, fontWeight: '700' }} />

      <Card style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt style={{ fontWeight: '800' }}>Tu semana</Txt>
          <Tap onPress={pickSplit} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cambiar la división">
            <Text style={{ color: c.accent, fontSize: 14, fontWeight: '700' }}>{split ? SPLITS[split].name : 'Elegir división'} ›</Text>
          </Tap>
        </View>
        <WeekStrip days={r.days} onPress={r.days.length ? pickWeekday : undefined} />
        <Txt v="small" style={scheduled(r) ? undefined : { color: c.warm, fontWeight: '600' }}>{scheduled(r) ? 'Toca un día para cambiarlo.' : 'Toca cada día y dime qué sesión haces.'}</Txt>
      </Card>

      {r.days.map((d, di) => {
        const on = open === d.id;
        const sets = d.exercises.reduce((n, e) => n + e.sets, 0);
        const color = dayColor(di);
        return (
          <Card key={d.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 16, borderLeftWidth: 5, borderColor: color }}>
              <Tap onPress={() => setOpen(on ? undefined : d.id)} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={d.name || `Día ${di + 1}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingRight: 0 }}>
                <DayBody day={d} color={color} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{d.name || `Día ${di + 1}`}</Text>
                  <Txt v="small">{d.exercises.length ? `${d.exercises.length} ${d.exercises.length === 1 ? 'ejercicio' : 'ejercicios'} · ${sets} series` : 'Sin ejercicios'}</Txt>
                  <Text style={{ color: d.weekdays?.length ? c.text : c.textSecondary, fontSize: 13, fontWeight: '700' }}>{d.weekdays?.length ? d.weekdays.map((w) => DAY_NAMES[w]).join(' y ') : 'Sin día fijo'}</Text>
                </View>
                <Txt v="secondary">{on ? '⌃' : '⌄'}</Txt>
              </Tap>
              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Opciones de ${d.name}`}
                onPress={() =>
                  showMenu(d.name, [
                    { text: 'Subir', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: swap(x.days, di, di - 1) })) },
                    { text: 'Bajar', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: swap(x.days, di, di + 1) })) },
                    { text: 'Duplicar', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: [...x.days, { ...copyDay(d), name: `${d.name} (copia)` }] })) },
                    { text: 'Eliminar', destructive: true, onPress: () => removeDay(d, di) },
                  ])
                }>
                <Txt style={{ color: c.accent, fontSize: 20 }}>•••</Txt>
              </Pressable>
            </View>

            {on && (
              <View style={{ padding: 14, paddingTop: 4, gap: 14 }}>
                <Input value={d.name} onChangeText={(t) => upDay(d.id, (x) => ({ ...x, name: t }))} placeholder="Nombre (p. ej. Torso A)" accessibilityLabel="Nombre de la sesión" style={{ fontWeight: '600' }} />
                <GroupPicker compact value={d.muscles ?? []} onChange={(m) => upDay(d.id, (x) => ({ ...x, muscles: m }))} />

                {d.exercises.map((e, ei) => (
                  <View key={`${e.exerciseId}-${ei}`} style={{ gap: 8, borderTopWidth: 1, borderColor: c.separator, paddingTop: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Txt style={{ flex: 1, fontWeight: '600' }}>{exerciseName(map, e.exerciseId)}</Txt>
                      <Pressable
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Opciones de ${exerciseName(map, e.exerciseId)}`}
                        onPress={() =>
                          showMenu(exerciseName(map, e.exerciseId), [
                            { text: 'Subir', onPress: () => upDay(d.id, (x) => ({ ...x, exercises: swap(x.exercises, ei, ei - 1) })) },
                            { text: 'Bajar', onPress: () => upDay(d.id, (x) => ({ ...x, exercises: swap(x.exercises, ei, ei + 1) })) },
                            { text: 'Quitar', destructive: true, onPress: () => removeExercise(d, ei) },
                          ])
                        }>
                        <Txt style={{ color: c.accent, fontSize: 18 }}>•••</Txt>
                      </Pressable>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {step('−', () => upItem(d.id, ei, { sets: Math.max(1, e.sets - 1) }), 'Menos series')}
                      <Txt style={{ minWidth: 70, textAlign: 'center' }}>{e.sets} {e.sets === 1 ? 'serie' : 'series'}</Txt>
                      {step('+', () => upItem(d.id, ei, { sets: e.sets + 1 }), 'Más series')}
                      <View style={{ flex: 1 }} />
                      <Input value={e.reps ?? ''} onChangeText={(t) => upItem(d.id, ei, { reps: t || undefined })} placeholder="8-12" style={{ width: 76, textAlign: 'center', minHeight: 36 }} accessibilityLabel="Repeticiones objetivo" />
                      <Txt v="small">reps</Txt>
                    </View>
                  </View>
                ))}

                {d.exercises.length === 0 && !!d.muscles?.length && (
                  <Button title="Ponme ejercicios" style={{ minHeight: 44 }} onPress={() => updateRoutine(r.id, (x) => {
                    const done = suggest(x.days.filter((y) => y.id === d.id || y.exercises.length), useStore.getState().workouts, map, method).find((y) => y.id === d.id)!;
                    return { ...x, days: x.days.map((y) => (y.id === d.id ? done : y)) };
                  })} />
                )}
                <Button
                  title={d.muscles?.length ? `Añadir de ${groupLabels(d.muscles).join(', ') || 'estos grupos'}` : 'Añadir ejercicios'}
                  kind="tinted"
                  style={{ minHeight: 44, paddingVertical: 10 }}
                  onPress={() => router.push({ pathname: '/picker', params: { rid: r.id, did: d.id, muscles: d.muscles?.join(',') ?? '' } })}
                />
              </View>
            )}
          </Card>
        );
      })}
      <Button title="Añadir sesión" kind="tinted" onPress={addDay} />

      {r.days.some((d) => d.exercises.length) && <Card style={{ padding: 16 }}><RoutineVolume days={r.days} /></Card>}

      <Button title="Duplicar rutina" kind="plain" onPress={duplicate} />
      <Button title="Eliminar rutina" kind="danger" onPress={remove} />
    </Screen>
  );
}
