import { useEffect, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { toast } from '@/components/intro';
import { buzz } from '@/components/tap';
import { Button, Icon, Input, numText, parseNum, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { cancelNotify, notifyIn } from '@/lib/notify';
import { addBodyweight, useStore, type Settings } from '@/lib/store';
import { askWeight, putOff, weighDue, WEIGH_HOW } from '@/lib/weigh';

const ids = Array.from({ length: 8 }, (_, i) => `weigh-${i}`);
const patch = (p: Partial<Settings>) => useStore.getState().set((d) => ({ ...d, settings: { ...d.settings, ...p } }));

/** Once a month, on opening the app: weigh yourself, put it off or skip it. */
export function WeighIn() {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [never, setNever] = useState(false);
  const last = useStore((s) => s.settings.bodyweight);
  const due = useStore((s) => weighDue(s, Date.now()));

  // Only on opening: it must not jump out while you are using the app.
  useEffect(() => {
    const check = () => askWeight(useStore.getState(), Date.now()) && setOpen(true);
    check();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    return () => sub.remove();
  }, []);
  // Weighed (here or in Progreso), skipped or switched off: no more reminders.
  useEffect(() => { if (!due) ids.forEach(cancelNotify); }, [due]);

  if (!open || !due) return null;
  const kg = parseNum(text);
  const ok = !!kg && kg >= 30 && kg <= 300;
  const late = new Date().getHours() >= 12;
  const close = () => { setOpen(false); setText(''); setNever(false); };

  const save = () => {
    if (!ok) return;
    buzz(true);
    addBodyweight(kg);
    toast(`${numText(kg)} kg guardado`);
    close();
  };
  const later = () => {
    const now = Date.now();
    const { until, reminders } = putOff(now, useStore.getState().settings.weighEvery);
    patch({ weighSnooze: until });
    reminders.forEach((t, i) => notifyIn(ids[i], (t - now) / 1000, 'Toca pesarse ⚖️', WEIGH_HOW));
    close();
  };
  const skip = () => {
    patch(never ? { weighIn: false } : { weighFrom: Date.now(), weighSnooze: undefined });
    close();
  };

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 5 }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: c.card, borderRadius: 24, padding: 22, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon ios="scalemass.fill" md="monitor_weight" size={30} color={c.accent} />
            <Txt v="large" accessibilityRole="header" style={{ fontSize: 24, fontWeight: '900' }}>Toca pesarse</Txt>
          </View>
          <Txt v="secondary">Ha pasado un mes. Con tu peso al día, los rangos y tu progreso salen bien.</Txt>
          <View style={{ backgroundColor: c.accentSoft, borderRadius: 14, padding: 12, gap: 2 }}>
            <Text style={{ color: c.accent, fontSize: 14, fontWeight: '800' }}>Siempre igual</Text>
            <Text style={{ color: c.text, fontSize: 15 }}>{WEIGH_HOW}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Input value={text} onChangeText={setText} onSubmitEditing={save} placeholder={last ? numText(last) : 'Tu peso'} keyboardType="decimal-pad" accessibilityLabel="Peso de hoy en kg" style={{ flex: 1, minWidth: 0, fontSize: 24, fontWeight: '800', textAlign: 'center', minHeight: 54 }} />
            <Txt v="secondary">kg</Txt>
          </View>
          {/* After midday a weight can't be compared, so putting it off is the suggested way out. */}
          <View style={{ gap: 8 }}>
            <Button title="Guardar peso" kind={ok || !late ? 'filled' : 'tinted'} disabled={!ok} style={{ opacity: ok ? 1 : 0.45 }} onPress={save} />
            <Button title={late ? 'Posponer a otra mañana' : 'Posponer'} kind={late && !ok ? 'filled' : 'tinted'} onPress={later} />
            <Button title={never ? 'No preguntar más' : 'Cancelar por este mes'} kind="plain" onPress={skip} />
          </View>
          <Pressable onPress={() => { buzz(); setNever(!never); }} accessibilityRole="checkbox" accessibilityState={{ checked: never }} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon ios={never ? 'checkmark.square.fill' : 'square'} md={never ? 'check_box' : 'check_box_outline_blank'} size={24} color={never ? c.accent : c.textSecondary} />
            <Txt v="secondary">No volver a preguntar</Txt>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
