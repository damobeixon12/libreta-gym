import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, Vibration, View } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { buzz } from '@/components/tap';
import { useTheme } from '@/hooks/use-theme';
import { prepareAlarm, ringIn, stopAlarm } from '@/lib/alarm';
import { hideIsland, showIsland } from '@/lib/island';
import { cancelNotify, NAGS, notifyIn, REST_ID, restOnScreen } from '@/lib/notify';
import { useStore } from '@/lib/store';

/**
 * Rest "contador": counts UP from the last set. At the limit (the exercise's rest, or Ajustes) it rings once
 * and buzzes softly every few seconds until you tap "Voy". Completing a set restarts it, unless you started it by hand.
 * Lives outside the screen so it keeps running while you browse the app.
 */
const useTimer = create<{ start?: number; manual?: boolean; limit?: number }>(() => ({}));
hideIsland(); // the count does not survive a restart, but the island from a killed app does

/** `limit`: seconds for this rest (per exercise); omitted = the last one used, else Ajustes. */
export function startTimer(manual: boolean, limit?: number) {
  const max = limit ?? useTimer.getState().limit ?? useStore.getState().settings.restSeconds;
  const start = Date.now();
  const { restSound: sound, restVolume, restNag } = useStore.getState().settings;
  useTimer.setState({ start, manual, limit: max });
  if (sound) ringIn(max, restVolume);
  else stopAlarm();
  showIsland(start, max);
  // Fixed id: replaces any pending rest alarm, and stopTimer can cancel it even after an app restart.
  notifyIn(REST_ID, max, 'Descanso hecho ⏱', 'A por la siguiente serie. No risk, no win.', { kind: 'rest' }, sound);
  for (const n of NAGS) {
    if (restNag) notifyIn(n.id, max * 2 + n.after, n.title, n.body, undefined, sound);
    else cancelNotify(n.id);
  }
}

/** Plays the chime to hear how loud it is; during a rest it only changes the volume, or that rest would end in silence. */
export function tryVolume(volume: number) {
  if (useTimer.getState().start) prepareAlarm().volume = volume;
  else ringIn(0, volume);
}

export function stopTimer() {
  cancelNotify(REST_ID);
  for (const n of NAGS) cancelNotify(n.id);
  stopAlarm();
  hideIsland();
  useTimer.setState({ start: undefined, manual: false });
}

/** A set was just completed: restart the count unless the user already started it by hand. */
export function autoTimer(limit?: number) {
  const t = useTimer.getState();
  if (t.start && t.manual) return useTimer.setState({ manual: false });
  startTimer(false, limit);
}

/** The set that auto-started the count was un-completed (e.g. reps deleted): undo that start. */
export function undoAutoTimer() {
  const t = useTimer.getState();
  if (t.start && !t.manual && Date.now() - t.start < 15000) stopTimer();
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function SetTimer({ fresh }: { fresh: boolean }) {
  const c = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  const { start, limit } = useTimer();
  const fallback = useStore((s) => s.settings.restSeconds);
  const max = limit ?? fallback;
  const [now, setNow] = useState(() => Date.now());
  const [hideIntro, setHideIntro] = useState(false);
  const secs = start ? Math.floor((now - start) / 1000) : 0;
  const over = !!start && secs >= max;

  useEffect(() => {
    restOnScreen.current = true;
    prepareAlarm();
    return () => { restOnScreen.current = false; };
  }, []);

  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [start]);

  // Soft double-tap buzz every 4 s while overdue; gives up after 5 extra minutes.
  useEffect(() => {
    if (!over) return;
    // Android: two short pulses. iOS ignores durations, so a medium haptic tap instead.
    const ping = () => (Platform.OS === 'ios' ? buzz(true) : Vibration.vibrate([0, 90, 110, 90]));
    ping();
    const t = setInterval(ping, 4000);
    const giveUp = setTimeout(() => clearInterval(t), 5 * 60000);
    return () => { clearInterval(t); clearTimeout(giveUp); Vibration.cancel(); };
  }, [over]);

  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = over ? withRepeat(withSequence(withTiming(1.06, { duration: 450 }), withTiming(1, { duration: 450 })), -1) : withTiming(1);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const pulseSt = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const pos = { position: 'absolute' as const, right: 14, bottom: bottom + 14 };
  const shadow = { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, elevation: 6 };

  if (!start) {
    if (fresh && !hideIntro)
      return (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut} style={[pos, { left: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: c.accent, borderRadius: 20, paddingLeft: 18, ...shadow }]}>
          <Pressable style={{ flex: 1, paddingVertical: 14 }} onPress={() => (buzz(true), startTimer(true))} accessibilityRole="button">
            <Text style={{ color: c.onAccent, fontSize: 17, fontWeight: '900' }}>⏱  Empezar contador</Text>
            <Text style={{ color: c.onAccent, opacity: 0.85, fontSize: 13 }}>Mide tu descanso. Avisa a los {mmss(max)} con sonido y vibración.</Text>
          </Pressable>
          <Pressable onPress={() => setHideIntro(true)} hitSlop={8} style={{ padding: 16 }} accessibilityLabel="Ocultar">
            <Text style={{ color: c.onAccent, fontSize: 18, fontWeight: '700' }}>✕</Text>
          </Pressable>
        </Animated.View>
      );
    return (
      <Animated.View entering={FadeIn.duration(180)} style={[pos, shadow]}>
        <Pressable onPress={() => (buzz(), startTimer(true))} accessibilityLabel="Empezar a contar el descanso" style={{ height: 50, borderRadius: 25, paddingHorizontal: 18, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 18 }}>⏱</Text>
          <Text style={{ color: c.accent, fontSize: 16, fontWeight: '800' }}>Contar</Text>
        </Pressable>
      </Animated.View>
    );
  }

  const p = Math.min(1, secs / max);
  return (
    <Animated.View entering={FadeIn.duration(180)} style={[pos, shadow, pulseSt, { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: over ? c.warm : c.card, borderRadius: 26, padding: 5 }]} accessibilityLiveRegion="polite">
      <Pressable onPress={() => (buzz(true), stopTimer())} accessibilityLabel={over ? 'Voy a por la serie' : 'Parar contador'} style={{ paddingHorizontal: 12, paddingVertical: 4, minWidth: 96 }}>
        <Text style={{ color: over ? '#fff' : c.textSecondary, fontSize: 11, fontWeight: '800' }}>{over ? '¡VOY! · TOCA' : 'DESCANSO'}</Text>
        <Text style={{ color: over ? '#fff' : c.text, fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{mmss(secs)}</Text>
        {!over && (
          <View style={{ height: 3, borderRadius: 2, backgroundColor: c.fill, marginTop: 2 }}>
            <View style={{ height: 3, borderRadius: 2, width: `${p * 100}%`, backgroundColor: c.accent }} />
          </View>
        )}
      </Pressable>
      <Pressable onPress={() => (buzz(), startTimer(true))} accessibilityLabel="Reiniciar contador" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: over ? 'rgba(255,255,255,0.25)' : c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: over ? '#fff' : c.text, fontSize: 20, fontWeight: '800' }}>↺</Text>
      </Pressable>
    </Animated.View>
  );
}
