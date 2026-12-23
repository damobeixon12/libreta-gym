import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';

import { buzz, Tap } from '@/components/tap';
import { Chip, Input, parseNum } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { askNotifications } from '@/lib/notify';
import { ENTRY_QUOTES, pick } from '@/lib/quotes';
import { addBodyweight, useStore } from '@/lib/store';

const hello = () => {
  const h = new Date().getHours();
  return h < 6 ? 'Entreno nocturno' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
};

/** Splash-after-splash: logo pulse + a gym one-liner, then fades out. First launch shows the sign-up instead. */
export function Intro() {
  const onboarded = useStore((s) => s.settings.onboarded);
  const [show, setShow] = useState(true);
  if (!onboarded) return <Onboarding />;
  return show ? <Splash onDone={() => setShow(false)} /> : null;
}

function Logo({ size = 88 }: { size?: number }) {
  const c = useTheme();
  const s = useSharedValue(0.4);
  const r = useSharedValue(-25);
  useEffect(() => {
    s.value = withSequence(withSpring(1.12, { damping: 7 }), withSpring(1));
    r.value = withSpring(0, { damping: 9 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }, { rotate: `${r.value}deg` }] }));
  return (
    <Animated.View style={[{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }, st]}>
      <Text style={{ fontSize: size * 0.5 }}>🏋️</Text>
    </Animated.View>
  );
}

function Splash({ onDone }: { onDone: () => void }) {
  const c = useTheme();
  const name = useStore((s) => s.settings.name);
  const [quote] = useState(() => pick(ENTRY_QUOTES, Math.random() * 1e6));
  const bar = useSharedValue(0);
  const op = useSharedValue(1);
  // Own fade-out instead of `exiting`: layout exit animations drop the logo transform on web.
  const leave = () => {
    op.value = withTiming(0, { duration: 320 });
    setTimeout(onDone, 340);
  };
  useEffect(() => {
    bar.value = withDelay(300, withTiming(1, { duration: 1600, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(leave, 2000);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const barSt = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const opSt = useAnimatedStyle(() => ({ opacity: op.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 22, zIndex: 10 }, opSt]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={leave} accessibilityLabel="Saltar introducción" />
      <Logo />
      <Animated.Text entering={FadeInDown.delay(250).duration(400)} style={{ color: c.textSecondary, fontSize: 16, fontWeight: '600' }}>
        {hello()}{name ? `, ${name}` : ''}
      </Animated.Text>
      <Animated.Text entering={FadeInDown.delay(500).duration(500)} style={{ color: c.text, fontSize: 30, fontWeight: '900', textAlign: 'center', letterSpacing: -0.5 }}>
        “{quote}”
      </Animated.Text>
      <View style={{ width: 120, height: 4, borderRadius: 2, backgroundColor: c.fill, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 4, backgroundColor: c.accent }, barSt]} />
      </View>
    </Animated.View>
  );
}

function Onboarding() {
  const c = useTheme();
  const set = useStore((s) => s.set);
  const [step, setStep] = useState(0);
  const savedName = useStore((s) => s.settings.name);
  const [name, setName] = useState(savedName ?? '');
  const [sex, setSex] = useState<'hombre' | 'mujer'>();
  const [kg, setKg] = useState('');
  const wobble = useSharedValue(0);
  useEffect(() => {
    wobble.value = withRepeat(withSequence(withTiming(-6, { duration: 700 }), withTiming(6, { duration: 700 })), -1, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const wobbleSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${wobble.value}deg` }] }));

  const finish = () => {
    buzz(true);
    const bw = parseNum(kg);
    set((d) => ({ ...d, settings: { ...d.settings, name: name.trim() || undefined, sex, onboarded: true } }));
    if (bw && bw >= 30 && bw <= 300) addBodyweight(bw); // first point of the weight chart
    askNotifications(); // asked here, not mid-set: rest alarm + post-workout recap
  };
  const canNext = step === 0 ? name.trim().length > 0 : step === 1 ? !!sex : true;
  const next = () => (step < 2 ? (buzz(), setStep(step + 1)) : finish());

  const big = (label: string, emoji: string, on: boolean, onPress: () => void) => (
    <Tap onPress={onPress} scaleTo={0.94} style={{ flex: 1, aspectRatio: 0.9, borderRadius: 22, backgroundColor: on ? c.accent : c.card, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderColor: on ? c.accent : c.separator }}>
      <Text style={{ fontSize: 44 }}>{emoji}</Text>
      <Text style={{ color: on ? c.onAccent : c.text, fontSize: 18, fontWeight: '800' }}>{label}</Text>
    </Tap>
  );

  return (
    <Animated.View entering={FadeIn} exiting={FadeOut.duration(300)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.background, zIndex: 10 }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, padding: 28, paddingTop: 90, gap: 22 }}>
        <Animated.View style={[{ alignSelf: 'flex-start' }, wobbleSt]}>
          <Logo size={64} />
        </Animated.View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.accent : c.fill }} />)}
        </View>
        <Animated.View key={step} entering={FadeInDown.duration(350)} style={{ gap: 16, flex: 1 }}>
          {step === 0 && (
            <>
              <Text style={{ color: c.text, fontSize: 32, fontWeight: '900' }}>¿Cómo quieres que te llame?</Text>
              <Text style={{ color: c.textSecondary, fontSize: 16 }}>Sin email ni cuenta. Todo se queda en tu móvil.</Text>
              <Input autoFocus value={name} onChangeText={setName} placeholder="Tu nombre o mote" maxLength={24} returnKeyType="next" onSubmitEditing={() => canNext && next()} style={{ fontSize: 22, fontWeight: '700' }} />
            </>
          )}
          {step === 1 && (
            <>
              <Text style={{ color: c.text, fontSize: 32, fontWeight: '900' }}>¡Hola, {name.trim()}!</Text>
              <Text style={{ color: c.textSecondary, fontSize: 16 }}>Ajusta los rangos de fuerza y el muñeco de tu perfil.</Text>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {big('Hombre', '🙋‍♂️', sex === 'hombre', () => (buzz(), setSex('hombre')))}
                {big('Mujer', '🙋‍♀️', sex === 'mujer', () => (buzz(), setSex('mujer')))}
              </View>
            </>
          )}
          {step === 2 && (
            <>
              <Text style={{ color: c.text, fontSize: 32, fontWeight: '900' }}>¿Cuánto pesas?</Text>
              <Text style={{ color: c.textSecondary, fontSize: 16 }}>Opcional. Sirve para calcular tus rangos (Hierro → Top 1 %). Lo puedes cambiar en Ajustes.</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Input autoFocus value={kg} onChangeText={setKg} placeholder={sex === 'mujer' ? '60' : '75'} keyboardType="decimal-pad" style={{ fontSize: 28, fontWeight: '800', flex: 1, minWidth: 0 }} />
                <Text style={{ color: c.textSecondary, fontSize: 22, fontWeight: '700' }}>kg</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(sex === 'mujer' ? [50, 55, 60, 65, 70] : [65, 70, 75, 80, 90]).map((v) => <Chip key={v} label={`${v} kg`} on={parseNum(kg) === v} onPress={() => setKg(String(v))} />)}
              </View>
            </>
          )}
        </Animated.View>
        <Animated.View entering={ZoomIn.delay(200)}>
          <Tap onPress={() => canNext && next()} strong={step === 2} style={{ backgroundColor: canNext ? c.accent : c.fill, borderRadius: 18, minHeight: 58, alignItems: 'center', justifyContent: 'center' }} accessibilityState={{ disabled: !canNext }}>
            <Text style={{ color: canNext ? c.onAccent : c.textSecondary, fontSize: 18, fontWeight: '800' }}>
              {step < 2 ? 'Siguiente' : kg ? '¡A entrenar!' : 'Saltar y entrenar'}
            </Text>
          </Tap>
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

// ---- tiny toast ----
let push: ((t: string, undo?: () => void) => void) | undefined;
/** `undo`: shows «Deshacer» and stays longer. */
export const toast = (text: string, undo?: () => void) => push?.(text, undo);

export function ToastHost() {
  const c = useTheme();
  const [msg, setMsg] = useState<{ t: string; k: number; undo?: () => void }>();
  useEffect(() => {
    push = (t, undo) => setMsg({ t, k: Date.now(), undo });
    return () => { push = undefined; };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(undefined), msg.undo ? 6000 : 1400);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <View pointerEvents={msg.undo ? 'box-none' : 'none'} style={{ position: 'absolute', top: 60, left: 16, right: 16, alignItems: 'center', zIndex: 20 }}>
      <Animated.View key={msg.k} entering={ZoomIn.springify().damping(12)} exiting={FadeOut.duration(250)} style={{ backgroundColor: c.success, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, elevation: 6 }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900' }}>✓</Text>
        <Text numberOfLines={1} style={{ color: '#fff', fontSize: 15, fontWeight: '800', flexShrink: 1 }}>{msg.t}</Text>
        {msg.undo && (
          <Pressable onPress={() => { msg.undo?.(); setMsg(undefined); }} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '900', textDecorationLine: 'underline' }}>Deshacer</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
