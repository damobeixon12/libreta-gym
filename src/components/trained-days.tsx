import { useEffect, useMemo, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { Tap } from '@/components/tap';
import { useTheme } from '@/hooks/use-theme';
import { dayShort, daysOf, fmtDate, isoDate, monthName, monthShort, type Span } from '@/lib/dates';
import { trainedDays } from '@/lib/progress';
import { useWorkouts } from '@/lib/store';

const NEXT: Record<Span, Span> = { year: 'month', month: 'week', week: 'year' };
const CELL = 10; // grid step of the year view, in SVG units
const LABELS = 12; // room above it for the months
const monday0 = (ms: number) => (new Date(ms).getDay() + 6) % 7;

interface ViewProps { days: number[]; on: (d: number) => boolean; now: number }

/** One dot per day of the last year, a column per week, in two halves so the dots are big enough to read. */
function Year(p: ViewProps) {
  // The second half starts on a Monday, so no week is split between the two.
  const cut = 27 * 7 - monday0(p.days[0]);
  return (
    <View style={{ gap: 14 }}>
      <Half {...p} days={p.days.slice(0, cut)} />
      <Half {...p} days={p.days.slice(cut)} />
    </View>
  );
}

/** Drawn as two paths, not one view per day. */
function Half({ days, on }: ViewProps) {
  const c = useTheme();
  const lead = monday0(days[0]);
  const cols = 27;
  let rest = '';
  let done = '';
  const months: { x: number; t: string }[] = [];
  days.forEach((d, i) => {
    const col = Math.floor((lead + i) / 7);
    const x = col * CELL + CELL / 2;
    const y = LABELS + ((lead + i) % 7) * CELL + CELL / 2;
    const dot = `M${x - 4} ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`;
    if (on(d)) done += dot;
    else rest += dot;
    // The 1st of each month carries its name, unless it would run off the right edge.
    if (new Date(d).getDate() === 1 && col < cols - 1) months.push({ x: col * CELL, t: monthShort(d) });
  });
  return (
    <Svg width="100%" style={{ aspectRatio: (cols * CELL) / (7 * CELL + LABELS) }} viewBox={`0 0 ${cols * CELL} ${7 * CELL + LABELS}`}>
      {months.map((m) => <SvgText key={m.x} x={m.x} y={8} fontSize={9} fontWeight="600" fill={c.textSecondary}>{m.t}</SvgText>)}
      <Path d={rest} fill={c.fill} />
      <Path d={done} fill={c.accent} />
    </Svg>
  );
}

function Day({ d, on, now, size }: { d: number; on: boolean; now: number; size: number }) {
  const c = useTheme();
  const future = d > now;
  const today = isoDate(d) === isoDate(now);
  return (
    <View accessibilityLabel={`${fmtDate(d)}: ${on ? 'entrenado' : future ? 'por venir' : 'descanso'}`} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : future ? 'transparent' : c.fill, borderWidth: today ? 2 : 0, borderColor: on ? c.text : c.accent }}>
      <Text style={{ color: on ? c.onAccent : c.textSecondary, fontSize: size > 30 ? 14 : 12, fontWeight: on || today ? '800' : '500', opacity: future ? 0.5 : 1 }}>{new Date(d).getDate()}</Text>
    </View>
  );
}

function Month({ days, on, now }: ViewProps) {
  const c = useTheme();
  const cell = { width: `${100 / 7}%` as const, alignItems: 'center' as const, paddingVertical: 4 };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l) => <View key={l} style={cell}><Text style={{ color: c.textSecondary, fontSize: 11, fontWeight: '700' }}>{l}</Text></View>)}
      {Array.from({ length: monday0(days[0]) }, (_, i) => <View key={`v${i}`} style={cell} />)}
      {days.map((d) => <View key={d} style={cell}><Day d={d} on={on(d)} now={now} size={34} /></View>)}
    </View>
  );
}

function Week({ days, on, now }: ViewProps) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {days.map((d) => (
        <View key={d} style={{ alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.textSecondary, fontSize: 12, fontWeight: '700' }}>{dayShort(d)}</Text>
          <Day d={d} on={on(d)} now={now} size={38} />
        </View>
      ))}
    </View>
  );
}

/** Days trained. Each tap changes the span: last year → this month → last week. */
export function TrainedDays() {
  const c = useTheme();
  const workouts = useWorkouts();
  const [span, setSpan] = useState<Span>('year');
  const [now, setNow] = useState(() => Date.now());
  // The app can stay open overnight: read the date again when it comes back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setNow(Date.now()));
    return () => sub.remove();
  }, []);
  const trained = useMemo(() => trainedDays(workouts), [workouts]);
  const days = daysOf(span, now);
  const on = (d: number) => trained.has(isoDate(d));
  const n = days.filter(on).length;
  const title = {
    year: 'Último año',
    month: `${monthName(days[0])[0].toUpperCase()}${monthName(days[0]).slice(1)} ${new Date(days[0]).getFullYear()}`,
    week: `Desde el ${fmtDate(days[0])}`,
  }[span];
  const View_ = { year: Year, month: Month, week: Week }[span];
  return (
    <Tap onPress={() => { setNow(Date.now()); setSpan(NEXT[span]); }}  accessibilityLabel={`${title}: ${n} días entrenados. Toca para cambiar entre año, mes y semana`} style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: c.textSecondary, fontSize: 13, fontWeight: '700' }}>{title}</Text>
          <Text style={{ color: c.text, fontSize: 34, fontWeight: '900', letterSpacing: -1 }}>{n} <Text style={{ fontSize: 16, fontWeight: '700', letterSpacing: 0 }}>{n === 1 ? 'día entrenado' : 'días entrenados'}</Text></Text>
        </View>
      </View>
      <Animated.View key={span} entering={FadeIn.duration(200)} style={{ minHeight: 300, justifyContent: 'center' }}>
        <View_ days={days} on={on} now={now} />
      </Animated.View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {([['Entreno', c.accent], ['Descanso', c.fill]] as const).map(([t, col]) => (
            <View key={t} style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: col }} />
              <Text style={{ color: c.textSecondary, fontSize: 12 }}>{t}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {(['year', 'month', 'week'] as const).map((s) => (
            <Text key={s} style={{ color: s === span ? c.accent : c.textSecondary, fontSize: 12, fontWeight: s === span ? '800' : '500', paddingHorizontal: 4 }}>{{ year: 'Año', month: 'Mes', week: 'Semana' }[s]}</Text>
          ))}
        </View>
      </View>
    </Tap>
  );
}
