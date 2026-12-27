import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { create } from 'zustand';

import { toast } from '@/components/intro';
import { Tap } from '@/components/tap';
import { Button, Card, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { currentRoutine, isSoft, propose } from '@/lib/apply';
import { fmtDate } from '@/lib/dates';
import { analyse, NEEDED, type Insight } from '@/lib/insights';
import { useExerciseMap, useMethod, useStore, useWorkouts } from '@/lib/store';
import type { Routine } from '@/lib/types';

/** Recomputed on every change of the history: the user never has to ask for it. */
export function useAnalysis() {
  const workouts = useWorkouts();
  const map = useExerciseMap();
  const method = useMethod();
  const weekGoals = useStore((s) => s.weekGoals);
  const demo = useStore((s) => s.settings.demo);
  const bodyweights = useStore((s) => s.bodyweights);
  return useMemo(
    () => analyse(workouts, map, { method, ...(!demo && { weekGoals, bodyweights }) }),
    [workouts, map, method, weekGoals, demo, bodyweights],
  );
}

const TONE: Record<Insight['tone'], { mark: string; color: string }> = {
  alerta: { mark: '!', color: '#E5484D' },
  mejora: { mark: '↑', color: '#E8830C' },
  bien: { mark: '✓', color: '#30A46C' },
};

/** The last advice applied and the routine before and after it: it can be undone while nothing else changed it. */
const useApplied = create<{ id?: string; before?: Routine; after?: Routine }>(() => ({}));

/** «Aplicar»: what the advice would change, and the button that does it. */
function Apply({ insight }: { insight: Insight }) {
  const c = useTheme();
  const map = useExerciseMap();
  const routines = useStore((s) => s.routines);
  const workouts = useStore((s) => s.workouts);
  const softUntil = useStore((s) => s.settings.softUntil);
  const set = useStore((s) => s.set);
  const [now] = useState(() => Date.now());
  const applied = useApplied();
  const { act, id } = insight;
  if (!act) return null;

  const done = (text: string, undo?: () => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Txt v="small" style={{ flex: 1, color: c.success, fontWeight: '700' }}>{text}</Txt>
      {undo && <Tap onPress={undo} hitSlop={10} accessibilityRole="button"><Text style={{ color: c.accent, fontSize: 14, fontWeight: '700' }}>Deshacer</Text></Tap>}
    </View>
  );
  const offer = (lines: string[], onPress: () => void) => (
    <View style={{ backgroundColor: c.fill, borderRadius: 12, padding: 12, gap: 10 }}>
      {lines.map((l) => <Txt key={l} v="small" style={{ color: c.text }}>{l}</Txt>)}
      <Button title="Aplicar" style={{ minHeight: 40, paddingVertical: 8 }} onPress={onPress} />
    </View>
  );

  if (act.do === 'soft') {
    const soft = (until?: number) => set((d) => ({ ...d, settings: { ...d.settings, softUntil: until } }));
    if (isSoft(softUntil, now)) return done(`Semana suave hasta el ${fmtDate(softUntil!)}`, () => soft());
    return routines.length ? offer(['Durante 7 días, tus sesiones saldrán con la mitad de series. Tu rutina no cambia.'], () => soft(now + 7 * 864e5)) : null;
  }

  const routine = currentRoutine(routines, workouts);
  if (!routine) return null;
  const save = (r: Routine) => set((d) => ({ ...d, routines: d.routines.map((x) => (x.id === r.id ? r : x)) }));
  if (applied.id === id && routines.includes(applied.after!))
    return done('Aplicado a tu rutina', () => { save(applied.before!); useApplied.setState({ id: undefined }); });
  const p = propose(act, routine, map);
  if (!p) return null;
  if (!p.next) return <Txt v="small" style={{ color: c.success, fontWeight: '700' }}>{p.lines[0]}</Txt>;
  return offer(p.lines, () => {
    save(p.next!);
    useApplied.setState({ id, before: routine, after: p.next });
    toast('Rutina actualizada');
  });
}

export function AnalysisCard() {
  const c = useTheme();
  const focus = useStore((s) => s.settings.focus);
  const demo = useStore((s) => s.settings.demo);
  const { sessions, insights } = useAnalysis();
  return (
    <Card style={{ padding: 16, gap: 16 }}>
      {sessions < NEEDED ? (
        <Txt v="secondary">Todavía te estoy conociendo: llevas {sessions} de los {NEEDED} entrenos que necesito para sacar conclusiones.</Txt>
      ) : insights.length === 0 ? (
        <Txt v="secondary">Todo en orden. Sigue como vas y te aviso si veo algo que cambiar.</Txt>
      ) : insights.map((i) => {
        const t = TONE[i.tone];
        return (
          <View key={i.id} style={{ gap: 10 }}>
          <Tap disabled={!i.exerciseId} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: i.exerciseId! } })} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.color, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '900' }}>{t.mark}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '800' }}>{i.title}</Text>
              <Txt v="small" style={{ fontSize: 14, lineHeight: 20 }}>{i.why}</Txt>
            </View>
          </Tap>
          {!demo && <Apply insight={i} />}
          </View>
        );
      })}
      <Tap onPress={() => router.push({ pathname: '/settings', params: { s: 'focus' } })} hitSlop={8} accessibilityRole="button">
        <Text style={{ color: c.accent, fontSize: 14, fontWeight: '700' }}>{focus ? 'Modo Focus activado' : 'Modo Focus apagado'} ›</Text>
      </Tap>
    </Card>
  );
}
