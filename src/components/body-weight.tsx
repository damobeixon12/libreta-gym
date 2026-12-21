import { useState } from 'react';
import { Text, View } from 'react-native';

import { LineChart } from '@/components/line-chart';
import { buzz, Tap } from '@/components/tap';
import { toast } from '@/components/intro';
import { Card, Input, numText, parseNum } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtNum } from '@/lib/progress';
import { addBodyweight, useStore } from '@/lib/store';

/** Body-weight log + chart. The latest entry feeds the strength ranks. */
export function BodyWeightCard() {
  const c = useTheme();
  const log = useStore((s) => s.bodyweights);
  const demo = useStore((s) => s.settings.demo);
  const current = useStore((s) => s.settings.bodyweight);
  const [text, setText] = useState('');
  if (demo) return null;
  const n = parseNum(text);
  const ok = !!n && n >= 30 && n <= 300;
  const first = log[0]?.kg;
  const diff = first !== undefined && current !== undefined ? Math.round((current - first) * 10) / 10 : 0;
  const save = () => {
    if (!ok) return;
    buzz(true);
    addBodyweight(n);
    setText('');
    toast(`${numText(n)} kg guardado · rangos al día`);
  };
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '900', flex: 1 }}>⚖️ Peso corporal</Text>
        {current !== undefined && <Text style={{ color: c.text, fontSize: 22, fontWeight: '900' }}>{fmtNum(current)} kg</Text>}
      </View>
      {log.length >= 2 ? (
        <>
          <LineChart points={log.map((b) => ({ x: b.t, y: b.kg }))} unit="kg" />
          <Text style={{ color: c.textSecondary, fontSize: 13 }}>{diff === 0 ? 'Estable desde el primer registro.' : `${diff > 0 ? '+' : ''}${fmtNum(diff)} kg desde el primer registro.`} Tus rangos usan siempre el último peso.</Text>
        </>
      ) : (
        <Text style={{ color: c.textSecondary, fontSize: 14 }}>Apunta tu peso cada semana (mismo día, en ayunas) y verás la gráfica. Tus rangos se recalculan solos.</Text>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Input value={text} onChangeText={setText} onSubmitEditing={save} placeholder={current ? `Hoy: ${numText(current)}` : 'Tu peso hoy'} keyboardType="decimal-pad" accessibilityLabel="Peso de hoy en kg" style={{ flex: 1, minWidth: 0, textAlign: 'center' }} />
        <Tap onPress={save} strong style={{ paddingHorizontal: 18, borderRadius: 12, backgroundColor: ok ? c.accent : c.fill, alignItems: 'center', justifyContent: 'center' }} accessibilityState={{ disabled: !ok }}>
          <Text style={{ color: ok ? c.onAccent : c.textSecondary, fontSize: 16, fontWeight: '800' }}>Guardar</Text>
        </Tap>
      </View>
    </Card>
  );
}
