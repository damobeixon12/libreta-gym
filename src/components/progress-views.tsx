import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BodyWeightCard } from '@/components/body-weight';
import { RankBadge } from '@/components/rank-badge';
import { Tap } from '@/components/tap';
import { Button, Card, Empty, Txt } from '@/components/ui';
import { WeekCoachView } from '@/components/week-coach';
import { useTheme } from '@/hooks/use-theme';
import { MUSCLES } from '@/lib/labels';
import { exerciseHistory, fmtNum, weekStart } from '@/lib/progress';
import { useExerciseMap, useProfile, useWorkouts } from '@/lib/store';
import { e1rm, exerciseRank, hypertrophyReport, loadModeOf, nextRankText, setLoad, TIERS, type Profile, type RankInfo } from '@/lib/strength';
import type { Exercise, Workout } from '@/lib/types';

const pct = (n: number, d = 1) => `${n > 0 ? '+' : ''}${fmtNum(Math.round(n * 10 ** d) / 10 ** d)} %`;

/** Spreadsheet-style grid: fixed column widths, hairline borders, zebra rows. */
function Grid({ cols, rows }: { cols: { label: string; width: number; align?: 'left' | 'right' | 'center' }[]; rows: ReactNode[][] }) {
  const c = useTheme();
  const cell = (content: ReactNode, i: number, header = false) => (
    <View key={i} style={{ width: cols[i].width, paddingHorizontal: 8, paddingVertical: 9, borderRightWidth: StyleSheet.hairlineWidth, borderColor: c.separator, justifyContent: 'center' }}>
      {typeof content === 'string' || typeof content === 'number' ? (
        <Text numberOfLines={2} style={{ color: header ? c.textSecondary : c.text, fontSize: header ? 11 : 14, fontWeight: header ? '800' : '500', textAlign: cols[i].align ?? 'right', fontVariant: ['tabular-nums'] }}>
          {content}
        </Text>
      ) : (
        content
      )}
    </View>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: c.separator, borderRadius: 10, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', backgroundColor: c.fill }}>{cols.map((col, i) => cell(col.label.toUpperCase(), i, true))}</View>
        {rows.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.separator, backgroundColor: ri % 2 ? c.background : c.card }}>
            {r.map((v, i) => cell(v, i))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const STATUS_COLOR: Record<string, string> = { 'sin datos': '#8A8F98', 'por debajo': '#E5484D', mantenimiento: '#F2A33A', 'óptimo': '#30A46C', alto: '#A66BFF' };

export function HypertrophyView() {
  const c = useTheme();
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const r = useMemo(() => hypertrophyReport(workouts, map), [workouts, map]);
  const [thisWeek] = useState(() => weekStart(Date.now()));
  const muscles = r.muscles.filter((m) => m.effectiveSets > 0 || m.status !== 'sin datos');

  return (
    <>
      <WeekCoachView start={thisWeek} />
      <Card style={{ padding: 18, gap: 6 }}>
        <Txt v="small" style={{ fontWeight: '800' }}>ÍNDICE DE HIPERTROFIA · ÚLTIMAS {r.weeks} SEMANAS</Txt>
        {r.score !== undefined ? (
          <>
            <Text style={{ color: r.score >= 0 ? c.success : c.danger, fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{pct(r.score)}</Text>
            <Txt v="secondary">mejora mensual estimada · confianza {r.confidence}</Txt>
          </>
        ) : (
          <Txt v="secondary">Aún no hay datos suficientes: hacen falta al menos 4 semanas registrando 3 ejercicios o más. Indicar el RIR de cada serie lo hace más preciso.</Txt>
        )}
      </Card>

      <Txt v="section">Series efectivas por semana</Txt>
      {muscles.length === 0 ? (
        <Empty>Sin series efectivas en este periodo.</Empty>
      ) : (
        <Grid
          cols={[{ label: 'Músculo', width: 116, align: 'left' }, { label: 'Series/sem', width: 84 }, { label: 'Óptimo', width: 72 }, { label: 'Estado', width: 118, align: 'center' }]}
          rows={muscles.map((m) => [
            MUSCLES[m.muscle],
            fmtNum(Math.round(m.effectiveSets * 10) / 10),
            `${m.mavLow}–${m.mavHigh}`,
            <View key="s" style={{ alignSelf: 'center', backgroundColor: STATUS_COLOR[m.status], borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{m.status.toUpperCase()}</Text>
            </View>,
          ])}
        />
      )}

      <Txt v="section">Tendencia por ejercicio (1RM estimado)</Txt>
      {r.exercises.length === 0 ? (
        <Empty>Necesitas al menos 3 sesiones de un ejercicio en 2 semanas distintas.</Empty>
      ) : (
        <Grid
          cols={[
            { label: 'Ejercicio', width: 150, align: 'left' },
            { label: 'Ses.', width: 48 },
            { label: '1RM ini', width: 70 },
            { label: '1RM fin', width: 70 },
            { label: 'Δ', width: 70 },
            { label: '%/sem', width: 70 },
            { label: 'Ser.ef/sem', width: 84 },
          ]}
          rows={r.exercises.map((e) => [
            <Tap key="n" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}>
              <Text numberOfLines={2} style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>{e.name}</Text>
            </Tap>,
            String(e.sessions),
            fmtNum(Math.round(e.e1rmStart * 10) / 10),
            fmtNum(Math.round(e.e1rmEnd * 10) / 10),
            <Text key="d" style={{ color: e.changePct >= 0 ? c.success : c.danger, fontSize: 14, fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] }}>{pct(e.changePct)}</Text>,
            pct(e.perWeekPct, 2),
            fmtNum(Math.round(e.effectiveSetsPerWeek * 10) / 10),
          ])}
        />
      )}

      <Card style={{ padding: 16, gap: 6 }}>
        <Txt v="small" style={{ fontWeight: '800' }}>CÓMO SE CALCULA</Txt>
        {r.method.map((m) => <Txt key={m} v="secondary" style={{ fontSize: 14 }}>• {m}</Txt>)}
      </Card>
    </>
  );
}

/** Best set (by estimated 1RM) of an exercise in its recent history, for the "X reps more" hint. */
function bestSet(workouts: Workout[], ex: Exercise, profile: Profile) {
  let best: { load: number; reps: number; rir?: number; e: number } | undefined;
  for (const h of exerciseHistory(workouts, ex.id).slice(0, 12))
    for (const s of h.entry.sets) {
      if (!s.done || s.warmup || !s.reps) continue;
      const load = setLoad(s, ex, profile.bodyweight);
      if (load === undefined) continue;
      const e = e1rm(load, s.reps, s.rir);
      if (!best || e > best.e) best = { load, reps: s.reps, rir: s.rir, e };
    }
  return best;
}

export function useRanks() {
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const profile = useProfile();
  return useMemo(() => {
    if (!profile) return [];
    const ids = new Set(workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)));
    const out: { ex: Exercise; info: RankInfo; hint: string }[] = [];
    for (const id of ids) {
      const ex = map[id];
      const info = ex && exerciseRank(workouts, ex, profile);
      if (ex && info) out.push({ ex, info, hint: `${nextRankText(info, bestSet(workouts, ex, profile))}${info.next && loadModeOf(ex) === 'lado' ? ' (sumando los dos lados)' : ''}` });
    }
    return out.sort((a, b) => b.info.tier - a.info.tier || b.info.ratio - a.info.ratio);
  }, [workouts, map, profile]);
}

export function RankBar({ info }: { info: RankInfo }) {
  const c = useTheme();
  const t = TIERS[info.tier];
  const p = info.next ? Math.max(0.04, Math.min(1, info.e1rm / info.next.e1rm)) : 1;
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.fill, overflow: 'hidden' }}>
      <View style={{ width: `${p * 100}%`, height: 8, borderRadius: 4, backgroundColor: t.color }} />
    </View>
  );
}

export function RanksView() {
  const c = useTheme();
  const profile = useProfile();
  const ranks = useRanks();
  if (!profile)
    return (
      <>
        <BodyWeightCard />
        <Card style={{ padding: 18, gap: 12 }}>
          <Txt>Para calcular tus rangos necesito tu peso corporal y sexo: los rangos comparan tu 1RM estimado con tu peso.</Txt>
          <Button title="Completar perfil" onPress={() => router.push('/settings')} />
        </Card>
      </>
    );
  if (ranks.length === 0)
    return (
      <>
        <BodyWeightCard />
        <Empty>Registra series con peso en ejercicios básicos (press, sentadilla, remo, jalón…) para obtener rangos.</Empty>
      </>
    );
  return (
    <>
      <BodyWeightCard />
      {ranks.map(({ ex, info, hint }, i) => (
        <Animated.View key={ex.id} entering={FadeInDown.duration(260).delay(i * 35)}>
          <Tap onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.id } })} scaleTo={0.97} style={{ backgroundColor: c.card, borderRadius: 18, padding: 14, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <RankBadge tier={info.tier} size={48} />
            <View style={{ flex: 1, gap: 5 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', flex: 1 }} numberOfLines={1}>{ex.name}</Text>
                <Text style={{ color: TIERS[info.tier].color, fontSize: 13, fontWeight: '900' }}>{TIERS[info.tier].name.toUpperCase()}</Text>
              </View>
              <RankBar info={info} />
              <Text style={{ color: c.textSecondary, fontSize: 13 }}>1RM est. {fmtNum(Math.round(info.e1rm * 10) / 10)} kg · {hint}</Text>
            </View>
          </Tap>
        </Animated.View>
      ))}
    </>
  );
}
