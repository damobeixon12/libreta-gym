import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Input, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate, moveSession } from '@/lib/dates';
import { useStore } from '@/lib/store';
import type { Workout } from '@/lib/types';

/** Corrects when a finished session happened and how long it took (e.g. «Terminar» was pressed hours late). */
export function WhenEditor({ w }: { w: Workout }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const update = useStore((s) => s.set);
  const start = new Date(w.startedAt);
  const minutes = Math.round(((w.finishedAt ?? w.startedAt) - w.startedAt) / 60000);
  if (!open) return <Button title="Corregir fecha y duración" kind="plain" style={{ alignSelf: 'flex-start', minHeight: 36, paddingHorizontal: 0 }} onPress={() => setOpen(true)} />;

  const change = (p: Parameters<typeof moveSession>[1]) =>
    update((d) => ({
      ...d,
      workouts: d.workouts.map((x) => (x.id === w.id ? { ...x, ...moveSession(x, p) } : x)).sort((a, b) => b.startedAt - a.startedAt),
    }));
  const field = (label: string, value: number, max: number, fn: (n: number) => void) => (
    <Input
      key={label}
      defaultValue={String(value)}
      onChangeText={(t) => { const n = parseInt(t, 10); if (n >= 0 && n <= max) fn(n); }}
      keyboardType="number-pad"
      selectTextOnFocus
      maxLength={3}
      accessibilityLabel={label}
      style={{ width: 64, textAlign: 'center' }}
    />
  );
  const step = (label: string, days: number) => (
    <Pressable onPress={() => change({ days })} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Txt style={{ color: c.accent, fontSize: 22 }}>{days < 0 ? '‹' : '›'}</Txt>
    </Pressable>
  );
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 };
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <View style={row}>
        <Txt style={{ flex: 1 }}>Día</Txt>
        {step('Un día antes', -1)}
        <Txt style={{ minWidth: 96, textAlign: 'center' }}>{fmtDate(w.startedAt)}</Txt>
        {step('Un día después', 1)}
      </View>
      <View style={row}>
        <Txt style={{ flex: 1 }}>Empezó a las</Txt>
        {field('Hora de inicio', start.getHours(), 23, (hour) => change({ hour }))}
        <Txt>:</Txt>
        {field('Minuto de inicio', start.getMinutes(), 59, (minute) => change({ minute }))}
      </View>
      <View style={row}>
        <Txt style={{ flex: 1 }}>Duración en minutos</Txt>
        {field('Duración en minutos', minutes, 999, (n) => change({ minutes: n }))}
      </View>
      <Button title="Listo" kind="tinted" style={{ minHeight: 44 }} onPress={() => setOpen(false)} />
    </Card>
  );
}
