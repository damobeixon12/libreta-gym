import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, Tap } from '@/components/tap';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import type { Mood } from '@/lib/types';

const OPTIONS: { mood: Mood; emoji: string; title: string; sub: string; line: string; color: string }[] = [
  { mood: 'mal', emoji: '😮‍💨', title: 'Mal', sub: 'Hoy cuesta', line: 'Venir ya es ganar. Técnica y a casa.', color: '#8A8F98' },
  { mood: 'chill', emoji: '😎', title: 'Chill', sub: 'Sin más', line: 'Modo crucero activado.', color: '#4FD1C5' },
  { mood: 'prime', emoji: '🔥', title: 'Full prime', sub: 'A darlo todo', line: 'Bestia mode: ON. No risk, no win.', color: '#FF7A1A' },
];

/** Pre-workout check-in; the answer tunes the results screen ("venías tocado y aun así…"). */
export function MoodCheck({ onPick }: { onPick: (m: Mood, line: string) => void }) {
  const c = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  const name = useStore((s) => s.settings.name);
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }]}>
      <Animated.View entering={SlideInDown.springify().damping(16)} style={{ backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: bottom + 18, gap: 16 }}>
        <Text style={{ color: c.text, fontSize: 26, fontWeight: '900' }}>¿Cómo estás para el entreno de hoy{name ? `, ${name}` : ''}?</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {OPTIONS.map((o, i) => (
            <Animated.View key={o.mood} entering={ZoomIn.delay(120 + i * 70).springify()} style={{ flex: 1 }}>
              <Tap
                strong={o.mood === 'prime'}
                scaleTo={0.92}
                onPress={() => onPick(o.mood, o.line)}
                accessibilityLabel={`${o.title}: ${o.sub}`}
                style={{ backgroundColor: c.card, borderRadius: 20, paddingVertical: 18, alignItems: 'center', gap: 4, borderBottomWidth: 4, borderColor: o.color }}>
                <Text style={{ fontSize: 40 }}>{o.emoji}</Text>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '900' }}>{o.title}</Text>
                <Text style={{ color: c.textSecondary, fontSize: 12 }}>{o.sub}</Text>
              </Tap>
            </Animated.View>
          ))}
        </View>
        <Pressable onPress={() => (buzz(), onPick('chill', 'Vamos allá.'))} hitSlop={8} style={{ alignSelf: 'center', padding: 6 }}>
          <Text style={{ color: c.textSecondary, fontSize: 14 }}>Saltar</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
