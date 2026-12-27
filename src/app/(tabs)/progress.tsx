import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AskButton } from '@/components/ask-button';
import { AnalysisCard, useAnalysis } from '@/components/analysis';
import { BodyWeightCard } from '@/components/body-weight';
import { MeasuresCard } from '@/components/measures';
import { PhotosCard } from '@/components/photos';
import { MuscleBar, MusclesView, RanksView } from '@/components/progress-views';
import { Tap } from '@/components/tap';
import { WeekCoachView } from '@/components/week-coach';
import { Button, Card, Details, Empty, Input, TabScreen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { fmtThousands, weekStart, weeklySummary } from '@/lib/progress';
import { useExerciseMap, useStore, useWorkouts } from '@/lib/store';
import type { Muscle } from '@/lib/types';

const WEEK = 7 * 864e5;
// DST-safe: step via Date, then snap to Monday 00:00 again.
const shiftWeek = (start: number, n: number) => weekStart(start + n * WEEK + 12 * 36e5);
const TOP = 5; // muscles shown before «Ver todos»

/** A number of this week next to last week's: green when it already beats it, never red halfway through the week. */
function Stat({ label, now, before, text }: { label: string; now: number; before: number; text?: (n: number) => string }) {
  const c = useTheme();
  const show = text ?? String;
  return (
    <Card style={{ flexGrow: 1, flexBasis: '45%', padding: 14, gap: 2 }}>
      <Txt v="small" style={{ fontWeight: '700' }}>{label}</Txt>
      <Text style={{ color: c.text, fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{show(now)}</Text>
      <Txt v="small" style={now > before && before > 0 ? { color: c.success, fontWeight: '700' } : undefined}>{before > 0 ? `${now > before ? '▲ ' : ''}antes ${show(before)}` : 'sin semana anterior'}</Txt>
    </Card>
  );
}

function WeekView() {
  const c = useTheme();
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const demo = useStore((s) => s.settings.demo);
  const notes = useStore((s) => s.weekNotes);
  const set = useStore((s) => s.set);
  const [start, setStart] = useState(() => weekStart(Date.now()));
  const [thisWeek] = useState(() => weekStart(Date.now()));
  const [all, setAll] = useState(false);
  const { insights } = useAnalysis();

  const cur = weeklySummary(workouts, map, start);
  const prev = weeklySummary(workouts, map, shiftWeek(start, -1));
  const muscles = (Object.entries(cur.setsByMuscle) as [Muscle, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setStart(shiftWeek(start, -1))} hitSlop={12} accessibilityLabel="Semana anterior" style={{ padding: 8 }}>
          <Txt style={{ color: c.accent, fontSize: 22 }}>‹</Txt>
        </Pressable>
        <Txt v="title" style={{ fontSize: 17 }}>{start === thisWeek ? 'Esta semana' : `Semana del ${fmtDate(start)}`}</Txt>
        <Pressable onPress={() => start < thisWeek && setStart(shiftWeek(start, 1))} hitSlop={12} accessibilityLabel="Semana siguiente" style={{ padding: 8, opacity: start < thisWeek ? 1 : 0.3 }}>
          <Txt style={{ color: c.accent, fontSize: 22 }}>›</Txt>
        </Pressable>
      </View>

      {/* The analysis covers what to improve now; past weeks keep their own notes. */}
      <WeekCoachView start={start} tips={start !== thisWeek || insights.length === 0} />
      {start === thisWeek && (
        <>
          <Txt v="section">Lo que veo en tus entrenos</Txt>
          <AnalysisCard />
          <AskButton />
        </>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat label="Entrenos" now={cur.sessions} before={prev.sessions} />
        <Stat label="Ejercicios" now={cur.exercises} before={prev.exercises} />
        <Stat label="Series" now={cur.workSets} before={prev.workSets} />
        <Stat label="Volumen" now={cur.volumeKg} before={prev.volumeKg} text={(n) => `${fmtThousands(n)} kg`} />
      </View>

      <Txt v="section">Series por músculo</Txt>
      <Card style={{ padding: 16, gap: 14 }}>
        {muscles.length === 0 && <Txt v="secondary">Aún no hay series esta semana.</Txt>}
        {(all ? muscles : muscles.slice(0, TOP)).map(([m, n]) => <MuscleBar key={m} muscle={m} sets={n} />)}
        {muscles.length > TOP && (
          <Tap onPress={() => setAll(!all)} hitSlop={8} accessibilityRole="button">
            <Text style={{ color: c.accent, fontSize: 15, fontWeight: '700' }}>{all ? 'Ver menos' : `Ver los ${muscles.length} músculos`}</Text>
          </Tap>
        )}
        <Details title="Cómo leerlo">
          <Txt v="small">La zona clara de cada barra es el rango recomendado por semana. Una serie cuenta para cada músculo principal del ejercicio; los calentamientos, no.</Txt>
          <Txt v="small">El volumen suma kg × repeticiones de los ejercicios con carga, contando los dos lados y las dos mancuernas. Es orientativo.</Txt>
        </Details>
      </Card>

      <Txt v="section">Notas de la semana</Txt>
      <Input
        value={demo ? '' : notes[start] ?? ''}
        editable={!demo}
        onChangeText={(t) => set((d) => ({ ...d, weekNotes: { ...d.weekNotes, [start]: t } }))}
        placeholder={demo ? 'No disponible con los datos de ejemplo' : 'Sueño, energía, molestias…'}
        multiline
        style={{ minHeight: 72, paddingTop: 12, textAlignVertical: 'top' }}
      />
    </>
  );
}

function BodyView() {
  const demo = useStore((s) => s.settings.demo);
  if (demo) return <Empty>Los datos de ejemplo no llevan peso, medidas ni fotos. Al empezar tu primer entreno podrás añadir los tuyos.</Empty>;
  return (
    <>
      <BodyWeightCard />
      <Button title="Cambiar el recordatorio de peso" kind="tinted" onPress={() => router.push({ pathname: '/settings', params: { s: 'perfil' } })} />
      <MeasuresCard />
      <PhotosCard />
    </>
  );
}

const VIEWS = { Semana: WeekView, Músculos: MusclesView, Rangos: RanksView, Cuerpo: BodyView };
type View_ = keyof typeof VIEWS;

export default function ProgressScreen() {
  const c = useTheme();
  const [view, setView] = useState<View_>('Semana');
  const Current = VIEWS[view];
  return (
    <TabScreen title="Progreso">
      <View style={{ flexDirection: 'row', backgroundColor: c.fill, borderRadius: 14, padding: 4 }} accessibilityRole="tablist">
        {(Object.keys(VIEWS) as View_[]).map((v) => (
          <Tap key={v} onPress={() => setView(v)} accessibilityRole="tab" accessibilityState={{ selected: view === v }} style={{ flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: view === v ? c.card : 'transparent' }}>
            <Txt style={{ fontSize: 14, fontWeight: view === v ? '800' : '500', color: view === v ? c.text : c.textSecondary }}>{v}</Txt>
          </Tap>
        ))}
      </View>
      <Current />
    </TabScreen>
  );
}
