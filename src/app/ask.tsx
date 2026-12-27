import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, type ScrollViewInstance, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from '@/components/tap';
import { Chip, Icon, Input } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { ideas, reply } from '@/lib/ask';
import { splitOf, SPLITS } from '@/lib/plan';
import { useExerciseMap, useMethod, useStore, useWorkouts } from '@/lib/store';
import type { SplitId } from '@/lib/types';

interface Message { me?: boolean; lines: string[] }
const LOST = 'Eso no lo sé contestar. Pregúntame cómo se hace algo en la app, o por un músculo, un ejercicio, tu rutina o qué toca hoy.';

/** Questions about the training, answered on the phone from the user's own data (see lib/ask.ts). */
export default function AskScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const list = useRef<ScrollViewInstance>(null);
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const method = useMethod();
  const routines = useStore((s) => s.routines);
  const weekGoals = useStore((s) => s.weekGoals);
  const bodyweights = useStore((s) => s.bodyweights);
  const name = useStore((s) => s.settings.name);
  const updateRoutine = useStore((s) => s.updateRoutine);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');

  const data = useMemo(() => ({ workouts, routines, weekGoals, bodyweights }), [workouts, routines, weekGoals, bodyweights]);
  const chips = useMemo(() => ideas(data, map, method), [data, map, method]);
  const asked = messages.filter((m) => m.me).map((m) => m.lines[0]);
  const [routine] = routines;
  const askSplit = routine && routine.days.length > 0 && !splitOf(routine, map);

  const say = (question: string) => {
    const q = question.trim();
    if (!q) return;
    const lines = reply(q, asked.at(-1), data, map, method);
    setMessages((m) => [...m, { me: true, lines: [q] }, { lines: lines.length ? lines : [LOST] }]);
    setText('');
  };

  const bubble = (m: Message, key: string | number) => (
    <Animated.View key={key} entering={FadeInDown.duration(220)} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: m.me ? c.accent : c.card, borderRadius: 18, borderBottomRightRadius: m.me ? 4 : 18, borderBottomLeftRadius: m.me ? 18 : 4, paddingHorizontal: 14, paddingVertical: 11, gap: 8 }}>
      {m.lines.map((l, i) => <Text key={i} selectable style={{ color: m.me ? c.onAccent : c.text, fontSize: 16, lineHeight: 22 }}>{l}</Text>)}
    </Animated.View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 44} style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView ref={list} onContentSizeChange={() => messages.length > 0 && list.current?.scrollToEnd({ animated: true })} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }}>
        {bubble({ lines: [`${name ? `Hola, ${name}. ` : ''}Pregúntame por tus entrenos o por cómo funciona la app. Miro tus series, tu rutina y tu progreso cada vez que me escribes.`] }, 'hola')}
        {askSplit && (
          <View style={{ gap: 10 }}>
            {bubble({ lines: [`Antes de nada: no reconozco cómo repartes «${routine.name}». ¿Qué división haces?`] }, 'division')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(SPLITS) as SplitId[]).map((k) => <Chip key={k} label={SPLITS[k].name} onPress={() => updateRoutine(routine.id, (r) => ({ ...r, split: k }))} />)}
            </View>
          </View>
        )}
        {!routine && (
          <View style={{ gap: 10 }}>
            {bubble({ lines: ['Todavía no tienes rutina. ¿Qué días entrenas y cómo te repartes?'] }, 'rutina')}
            <View style={{ flexDirection: 'row' }}><Chip label="Crear mi rutina" on onPress={() => router.push('/new-routine')} /></View>
          </View>
        )}
        {messages.map(bubble)}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {chips.filter((q) => !asked.includes(q)).slice(0, messages.length ? 3 : 9).map((q) => (
            <Tap key={q} onPress={() => say(q)} accessibilityRole="button" style={{ borderWidth: 1, borderColor: c.accent, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>{q}</Text>
            </Tap>
          ))}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, paddingBottom: Math.max(12, insets.bottom), borderTopWidth: 1, borderColor: c.separator }}>
        <Input value={text} onChangeText={setText} onSubmitEditing={() => say(text)} submitBehavior="submit" returnKeyType="send" placeholder="Pregunta a tu entrenador" accessibilityLabel="Tu pregunta" maxLength={200} style={{ flex: 1, borderRadius: 22, paddingHorizontal: 16 }} />
        <Tap onPress={() => say(text)} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Enviar" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accent, opacity: text.trim() ? 1 : 0.4, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="arrow.up" md="arrow_upward" size={22} color={c.onAccent} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}
