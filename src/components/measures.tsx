import { useState } from 'react';
import { Text, View } from 'react-native';

import { toast } from '@/components/intro';
import { LineChart } from '@/components/line-chart';
import { buzz, Tap } from '@/components/tap';
import { Button, Card, Input, numText, parseNum, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { addMeasures, dropLast, MEASURE_IDS, MEASURES, seriesOf, validCm } from '@/lib/body';
import { fmtDate } from '@/lib/dates';
import { fmtNum } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { MeasureId } from '@/lib/types';

const round = (n: number) => Math.round(n * 10) / 10;

/** Body measures: the latest of each and how much it has changed; tapping one opens its chart. */
export function MeasuresCard() {
  const c = useTheme();
  const log = useStore((s) => s.measures);
  const set = useStore((s) => s.set);
  const [open, setOpen] = useState<MeasureId>();
  const [draft, setDraft] = useState<Partial<Record<MeasureId, string>>>();

  const typed = Object.entries(draft ?? {}).filter(([, t]) => t?.trim()).map(([id, t]) => [id, parseNum(t!)] as const);
  const ok = typed.length > 0 && typed.every(([, n]) => validCm(n));
  const save = () => {
    if (!ok) return;
    buzz(true);
    set((d) => ({ ...d, measures: addMeasures(d.measures, Object.fromEntries(typed), Date.now()) }));
    setDraft(undefined);
    toast(typed.length === 1 ? 'Medida guardada' : `${typed.length} medidas guardadas`);
  };
  const undoLast = (id: MeasureId) => {
    const before = log;
    set((d) => ({ ...d, measures: dropLast(d.measures, id) }));
    toast('Medida borrada', () => set((d) => ({ ...d, measures: before })));
  };

  if (draft)
    return (
      <Card style={{ padding: 16, gap: 14 }}>
        <Txt style={{ fontSize: 18, fontWeight: '900' }}>Medidas de hoy</Txt>
        <Txt v="small">Solo las que quieras. Antes de entrenar, con la cinta ajustada sin apretar y siempre el mismo brazo y la misma pierna.</Txt>
        {MEASURE_IDS.map((id) => {
          const text = draft[id] ?? '';
          const bad = !!text.trim() && !validCm(parseNum(text));
          return (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontWeight: '700' }}>{MEASURES[id].name}</Txt>
                <Txt v="small" style={bad ? { color: c.danger } : undefined}>{bad ? 'Tiene que estar entre 10 y 250 cm.' : MEASURES[id].how}</Txt>
              </View>
              <Input value={text} onChangeText={(t) => setDraft({ ...draft, [id]: t })} placeholder={numText(seriesOf(log, id).at(-1)?.y) || 'cm'} keyboardType="decimal-pad" maxLength={5} accessibilityLabel={`${MEASURES[id].name} en centímetros`} style={{ width: 88, textAlign: 'center' }} />
            </View>
          );
        })}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Cancelar" kind="tinted" style={{ flex: 1 }} onPress={() => setDraft(undefined)} />
          <Button title="Guardar" disabled={!ok} style={{ flex: 1, opacity: ok ? 1 : 0.4 }} onPress={save} />
        </View>
      </Card>
    );

  const shown = MEASURE_IDS.map((id) => ({ id, points: seriesOf(log, id) })).filter((m) => m.points.length);
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <Txt style={{ fontSize: 18, fontWeight: '900' }}>Medidas</Txt>
      {shown.length === 0 && <Txt v="secondary">Cintura, brazo, muslo… Si el peso no se mueve, la cinta te dice si estás cambiando. Con una vez al mes basta.</Txt>}
      {shown.map(({ id, points }) => {
        const last = points.at(-1)!;
        const diff = round(last.y - points[0].y);
        const on = open === id;
        return (
          <View key={id} style={{ gap: 8 }}>
            <Tap onPress={() => setOpen(on ? undefined : id)} accessibilityRole="button" accessibilityState={{ expanded: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}>
              <Txt style={{ flex: 1 }}>{MEASURES[id].name}</Txt>
              {points.length > 1 && <Txt v="small" style={{ fontWeight: '700' }}>{diff === 0 ? 'igual' : `${diff > 0 ? '+' : ''}${fmtNum(diff)}`}</Txt>}
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{fmtNum(last.y)} cm</Text>
              <Txt v="secondary">{on ? '⌃' : '⌄'}</Txt>
            </Tap>
            {on && (
              <>
                {points.length > 1 ? <LineChart points={points} unit="cm" /> : <Txt v="small">Con dos medidas verás la gráfica.</Txt>}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Txt v="small">Última: {fmtDate(last.x)}</Txt>
                  <Tap onPress={() => undoLast(id)} hitSlop={10} accessibilityRole="button"><Txt v="small" style={{ color: c.danger, fontWeight: '700' }}>Borrar la última</Txt></Tap>
                </View>
              </>
            )}
          </View>
        );
      })}
      <Button title={shown.length ? 'Medirme otra vez' : 'Apuntar medidas'} kind="tinted" onPress={() => setDraft({})} />
    </Card>
  );
}
