import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { BodyMap } from '@/components/body-map';
import { MuscleBar } from '@/components/progress-views';
import { Tap } from '@/components/tap';
import { Details, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { DAY_COLORS, DAY_NAMES, LETTERS, musclesOf, WEEKDAYS, weeklySets } from '@/lib/plan';
import { useExerciseMap, useMethod, useStore } from '@/lib/store';
import type { Muscle, RoutineDay } from '@/lib/types';

export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length];

/** A word per line, cut before the tile would break it: «Espalda y bíceps» → «Espal.» «bíceps». */
const tile = (name: string) => name.split(/\s+/).filter((w) => !w.startsWith('(') && (w.length > 1 || w === w.toUpperCase())).slice(0, 3).map((w) => (w.length > 6 ? `${w.slice(0, 5)}.` : w)).join('\n');

/** The week of a routine, Monday to Sunday, each session in its colour. */
export function WeekStrip({ days, onPress }: { days: RoutineDay[]; onPress?: (weekday: number) => void }) {
  const c = useTheme();
  const [today] = useState(() => new Date().getDay());
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {WEEKDAYS.map((wd) => {
        const i = days.findIndex((d) => d.weekdays?.includes(wd));
        const name = days[i]?.name;
        return (
          <Tap key={wd} disabled={!onPress} onPress={() => onPress?.(wd)} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${DAY_NAMES[wd]}: ${name ?? 'descanso'}`} style={{ flex: 1, gap: 5, alignItems: 'center' }}>
            <Text style={{ color: wd === today ? c.accent : c.textSecondary, fontSize: 13, fontWeight: wd === today ? '900' : '600' }}>{LETTERS[wd]}</Text>
            <View style={{ alignSelf: 'stretch', height: 52, borderRadius: 12, padding: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: name === undefined ? c.fill : dayColor(i) }}>
              {name === undefined
                ? <Text style={{ color: c.textSecondary, fontSize: 18 }}>{onPress ? '+' : '·'}</Text>
                : <Text numberOfLines={3} allowFontScaling={false} style={{ color: '#fff', fontSize: 9.5, lineHeight: 12, fontWeight: '800', textAlign: 'center' }}>{tile(name) || 'Día'}</Text>}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Small body with the muscles of a session lit up in its colour. */
export function DayBody({ day, color, height = 64 }: { day: RoutineDay; color: string; height?: number }) {
  const map = useExerciseMap();
  const sex = useStore((s) => s.settings.sex);
  return <BodyMap plain height={height} sex={sex} fill={Object.fromEntries(musclesOf(day, map).map((m) => [m, color]))} />;
}

/** What the whole routine gives each muscle in a week, against the target of the method. */
export function RoutineVolume({ days }: { days: RoutineDay[] }) {
  const map = useExerciseMap();
  const { landmarks } = useMethod();
  const rows = useMemo(() => (Object.entries(weeklySets(days, map)) as [Muscle, number][]).filter(([m]) => m !== 'cardio').sort((a, b) => b[1] - a[1]), [days, map]);
  if (!rows.length) return null;
  const short = rows.filter(([m, n]) => m !== 'cardio' && n < landmarks[m].mavLow).length;
  return (
    <View style={{ gap: 10 }}>
      <Txt style={{ fontWeight: '700' }}>{short ? `${rows.length - short} de ${rows.length} músculos llegan a su objetivo` : 'Todos los músculos llegan a su objetivo'}</Txt>
      <Details title="Ver series por semana">
        <View style={{ gap: 14, paddingTop: 6 }}>{rows.map(([m, n]) => <MuscleBar key={m} muscle={m} sets={n} />)}</View>
      </Details>
    </View>
  );
}
