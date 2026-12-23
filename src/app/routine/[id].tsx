import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';

import { toast } from '@/components/intro';
import { showMenu } from '@/components/menu';
import { GroupPicker } from '@/components/group-picker';
import { Button, Card, Empty, Input, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { groupLabels } from '@/lib/labels';
import { exerciseName, insertAt, uid, useExerciseMap, useStore } from '@/lib/store';
import type { RoutineDay } from '@/lib/types';

const swap = <T,>(a: T[], i: number, j: number) => {
  if (j < 0 || j >= a.length) return a;
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const r = useStore((s) => s.routines.find((x) => x.id === id));
  const { updateRoutine, set } = useStore();
  const map = useExerciseMap();
  if (!r) return <Screen><Empty>Esta rutina ya no existe.</Empty></Screen>;

  const upDay = (did: string, fn: (d: RoutineDay) => RoutineDay) => updateRoutine(r.id, (x) => ({ ...x, days: x.days.map((d) => (d.id === did ? fn(d) : d)) }));

  const removeDay = (d: RoutineDay, i: number) => {
    updateRoutine(r.id, (x) => ({ ...x, days: x.days.filter((y) => y.id !== d.id) }));
    toast(`${d.name || 'Día'} eliminado`, () => updateRoutine(r.id, (x) => ({ ...x, days: insertAt(x.days, i, d) })));
  };
  const removeExercise = (d: RoutineDay, i: number) => {
    upDay(d.id, (x) => ({ ...x, exercises: x.exercises.filter((_, k) => k !== i) }));
    toast(`${exerciseName(map, d.exercises[i].exerciseId)} quitado`, () => upDay(d.id, (x) => ({ ...x, exercises: insertAt(x.exercises, i, d.exercises[i]) })));
  };

  const small = (label: string, fn: () => void, a11y: string) => (
    <Pressable onPress={fn} hitSlop={6} accessibilityLabel={a11y} style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.text, fontSize: 18 }}>{label}</Text>
    </Pressable>
  );

  const duplicate = () => {
    const copy = { ...r, id: uid(), name: `${r.name} (copia)`, days: r.days.map((d) => ({ ...d, id: uid(), exercises: d.exercises.map((e) => ({ ...e })) })) };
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
      <Input value={r.name} onChangeText={(t) => updateRoutine(r.id, (x) => ({ ...x, name: t }))} placeholder="Nombre de la rutina" style={{ fontSize: 20, fontWeight: '600' }} />

      {r.days.map((d, di) => (
        <Card key={d.id} style={{ padding: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Input value={d.name} onChangeText={(t) => upDay(d.id, (x) => ({ ...x, name: t }))} placeholder="Nombre del día (p. ej. Torso A)" style={{ flex: 1, fontWeight: '600' }} />
            <Pressable
              hitSlop={10}
              accessibilityLabel="Opciones del día"
              onPress={() =>
                showMenu(d.name, [
                  { text: 'Subir día', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: swap(x.days, di, di - 1) })) },
                  { text: 'Bajar día', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: swap(x.days, di, di + 1) })) },
                  { text: 'Duplicar día', onPress: () => updateRoutine(r.id, (x) => ({ ...x, days: [...x.days, { ...d, id: uid(), name: `${d.name} (copia)`, exercises: d.exercises.map((e) => ({ ...e })) }] })) },
                  { text: 'Eliminar día', destructive: true, onPress: () => removeDay(d, di) },
                ])
              }>
              <Txt style={{ color: c.accent, fontSize: 22 }}>•••</Txt>
            </Pressable>
          </View>

          <Txt v="small" style={{ fontWeight: '700' }}>¿QUÉ TOCAS ESTE DÍA?</Txt>
          <GroupPicker compact value={d.muscles ?? []} onChange={(m) => upDay(d.id, (x) => ({ ...x, muscles: m }))} />
          {d.exercises.length > 0 && <Txt v="small" style={{ fontWeight: '700', marginTop: 4 }}>EJERCICIOS</Txt>}
          {d.exercises.map((e, ei) => (
            <View key={`${e.exerciseId}-${ei}`} style={{ gap: 6, paddingVertical: 4 }}>
              <Txt>{exerciseName(map, e.exerciseId)}</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {small('−', () => upDay(d.id, (x) => ({ ...x, exercises: x.exercises.map((y, k) => (k === ei ? { ...y, sets: Math.max(1, y.sets - 1) } : y)) })), 'Menos series')}
                <Txt style={{ minWidth: 64, textAlign: 'center' }}>{e.sets} series</Txt>
                {small('+', () => upDay(d.id, (x) => ({ ...x, exercises: x.exercises.map((y, k) => (k === ei ? { ...y, sets: y.sets + 1 } : y)) })), 'Más series')}
                <Input
                  value={e.reps ?? ''}
                  onChangeText={(t) => upDay(d.id, (x) => ({ ...x, exercises: x.exercises.map((y, k) => (k === ei ? { ...y, reps: t || undefined } : y)) }))}
                  placeholder="reps"
                  style={{ width: 72, textAlign: 'center', minHeight: 36 }}
                  accessibilityLabel="Repeticiones objetivo"
                />
                <View style={{ flex: 1 }} />
                {small('↑', () => upDay(d.id, (x) => ({ ...x, exercises: swap(x.exercises, ei, ei - 1) })), 'Subir')}
                {small('↓', () => upDay(d.id, (x) => ({ ...x, exercises: swap(x.exercises, ei, ei + 1) })), 'Bajar')}
                {small('✕', () => removeExercise(d, ei), 'Quitar')}
              </View>
            </View>
          ))}
          <Button
            title={d.muscles?.length ? `Añadir ejercicios de ${groupLabels(d.muscles).join(', ') || 'estos grupos'}` : 'Añadir ejercicios'}
            kind="tinted"
            style={{ minHeight: 44 }}
            onPress={() => router.push({ pathname: '/picker', params: { rid: r.id, did: d.id, muscles: d.muscles?.join(',') ?? '' } })}
          />
        </Card>
      ))}

      <Button title="Añadir día" kind="tinted" onPress={() => updateRoutine(r.id, (x) => ({ ...x, days: [...x.days, { id: uid(), name: `Día ${x.days.length + 1}`, exercises: [] }] }))} />
      <Button title="Duplicar rutina" kind="plain" onPress={duplicate} />
      <Button title="Eliminar rutina" kind="danger" onPress={remove} />
    </Screen>
  );
}
