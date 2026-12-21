import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { buzz, Tap } from '@/components/tap';
import { Empty } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { sessionResult } from '@/lib/coach';
import { fmtDate } from '@/lib/dates';
import { notifyIn, recapId } from '@/lib/notify';
import { fmtNum } from '@/lib/progress';
import { FINISH_QUOTES, pick } from '@/lib/quotes';
import { useExerciseMap, useG, useProfile, useStore, useWorkouts } from '@/lib/store';

const LEVEL_COLOR: Record<string, string> = { Suave: '#4FD1C5', Moderada: '#5B9BFF', Exigente: '#F2C14E', 'Muy exigente': '#FF7A1A', Brutal: '#E5484D' };

/** "Toma, estos son tus resultados": shown right after finishing, and from the recap notification. */
export default function Results() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const c = useTheme();
  const g = useG();
  const bottom = useSafeAreaInsets().bottom;
  const all = useWorkouts();
  const map = useExerciseMap();
  const profile = useProfile();
  const name = useStore((s) => s.settings.name);
  const w = all.find((x) => x.id === id);
  const r = useMemo(() => (w ? sessionResult(w, all, map, profile) : undefined), [w, all, map, profile]);
  const quote = useMemo(() => pick(FINISH_QUOTES, (w?.startedAt ?? 0) / 1000), [w?.startedAt]);
  const [shown, setShown] = useState(0);

  // Count-up for the score ring.
  useEffect(() => {
    if (!r) return;
    const t0 = Date.now();
    const t = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 1100);
      setShown(Math.round(r.intensity * (1 - (1 - k) ** 3)));
      if (k === 1) {
        clearInterval(t);
        buzz(true);
      }
    }, 30);
    return () => clearInterval(t);
  }, [r?.intensity]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recap notification 10–20 min later; the per-workout id makes a second schedule replace the first.
  const [recapOn, setRecapOn] = useState(false);
  useEffect(() => {
    if (!fresh || !r || !w) return;
    const recs = r.records.length ? ` · ${r.records.length} ${r.records.length === 1 ? 'récord' : 'récords'} 🏆` : '';
    notifyIn(
      recapId(w.id),
      (10 + Math.random() * 10) * 60,
      `Recap de hoy${name ? `, ${name}` : ''} 💪`,
      `${w.name}: ${r.intensityLabel.toLowerCase()} (${r.intensity}/100) · ${r.effectiveSets} series efectivas${recs}. ${pick(FINISH_QUOTES, Date.now() / 1000)}`,
      { wid: w.id },
    ).then(setRecapOn);
  }, [fresh, w?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!w || !r) return <View style={{ flex: 1, backgroundColor: c.background, padding: 24 }}><Empty>Este entrenamiento ya no existe.</Empty></View>;

  const col = LEVEL_COLOR[r.intensityLabel] ?? c.accent;
  const R = 70;
  const L = 2 * Math.PI * R;
  const tiles = [
    { e: '⏱', v: `${r.durationMin}′`, l: 'duración' },
    { e: '🔥', v: String(r.effectiveSets), l: 'series efectivas' },
    { e: '💀', v: String(r.failureSets), l: 'al fallo' },
    { e: '🏋️', v: `${fmtNum(Math.round(r.volumeKg))}`, l: r.volumeChangePct !== undefined ? `kg · ${r.volumeChangePct >= 0 ? '+' : ''}${fmtNum(Math.round(r.volumeChangePct))} %` : 'kg de volumen' },
  ];
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ padding: 22, paddingTop: 70, paddingBottom: bottom + 110, gap: 18 }}>
        <Animated.View entering={FadeInDown.duration(400)} style={{ gap: 4 }}>
          <Text style={{ color: c.textSecondary, fontSize: 14, fontWeight: '700' }}>{fmtDate(w.startedAt).toUpperCase()} · {w.name.toUpperCase()}</Text>
          <Text style={{ color: c.text, fontSize: 30, fontWeight: '900' }}>{fresh ? `Toma${name ? `, ${name}` : ''}: estos son tus resultados` : 'Resultados de la sesión'}</Text>
        </Animated.View>

        <Animated.View entering={ZoomIn.delay(150).springify().damping(12)} style={{ alignItems: 'center', gap: 6 }}>
          <View style={{ width: 170, height: 170, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={170} height={170} style={{ position: 'absolute' }}>
              <Circle cx={85} cy={85} r={R} stroke={c.fill} strokeWidth={14} fill="none" />
              <Circle cx={85} cy={85} r={R} stroke={col} strokeWidth={14} fill="none" strokeLinecap="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - shown / 100)} transform="rotate(-90 85 85)" />
            </Svg>
            <Text style={{ color: c.text, fontSize: 52, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{shown}</Text>
            <Text style={{ color: c.textSecondary, fontSize: 12, fontWeight: '800', marginTop: -6 }}>EXIGENCIA</Text>
          </View>
          <Text style={{ color: col, fontSize: 24, fontWeight: '900' }}>{r.intensityLabel}</Text>
        </Animated.View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {tiles.map((t, i) => (
            <Animated.View key={t.l} entering={FadeInDown.delay(350 + i * 80)} style={{ width: '48%', flexGrow: 1, backgroundColor: c.card, borderRadius: 18, padding: 14, gap: 2 }}>
              <Text style={{ fontSize: 20 }}>{t.e}</Text>
              <Text style={{ color: c.text, fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{t.v}</Text>
              <Text style={{ color: c.textSecondary, fontSize: 13 }}>{t.l}</Text>
            </Animated.View>
          ))}
        </View>

        {r.records.length > 0 && (
          <Animated.View entering={FadeInDown.delay(700)} style={{ backgroundColor: c.warmSoft, borderRadius: 18, padding: 16, gap: 8 }}>
            <Text style={{ color: c.warm, fontSize: 13, fontWeight: '900' }}>🏆 {r.records.length === 1 ? 'NUEVO RÉCORD' : `${r.records.length} RÉCORDS`}</Text>
            {r.records.map((x) => (
              <Text key={x.exerciseId} style={{ color: c.text, fontSize: 15 }}>
                <Text style={{ fontWeight: '800' }}>{x.name}</Text> · 1RM est. {fmtNum(Math.round(x.e1rm * 10) / 10)} kg (antes {fmtNum(Math.round(x.prev * 10) / 10)})
              </Text>
            ))}
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(800)} style={{ backgroundColor: c.card, borderRadius: 18, padding: 16, gap: 6 }}>
          <Text style={{ color: c.textSecondary, fontSize: 12, fontWeight: '900' }}>POR QUÉ ESTA NOTA</Text>
          {r.intensityWhy.map((t) => <Text key={t} style={{ color: c.text, fontSize: 15 }}>• {t}</Text>)}
          {r.orderNotes.map((t) => <Text key={t} style={{ color: c.text, fontSize: 15 }}>🔀 {t}</Text>)}
          {r.moodNote && <Text style={{ color: c.accent, fontSize: 15, fontWeight: '700', marginTop: 4 }}>{r.moodNote}</Text>}
        </Animated.View>

        <Animated.Text entering={FadeInDown.delay(950)} style={{ color: c.text, fontSize: 24, fontWeight: '900', textAlign: 'center', marginTop: 8 }}>
          “{quote}”
        </Animated.Text>
        {fresh && <Text style={{ color: c.textSecondary, fontSize: 13, textAlign: 'center' }}>{recapOn ? 'Te mando el recap en un rato. ' : ''}Ahora a comer, {g('campeón', 'campeona')}.</Text>}
      </ScrollView>

      <View style={{ position: 'absolute', left: 22, right: 22, bottom: bottom + 18, flexDirection: 'row', gap: 10 }}>
        <Tap onPress={() => router.replace({ pathname: '/workout/[id]', params: { id: w.id } })} style={{ flex: 1, minHeight: 54, borderRadius: 16, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Ver sesión</Text>
        </Tap>
        <Tap strong onPress={close} style={{ flex: 2, minHeight: 54, borderRadius: 16, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.onAccent, fontSize: 17, fontWeight: '900' }}>Hecho 💪</Text>
        </Tap>
      </View>
    </View>
  );
}
