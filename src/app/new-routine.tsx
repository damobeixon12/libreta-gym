import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { Tap } from '@/components/tap';
import { Button, Card, Row, Screen, Txt } from '@/components/ui';
import { WeekStrip } from '@/components/week-strip';
import { useTheme } from '@/hooks/use-theme';
import { buildDays, DAY_NAMES, LETTERS, recommend, SPLITS, suggest, WEEKDAYS } from '@/lib/plan';
import { getExerciseMap, uid, useMethod, useStore } from '@/lib/store';
import type { Routine, SplitId } from '@/lib/types';

/** New routine: the days come first, and the split that suits them is offered. */
export default function NewRoutine() {
  const c = useTheme();
  const method = useMethod();
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [picked, setPicked] = useState<SplitId | 'own'>();
  const [fill, setFill] = useState(true);
  const best = weekdays.length ? recommend(weekdays.length) : undefined;
  const split = picked ?? best;
  const preview = useMemo(() => (split && split !== 'own' ? buildDays(split, weekdays, uid) : []), [split, weekdays]);
  const loose = preview.filter((d) => !d.weekdays).map((d) => d.name);

  const create = () => {
    const { workouts, set } = useStore.getState();
    const own = split === 'own';
    // «A mi manera»: one empty session per chosen day.
    const days = own
      ? (weekdays.length ? WEEKDAYS.filter((w) => weekdays.includes(w)) : [undefined]).map((w, i) => ({ id: uid(), name: `Día ${i + 1}`, exercises: [], ...(w !== undefined && { weekdays: [w] }) }))
      : fill ? suggest(preview, workouts, getExerciseMap(), method) : preview;
    const r: Routine = { id: uid(), name: own ? 'Mi rutina' : SPLITS[split!].name, days, ...(!own && { split }), ...(!weekdays.length && { free: true }) };
    set((d) => ({ ...d, routines: [...d.routines, r] }));
    router.replace({ pathname: '/routine/[id]', params: { id: r.id } });
  };

  const option = (id: SplitId | 'own', name: string, about: string) => {
    const on = split === id;
    return (
      <Tap key={id} onPress={() => setPicked(id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ backgroundColor: on ? c.accentSoft : c.card, borderWidth: 2, borderColor: on ? c.accent : 'transparent', borderRadius: 16, padding: 14, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, color: c.text, fontSize: 17, fontWeight: '800' }}>{name}</Text>
          {id === best && <View style={{ backgroundColor: c.success, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>Te encaja</Text></View>}
        </View>
        <Txt v="small">{about}</Txt>
      </Tap>
    );
  };

  return (
    <Screen>
      <Txt v="title" style={{ fontWeight: '800' }}>¿Qué días entrenas?</Txt>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {WEEKDAYS.map((w) => {
          const on = weekdays.includes(w);
          return (
            <Tap key={w} onPress={() => setWeekdays(on ? weekdays.filter((x) => x !== w) : [...weekdays, w])} accessibilityRole="checkbox" accessibilityLabel={DAY_NAMES[w]} accessibilityState={{ checked: on }} style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.fill }}>
              <Text style={{ color: on ? c.onAccent : c.text, fontSize: 18, fontWeight: '800' }}>{LETTERS[w]}</Text>
            </Tap>
          );
        })}
      </View>
      <Txt v="small">{weekdays.length ? `${weekdays.length} ${weekdays.length === 1 ? 'día' : 'días'} por semana` : 'Si cambian cada semana, no marques ninguno.'}</Txt>

      <Txt v="title" style={{ fontWeight: '800', marginTop: 8 }}>¿Cómo te repartes?</Txt>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {(Object.keys(SPLITS) as SplitId[]).sort((a, b) => Number(b === best) - Number(a === best)).map((id) => option(id, SPLITS[id].name, SPLITS[id].about))}
        {option('own', 'A mi manera', 'Días vacíos para montarlos tú.')}
      </View>

      {preview.length > 0 && weekdays.length > 0 && (
        <Card style={{ padding: 14, gap: 12 }}>
          <Txt style={{ fontWeight: '700' }}>Así queda tu semana</Txt>
          <WeekStrip days={preview} />
          {loose.length > 0 && <Txt v="small" style={{ color: c.warm }}>Sin día: {loose.join(', ')}. Marca más días o elige otra división.</Txt>}
        </Card>
      )}
      {split && split !== 'own' && (
        <Card>
          <Row title="Ponme ejercicios" subtitle="Primero los que más haces. Luego cambias lo que quieras." last right={<Switch accessibilityLabel="Ponme ejercicios" value={fill} onValueChange={setFill} trackColor={{ true: c.accent }} />} />
        </Card>
      )}
      <Button title="Crear rutina" disabled={!split} style={{ opacity: split ? 1 : 0.4 }} onPress={create} />
    </Screen>
  );
}
