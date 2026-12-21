import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, Tap } from '@/components/tap';
import { useTheme } from '@/hooks/use-theme';
import { useG, useStore } from '@/lib/store';

/** First-run walkthrough (after the sign-up). Replayable from Ajustes. */
export function Tutorial() {
  const c = useTheme();
  const g = useG();
  const insets = useSafeAreaInsets();
  const show = useStore((s) => s.settings.onboarded && !s.settings.tutorialDone);
  const name = useStore((s) => s.settings.name);
  const set = useStore((s) => s.set);
  const [i, setI] = useState(0);
  if (!show) return null;

  const slides = [
    { e: '👋', t: `${g('Bienvenido', 'Bienvenida')}${name ? `, ${name}` : ''}`, d: 'Tu libreta de gym en 30 segundos. Sin cuenta, todo en tu móvil y sin conexión.' },
    { e: '📅', t: 'Crea tu rutina', d: 'En Entrenar → «Crear mi rutina». Elige los grupos de cada día (Torso, Pierna…) y el catálogo se filtra solo. Busca como lo dices en el gym: «peck deck», «contractora», «press militar máquina».' },
    { e: '✍️', t: 'Apunta sin pulsar ✓', d: 'Pon kg y reps y la serie se guarda sola. Para calentar usa «+ Calentamiento» o toca el número de la serie, y usa el botón RIR para decir cuántas te quedaban o «Fallo».' },
    { e: '⏱', t: 'Contador de descanso', d: 'Arranca solo al completar una serie. Cada ejercicio tiene su descanso (toca ⏱ para cambiarlo) y suena cuando toca volver, aunque estés en otra app.' },
    { e: '🔗', t: 'Superseries, por lado y más', d: 'En ••• de cada ejercicio: superserie con el siguiente, apuntar izquierda y derecha, y cómo se apunta el peso: total, por lado o por mano.' },
    { e: '📈', t: 'Progresa con cabeza', d: '«⬆ Sube peso» te avisa cuando llegas al tope de reps. En Progreso: objetivo semanal, tu rango de Hierro a Top 1 % y tu peso corporal.' },
  ];
  const last = i === slides.length - 1;
  const done = () => (buzz(true), set((d) => ({ ...d, settings: { ...d.settings, tutorialDone: true } })));
  const s = slides[i];

  return (
    <Animated.View entering={FadeIn.delay(300)} exiting={FadeOut} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.background, padding: 28, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, zIndex: 9 }]}>
      <Pressable onPress={done} hitSlop={10} style={{ alignSelf: 'flex-end', padding: 6 }} accessibilityLabel="Saltar tutorial">
        <Text style={{ color: c.textSecondary, fontSize: 16, fontWeight: '600' }}>Saltar</Text>
      </Pressable>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <Animated.Text key={`e${i}`} entering={ZoomIn.springify().damping(11)} style={{ fontSize: 84 }}>{s.e}</Animated.Text>
        <Animated.Text key={`t${i}`} entering={FadeInDown.delay(80).duration(350)} style={{ color: c.text, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 }}>{s.t}</Animated.Text>
        <Animated.Text key={`d${i}`} entering={FadeInDown.delay(160).duration(350)} style={{ color: c.textSecondary, fontSize: 18, lineHeight: 26 }}>{s.d}</Animated.Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 18 }}>
        {slides.map((_, k) => <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? c.accent : c.fill }} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {i > 0 && (
          <Tap onPress={() => (buzz(), setI(i - 1))} style={{ flex: 1, minHeight: 56, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Atrás</Text>
          </Tap>
        )}
        <Tap strong={last} onPress={last ? done : () => (buzz(), setI(i + 1))} style={{ flex: 2, minHeight: 56, borderRadius: 18, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.onAccent, fontSize: 18, fontWeight: '900' }}>{last ? '¡A entrenar! 💪' : 'Siguiente'}</Text>
        </Tap>
      </View>
    </Animated.View>
  );
}
