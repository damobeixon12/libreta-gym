import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { RankBadge } from '@/components/rank-badge';
import { Tap } from '@/components/tap';
import { Button, Card, Details, Empty, Row, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtDate } from '@/lib/dates';
import { MUSCLES } from '@/lib/labels';
import { exerciseHistory, fmtNum } from '@/lib/progress';
import { useExerciseMap, useMethod, useProfile, useWorkouts } from '@/lib/store';
import { e1rm, exerciseRank, hypertrophyReport, loadModeOf, nextRankText, setLoad, TIERS, type MuscleVolume, type Profile, type RankInfo } from '@/lib/strength';
import type { Exercise, Muscle, Workout } from '@/lib/types';

const pct = (n: number, d = 1) => `${n > 0 ? '+' : ''}${fmtNum(Math.round(n * 10 ** d) / 10 ** d)} %`;

const STATUS: Record<MuscleVolume['status'], { text: string; color: string }> = {
  'sin datos': { text: 'Sin series', color: '#8A8F98' }, 'por debajo': { text: 'Poco', color: '#E5484D' }, mantenimiento: { text: 'Mantiene', color: '#F2A33A' },
  'óptimo': { text: 'Bien', color: '#30A46C' }, alto: { text: 'Mucho', color: '#A66BFF' },
};

/** Weekly sets of a muscle against its recommended range (the lighter stretch of the track). */
export function MuscleBar({ muscle, sets, status }: { muscle: Muscle; sets: number; status?: MuscleVolume['status'] }) {
  const c = useTheme();
  const { landmarks } = useMethod();
  const range = muscle === 'cardio' ? undefined : landmarks[muscle];
  const max = Math.max(range ? range.mavHigh * 1.25 : 1, sets);
  const at = (n: number) => `${(n / max) * 100}%` as const;
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${MUSCLES[muscle]}: ${fmtNum(sets)} series${range ? `, recomendado de ${range.mavLow} a ${range.mavHigh}` : ''}${status ? `, ${STATUS[status].text}` : ''}`}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{MUSCLES[muscle]}</Text>
        {status && <Text style={{ color: STATUS[status].color, fontSize: 13, fontWeight: '800' }}>{STATUS[status].text}</Text>}
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{fmtNum(sets)}{range && <Text style={{ color: c.textSecondary, fontSize: 13, fontWeight: '500' }}>  de {range.mavLow}–{range.mavHigh}</Text>}</Text>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: c.fill, overflow: 'hidden' }}>
        {range && <View style={{ position: 'absolute', left: at(range.mavLow), width: at(range.mavHigh - range.mavLow), height: 10, backgroundColor: c.separator }} />}
        <View style={{ width: at(sets), height: 10, borderRadius: 5, backgroundColor: status ? STATUS[status].color : c.accent }} />
      </View>
    </View>
  );
}

/** How the muscles are doing over the last weeks: growth estimate and weekly sets of each one. */
export function MusclesView() {
  const c = useTheme();
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const { landmarks } = useMethod();
  const r = useMemo(() => hypertrophyReport(workouts, map, undefined, undefined, landmarks), [workouts, map, landmarks]);
  const muscles = r.muscles.filter((m) => m.effectiveSets > 0);

  return (
    <>
      <Card style={{ padding: 18, gap: 4 }}>
        <Txt v="small" style={{ fontWeight: '700' }}>Mejora estimada al mes · últimas {r.weeks} semanas</Txt>
        {r.score !== undefined ? (
          <>
            <Text style={{ color: r.score >= 0 ? c.success : c.danger, fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'] }}>{pct(r.score)}</Text>
            <Txt v="small">Estimación con confianza {r.confidence}</Txt>
          </>
        ) : (
          <Txt v="secondary">Sale cuando lleves 4 semanas con al menos 3 ejercicios. Si apuntas el RIR, acierta más.</Txt>
        )}
      </Card>

      <Txt v="section">Series buenas por semana</Txt>
      {muscles.length === 0 ? (
        <Empty>Completa series y verás aquí qué músculos van bien y cuáles se quedan cortos.</Empty>
      ) : (
        <Card style={{ padding: 16, gap: 16 }}>
          {muscles.map((m) => <MuscleBar key={m.muscle} muscle={m.muscle} sets={Math.round(m.effectiveSets * 10) / 10} status={m.status} />)}
        </Card>
      )}

      <Details title="Cómo se calcula">
        {r.method.map((m) => <Txt key={m} v="small">• {m}</Txt>)}
      </Details>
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

/** Every exercise done, the ranked ones first; each opens its history. */
export function RanksView() {
  const c = useTheme();
  const profile = useProfile();
  const ranks = useRanks();
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const trend = useMemo(() => new Map(hypertrophyReport(workouts, map).exercises.map((e) => [e.exerciseId, e.changePct])), [workouts, map]);
  // Without a rank (isolation, bands…), most recently trained first.
  const others = useMemo(() => {
    const seen = new Map<string, number>();
    for (const w of workouts) if (w.finishedAt) for (const e of w.exercises) if (e.sets.some((s) => s.done && !s.warmup)) seen.set(e.exerciseId, Math.max(seen.get(e.exerciseId) ?? 0, w.startedAt));
    for (const r of ranks) seen.delete(r.ex.id);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]);
  }, [workouts, ranks]);
  const open = (id: string) => router.push({ pathname: '/exercise/[id]', params: { id } });
  const change = (id: string) => {
    const p = trend.get(id);
    return p === undefined ? null : <Text accessibilityLabel={`Fuerza ${pct(p)} en las últimas semanas`} style={{ color: p >= 0 ? c.success : c.danger, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{pct(p)}</Text>;
  };

  return (
    <>
      {!profile && (
        <Card style={{ padding: 18, gap: 12 }}>
          <Txt>Para calcular tus rangos necesito tu peso y tu sexo.</Txt>
          <Button title="Completar perfil" onPress={() => router.push({ pathname: '/settings', params: { s: 'perfil' } })} />
        </Card>
      )}
      {profile && ranks.length === 0 && <Empty>Haz press, sentadilla, remo o jalón con peso y aparecerán tus rangos.</Empty>}
      {ranks.map(({ ex, info, hint }) => (
        <Tap key={ex.id} onPress={() => open(ex.id)} style={{ backgroundColor: c.card, borderRadius: 18, padding: 14, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <RankBadge tier={info.tier} size={48} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>{ex.name}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.textSecondary, fontSize: 14, fontWeight: '600' }}>{TIERS[info.tier].name} · {fmtNum(Math.round(info.e1rm * 10) / 10)} kg</Text>
              {change(ex.id)}
            </View>
            <RankBar info={info} />
            <Text style={{ color: c.textSecondary, fontSize: 13 }}>{hint}</Text>
          </View>
        </Tap>
      ))}
      {others.length > 0 && (
        <>
          <Txt v="section">Sin rango</Txt>
          <Card>
            {others.map(([id, last], i) => (
              <Row key={id} title={map[id]?.name ?? 'Ejercicio eliminado'} subtitle={`Último: ${fmtDate(last)}`} right={change(id) ?? undefined} onPress={() => open(id)} last={i === others.length - 1} />
            ))}
          </Card>
        </>
      )}
      <Details title="Qué significan los números">
        <Txt v="small">Los kg son tu 1RM estimado: lo que levantarías a una sola repetición. El porcentaje es cuánto ha cambiado en las últimas semanas. El rango compara ese 1RM con tu peso corporal.</Txt>
      </Details>
      <Button title="Explorar todos los ejercicios" kind="tinted" onPress={() => router.push('/picker')} />
    </>
  );
}
