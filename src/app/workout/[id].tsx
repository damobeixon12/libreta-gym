import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, type ScrollViewInstance, Text, TextInput, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { showMenu } from '@/components/menu';
import { useRanks } from '@/components/progress-views';
import { RankBadge } from '@/components/rank-badge';
import { toast } from '@/components/intro';
import { MoodCheck } from '@/components/mood-check';
import { autoTimer, SetTimer, stopTimer, undoAutoTimer } from '@/components/set-timer';
import { cancelNotify, recapId } from '@/lib/notify';
import { hasData, isComplete, SetTable } from '@/components/set-table';
import { WhenEditor } from '@/components/when-editor';
import { Button, Card, Empty, Input, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { fmtClock, fmtDate, fmtDuration } from '@/lib/dates';
import { compareSessions, fmtNum, formatSet, lastPerformance, summarizeSets } from '@/lib/progress';
import { exerciseName, insertAt, saveCopy, setPref, uid, useExerciseMap, useMethod, useStore, useWorkouts } from '@/lib/store';
import { defaultRange, defaultRest, loadHint, loadLabel, loadModeOf, parseRange, progressionHint, realOrder, sideBalance, sidesOf } from '@/lib/training';
import type { Exercise, ExPref, LoadMode, SetEntry, TrackMode, Workout, WorkoutExercise } from '@/lib/types';

const MOOD_LABEL = { mal: '😮‍💨 Tocado', chill: '😎 Chill', prime: '🔥 Full prime' } as const;
const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const LOADS: { k: LoadMode; t: string }[] = [
  { k: 'total', t: 'Peso total (lo que marca la máquina/barra)' },
  { k: 'lado', t: 'Por lado (máquina de dos lados: 15 + 15 → 15)' },
  { k: 'mano', t: 'Por mano (cada mancuerna)' },
];

const GAP = 14; // between exercise cards

/** Time since the session started, in the header so it stays in sight while you scroll. */
function SessionClock({ start }: { start: number }) {
  const c = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text accessibilityLabel="Tiempo total de la sesión" style={{ color: c.text, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmtClock(now - start)}</Text>;
}

/** Superset labels: consecutive exercises sharing a key → "A1", "A2"… A key used once is ignored. */
function supersetTags(ex: WorkoutExercise[]) {
  const tags: Record<string, string> = {};
  let letter = 0;
  for (let i = 0; i < ex.length; ) {
    const k = ex[i].superset;
    let j = i;
    while (k && ex[j + 1]?.superset === k) j++;
    if (j > i) {
      const L = String.fromCharCode(65 + letter++);
      for (let n = i; n <= j; n++) tags[ex[n].id] = `${L}${n - i + 1}`;
    }
    i = j + 1;
  }
  return tags;
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const all = useWorkouts();
  const w = all.find((x) => x.id === id);
  const map = useExerciseMap();
  const s = useStore();
  const ranks = useRanks();
  const prefs = useStore((x) => x.exPrefs);
  const expert = useStore((x) => x.settings.expert);
  const scroll = useRef<ScrollViewInstance>(null);
  const moved = useRef<string>(undefined); // exercise just started, waiting to go up to its place
  const boxes = useRef<Record<string, { y: number; height: number }>>({}); // of each exercise card

  if (!w) return <Screen><Empty>Este entrenamiento ya no existe.</Empty></Screen>;
  const editable = !w.demo;
  const anyDone = w.exercises.some((e) => e.sets.some((x) => x.done));
  const live = !w.finishedAt;

  const patchEntry = (eid: string, fn: (e: WorkoutExercise) => WorkoutExercise) => s.updateEntry(w.id, eid, fn);
  const move = (i: number, d: number) =>
    s.updateWorkout(w.id, (x) => {
      const ex = [...x.exercises];
      const j = i + d;
      if (j < 0 || j >= ex.length) return x;
      [ex[i], ex[j]] = [ex[j], ex[i]];
      return { ...x, exercises: ex };
    });

  const modeOf = (e: WorkoutExercise) => map[e.exerciseId]?.mode ?? 'weight_reps';
  const restOf = (exId: string) => prefs[exId]?.rest ?? (s.settings.restFixed ? s.settings.restSeconds : defaultRest(map[exId]));
  const tags = supersetTags(w.exercises);
  // 1.º, 2.º…: the order they are being done in, whatever their place on the screen.
  const order = live ? (realOrder(w.exercises) ?? []).filter((e) => e.sets.some((x) => x.done)).map((e) => e.id) : [];

  // No tick needed: a set counts as soon as it has the values its mode needs.
  const patchSet = (e: WorkoutExercise, sid: string, p: Partial<SetEntry>) => {
    const cur = e.sets.find((x) => x.id === sid);
    if (!cur) return;
    const next = { ...cur, ...p };
    const done = isComplete(modeOf(e), next, sidesOf(map[e.exerciseId], prefs[e.exerciseId]));
    s.updateSet(w.id, e.id, sid, { ...p, done });
    if (done && live && !e.sets.some((x) => x.done)) {
      patchEntry(e.id, (x) => ({ ...x, doneAt: Date.now() }));
      if (s.settings.autoOrder) {
        moved.current = e.id;
        settle();
      }
    }
    if (done && !cur.done && live && s.settings.restEnabled) {
      // Superset: no rest until the last exercise of the group; then the longest rest of the group.
      const i = w.exercises.findIndex((x) => x.id === e.id);
      const nxt = w.exercises[i + 1];
      if (tags[e.id] && nxt?.superset === e.superset) toast(`Sin descanso → ${exerciseName(map, nxt.exerciseId)}`);
      else autoTimer(Math.max(...w.exercises.filter((x) => x.id === e.id || (tags[e.id] && x.superset === e.superset)).map((x) => restOf(x.exerciseId))));
    }
    if (!done && cur.done && live) undoAutoTimer();
  };

  /**
   * The exercise you start climbs to the place it is being done in. Only once no field has the focus:
   * moving a field while you type in it would close the keyboard halfway through a number.
   */
  const settle = () =>
    setTimeout(() => {
      const eid = moved.current;
      const f = TextInput.State; // react-native-web only has the older name
      if (!eid || (f.currentlyFocusedInput ? f.currentlyFocusedInput() : f.currentlyFocusedField())) return;
      moved.current = undefined;
      const before = useStore.getState().workouts.find((x) => x.id === w.id)?.exercises;
      const after = before && realOrder(before);
      if (!before || !after || after.every((e, i) => e === before[i])) return;
      s.updateWorkout(w.id, (x) => ({ ...x, exercises: after }));
      // Follow it, leaving the end of the previous card in sight. Added up from the heights: the web never reports a move.
      setTimeout(() => {
        const all = after.map((e) => boxes.current[e.id] ?? { y: Infinity, height: 0 });
        const above = all.slice(0, after.findIndex((e) => e.id === eid)).reduce((n, b) => n + b.height + GAP, 0);
        scroll.current?.scrollTo({ y: Math.max(0, Math.min(...all.map((b) => b.y)) + above - 70), animated: true });
      }, 320);
    }, 150);

  const linkNext = (i: number) =>
    s.updateWorkout(w.id, (x) => {
      const a = x.exercises[i];
      const b = x.exercises[i + 1];
      if (!b) return x;
      const key = a.superset ?? uid();
      return { ...x, exercises: x.exercises.map((y) => (y.id === a.id || y.id === b.id || (b.superset && y.superset === b.superset) ? { ...y, superset: key } : y)) };
    });
  const unlink = (eid: string) => s.updateWorkout(w.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.id === eid ? { ...y, superset: undefined } : y)) }));

  const discard = () => {
    if (live) stopTimer();
    cancelNotify(recapId(w.id));
    router.back();
    s.set((d) => ({ ...d, workouts: d.workouts.filter((x) => x.id !== w.id) }));
  };

  const finish = () => {
    if (!w.exercises.some((e) => e.sets.some(hasData)))
      return Alert.alert('Sesión vacía', 'No has apuntado ninguna serie, así que no hay nada que guardar.', [
        { text: 'Seguir entrenando', style: 'cancel' },
        { text: 'Descartar sesión', style: 'destructive', onPress: discard },
      ]);
    const end = () => {
      stopTimer();
      s.updateWorkout(w.id, (x) => ({ ...x, finishedAt: Date.now(), exercises: (s.settings.autoOrder && realOrder(x.exercises)) || x.exercises }));
      saveCopy();
      router.replace({ pathname: '/results/[id]', params: { id: w.id, fresh: '1' } });
    };
    const partial = w.exercises.reduce((n, e) => n + e.sets.filter((x) => !x.done && hasData(x)).length, 0);
    if (partial)
      Alert.alert('Series a medias', `${partial === 1 ? 'Hay 1 serie' : `Hay ${partial} series`} sin peso o sin repeticiones. No contarán en tu progreso.`, [
        { text: 'Completar', style: 'cancel' },
        { text: 'Terminar igualmente', onPress: end },
      ]);
    else end();
  };

  const remove = () =>
    Alert.alert(live ? '¿Descartar la sesión?' : '¿Eliminar el entrenamiento?', 'Se borrarán todas sus series. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: live ? 'Descartar' : 'Eliminar',
        style: 'destructive',
        onPress: discard,
      },
    ]);

  const removeEntry = (e: WorkoutExercise, i: number) => {
    s.updateWorkout(w.id, (x) => ({ ...x, exercises: x.exercises.filter((y) => y.id !== e.id) }));
    toast(`${exerciseName(map, e.exerciseId)} quitado`, () => s.updateWorkout(w.id, (x) => ({ ...x, exercises: insertAt(x.exercises, i, e) })));
  };
  const removeSet = (e: WorkoutExercise, sid: string) => {
    const i = e.sets.findIndex((x) => x.id === sid);
    patchEntry(e.id, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== sid) }));
    if (hasData(e.sets[i])) toast('Serie eliminada', () => patchEntry(e.id, (x) => ({ ...x, sets: insertAt(x.sets, i, e.sets[i]) })));
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen
        options={{
          title: live ? 'Sesión' : fmtDate(w.startedAt),
          headerTitle: live && s.settings.sessionClock ? () => <SessionClock start={w.startedAt} /> : undefined,
          headerRight: () =>
            editable ? (
              <Pressable onPress={live ? finish : () => router.back()} hitSlop={10}>
                <Text style={{ color: c.accent, fontSize: 17, fontWeight: '600' }}>{live ? 'Terminar' : 'Listo'}</Text>
              </Pressable>
            ) : null,
        }}
      />
      <Screen ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: live ? 120 : 48, gap: GAP }}>
        <View style={{ gap: 4 }}>
          <Input value={w.name} editable={editable} onChangeText={(t) => s.updateWorkout(w.id, (x) => ({ ...x, name: t }))} style={{ fontSize: 22, fontWeight: '700', backgroundColor: 'transparent', paddingHorizontal: 0 }} accessibilityLabel="Nombre del entrenamiento" />
          <Txt v="secondary">
            {fmtDate(w.startedAt, true)}
            {w.finishedAt ? ` · ${fmtDuration(w.finishedAt - w.startedAt)}` : ''}
            {w.demo ? ' · demostración' : ''}
            {w.mood ? ` · ${MOOD_LABEL[w.mood]}` : ''}
          </Txt>
          {editable && !live && <WhenEditor w={w} />}
        </View>

        {w.exercises.length === 0 && <Empty>Añade el primer ejercicio para empezar a apuntar series.</Empty>}

        {w.exercises.map((e, i) => (
          <Animated.View key={e.id} layout={LinearTransition.duration(280)} onLayout={(ev) => { boxes.current[e.id] = ev.nativeEvent.layout; }}>
          <ExerciseBlock
            w={w}
            all={all}
            e={e}
            editable={editable}
            name={exerciseName(map, e.exerciseId)}
            tier={ranks.find((r) => r.ex.id === e.exerciseId)?.info.tier}
            mode={map[e.exerciseId]?.mode ?? 'weight_reps'}
            ex={map[e.exerciseId]}
            pref={prefs[e.exerciseId]}
            rest={restOf(e.exerciseId)}
            tag={tags[e.id]}
            turn={order.indexOf(e.id) + 1}
            expert={expert}
            onLinkNext={i < w.exercises.length - 1 && !(tags[e.id] && w.exercises[i + 1].superset === e.superset) ? () => linkNext(i) : undefined}
            onUnlink={tags[e.id] ? () => unlink(e.id) : undefined}
            onPatchEntry={(fn) => patchEntry(e.id, fn)}
            onSet={(sid, p) => patchSet(e, sid, p)}
            onMove={(d) => move(i, d)}
            onDelete={() => removeEntry(e, i)}
            onRemoveSet={(sid) => removeSet(e, sid)}
            onBlur={settle}
          />
          </Animated.View>
        ))}

        {editable && (
          <>
            <Button title="Añadir ejercicio" kind="tinted" onPress={() => router.push({ pathname: '/picker', params: { wid: w.id, muscles: w.muscles?.join(',') ?? '' } })} />
            {live && <Button title="Terminar entrenamiento" onPress={finish} />}
            {!live && <Button title="📊  Ver resultados" kind="tinted" onPress={() => router.push({ pathname: '/results/[id]', params: { id: w.id } })} />}
            <Button title={live ? 'Descartar sesión' : 'Eliminar entrenamiento'} kind="danger" onPress={remove} />
          </>
        )}
      </Screen>
      {live && editable && (w.mood || anyDone) && <SetTimer fresh={!anyDone} />}
      {live && editable && !w.mood && !anyDone && (
        <MoodCheck
          onPick={(mood, line) => {
            s.updateWorkout(w.id, (x) => ({ ...x, mood }));
            toast(line);
            if (w.exercises.length === 0) router.push({ pathname: '/picker', params: { wid: w.id, muscles: w.muscles?.join(',') ?? '' } });
          }}
        />
      )}
    </View>
  );
}

function ExerciseBlock({
  w, all, e, editable, name, tier, mode, ex, pref, rest, tag, turn, expert, onLinkNext, onUnlink, onPatchEntry, onSet, onMove, onDelete, onRemoveSet, onBlur,
}: {
  w: Workout; all: Workout[]; e: WorkoutExercise; editable: boolean; name: string; tier?: number; mode: TrackMode;
  ex?: Exercise; pref?: ExPref; rest: number; tag?: string; turn: number; expert: boolean;
  onLinkNext?: () => void;
  onUnlink?: () => void;
  onPatchEntry: (fn: (e: WorkoutExercise) => WorkoutExercise) => void;
  onSet: (sid: string, p: Partial<SetEntry>) => void;
  onMove: (d: number) => void;
  onDelete: () => void;
  onRemoveSet: (sid: string) => void;
  onBlur: () => void;
}) {
  const c = useTheme();
  const last = lastPerformance(all, e.exerciseId, w);
  // Placeholders: last session's done sets, matched by type (warm-up / work) and position; else the row above.
  const prevDone = last?.entry.sets.filter((x) => x.done) ?? [];
  const pools = { warm: prevDone.filter((x) => x.warmup), work: prevDone.filter((x) => !x.warmup) };
  const idx = { warm: 0, work: 0 };
  const ghosts = e.sets.map((x, i) => (x.warmup ? pools.warm[idx.warm++] : pools.work[idx.work++]) ?? e.sets[i - 1]);
  const anyDone = e.sets.some((x) => x.done && !x.warmup);
  const comparison = last && anyDone ? compareSessions(last.entry.sets, e.sets, mode) : [];
  const load = loadModeOf(ex, pref);
  const weighted = mode === 'weight_reps';
  const sides = sidesOf(ex, pref) && mode !== 'duration' && mode !== 'distance';
  const topKg = Math.max(0, ...e.sets.filter((x) => !x.warmup).map((x) => x.kg ?? 0));
  const hint = weighted ? loadHint(load, topKg || undefined) : undefined;
  const method = useMethod();
  const range = parseRange(e.planned?.reps) ?? defaultRange(ex, method);
  const prog = last && editable ? progressionHint(last.entry.sets, range, ex, load, method.rir[1]) : undefined;
  const balance = sides ? sideBalance(e.sets) ?? (last ? sideBalance(last.entry.sets) : undefined) : undefined;
  const PROG_BG = { subir: c.success, reps: c.accentSoft, mantener: c.fill, bajar: c.warmSoft } as const;

  // New rows start empty: the previous values show as placeholders and ↺ repeats them in one tap.
  const addSet = () => onPatchEntry((x) => ({ ...x, sets: [...x.sets, { id: uid() }] }));
  // Warm-ups go before the work sets.
  const addWarmup = () =>
    onPatchEntry((x) => {
      const at = x.sets.findLastIndex((y) => y.warmup) + 1;
      return { ...x, sets: [...x.sets.slice(0, at), { id: uid(), warmup: true }, ...x.sets.slice(at)] };
    });
  const sameAsLast = () =>
    onPatchEntry((x) => (x.sets.some(hasData) ? x : { ...x, sets: prevDone.map((p) => ({ id: uid(), warmup: p.warmup })) }));

  const restMenu = () =>
    showMenu(`Descanso en ${name}`, [60, 90, 120, 150, 180, 240].map((n) => ({ text: `${mmss(n)}${n === rest ? '  ✓' : ''}`, onPress: () => setPref(e.exerciseId, { rest: n }) })));
  const loadMenu = () =>
    showMenu('¿Qué número apuntas en kg?', LOADS.map((o) => ({ text: `${o.t}${o.k === load ? '  ✓' : ''}`, onPress: () => setPref(e.exerciseId, { load: o.k }) })));
  const menu = () =>
    showMenu(name, [
      { text: 'Ver historial y progreso', onPress: () => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } }) },
      { text: 'Sustituir ejercicio', onPress: () => router.push({ pathname: '/picker', params: { wid: w.id, replace: e.id } }) },
      { text: `Descanso: ${mmss(rest)}…`, onPress: restMenu },
      ...(weighted ? [{ text: `Cómo apunto el peso: ${loadLabel(load)}…`, onPress: loadMenu }] : []),
      ...(mode !== 'duration' && mode !== 'distance' ? [{ text: sides ? 'Apuntar ambos lados juntos' : 'Apuntar por lado (izq. / der.)', onPress: () => setPref(e.exerciseId, { sides: !sides }) }] : []),
      ...(onLinkNext ? [{ text: '🔗 Superserie con el siguiente', onPress: onLinkNext }] : []),
      ...(onUnlink ? [{ text: 'Sacar de la superserie', onPress: onUnlink }] : []),
      { text: 'Subir', onPress: () => onMove(-1) },
      { text: 'Bajar', onPress: () => onMove(1) },
      { text: 'Quitar de la sesión', destructive: true, onPress: onDelete },
    ]);

  return (
    <Card style={{ padding: 14, gap: 10, ...(tag ? { borderLeftWidth: 4, borderColor: c.accent } : null) }}>
      {tag && <Text style={{ color: c.accent, fontSize: 12, fontWeight: '900' }}>🔗 SUPERSERIE {tag}{tag.endsWith('1') ? ' · sin descanso al siguiente' : ''}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {tier !== undefined && <RankBadge tier={tier} size={28} />}
        <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}>
          <Txt v="title" style={{ color: c.accent }}>{name}</Txt>
        </Pressable>
        {editable && (
          <Pressable onPress={menu} hitSlop={12} accessibilityLabel={`Opciones de ${name}`} style={{ paddingHorizontal: 6 }}>
            <Txt style={{ color: c.accent, fontSize: 22, lineHeight: 24 }}>•••</Txt>
          </Pressable>
        )}
      </View>
      <View style={{ gap: 6 }}>
        {last ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }} accessibilityLabel={`Última vez: ${summarizeSets(last.entry.sets, mode)}`}>
            <Txt v="small" style={{ fontWeight: '700' }}>ÚLTIMA · {fmtDate(last.workout.startedAt).toUpperCase()}</Txt>
            {pools.work.map((x) => (
              <View key={x.id} style={{ backgroundColor: c.fill, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{formatSet(x, mode)}{x.rir !== undefined ? ` · RIR ${x.rir}` : ''}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Txt v="small" style={{ fontWeight: '700' }}>PRIMERA VEZ</Txt>
        )}
        {e.planned && <Txt v="small">Plan: {e.planned.sets} × {e.planned.reps ?? '—'}</Txt>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {turn > 0 && <Chipish label={`${turn}.º que haces`} a11y={`Es el ejercicio número ${turn} que haces hoy`} />}
          <Chipish label={`⏱ ${mmss(rest)}`} onPress={editable ? restMenu : undefined} a11y="Cambiar descanso de este ejercicio" />
          {weighted && <Chipish label={`🏋️ ${loadLabel(load)}`} onPress={editable ? loadMenu : undefined} a11y="Cómo se apunta el peso" />}
          {sides && <Chipish label="↔ Izq. / Der." onPress={editable ? () => setPref(e.exerciseId, { sides: false }) : undefined} a11y="Apuntando por lado. Toca para apuntar juntos" />}
        </View>
        {hint && <Txt v="small" style={{ color: c.accent }}>{hint}</Txt>}
        {prog && (
          <View style={{ backgroundColor: PROG_BG[prog.kind], borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 }}>
            <Text style={{ color: prog.kind === 'subir' ? '#fff' : c.text, fontSize: 14, fontWeight: '800' }}>{prog.text}</Text>
            <Text style={{ color: prog.kind === 'subir' ? '#fff' : c.textSecondary, fontSize: 12, opacity: 0.9 }}>Doble progresión · rango {range[0] === range[1] ? range[0] : `${range[0]}–${range[1]}`} reps</Text>
          </View>
        )}
        {balance && <Txt v="small" style={{ color: c.warm }}>⚖️ Lado {balance.weaker} un {fmtNum(Math.round(balance.diffPct))} % más flojo. Empieza por ese lado.</Txt>}
        {expert && <MachineSheet exerciseId={e.exerciseId} pref={pref} editable={editable} />}
      </View>

      {e.sets.length > 0 && (
        <SetTable
          mode={mode}
          kgLabel={weighted ? loadLabel(load) : undefined}
          sides={sides}
          sets={e.sets}
          ghosts={ghosts}
          editable={editable}
          onPatch={onSet}
          onRemove={onRemoveSet}
          onBlur={onBlur}
          onFill={(st, g) => onSet(st.id, { kg: g.kg, reps: g.reps, seconds: g.seconds, meters: g.meters, rir: st.rir ?? g.rir, ...(sides ? { kgL: g.kgL, repsL: g.repsL ?? g.reps } : null) })}
        />
      )}

      {editable && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button title="+ Serie" kind="tinted" style={{ flexGrow: 1, minHeight: 44 }} onPress={addSet} />
          <Button title="+ Calentamiento" kind="tinted" style={{ flexGrow: 1, minHeight: 44, backgroundColor: c.warmSoft }} onPress={addWarmup} />
          {prevDone.length > 0 && !e.sets.some(hasData) && <Button title="Mismas series" kind="plain" style={{ flexGrow: 1, minHeight: 44 }} onPress={sameAsLast} />}
        </View>
      )}

      {comparison.length > 0 && (
        <View style={{ gap: 2, paddingTop: 2 }}>
          <Txt v="small">RESPECTO A LA ÚLTIMA VEZ</Txt>
          {comparison.map((t) => <Txt key={t} v="secondary">{t}</Txt>)}
        </View>
      )}
    </Card>
  );
}

function Chipish({ label, onPress, a11y }: { label: string; onPress?: () => void; a11y: string }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={a11y} hitSlop={4} style={{ backgroundColor: c.fill, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 }}>
      <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const SHEET: { k: 'seat' | 'grip' | 'gym' | 'note'; t: string; ph: string }[] = [
  { k: 'seat', t: 'Asiento', ph: 'p. ej. 4' },
  { k: 'grip', t: 'Agarre', ph: 'neutro, ancho…' },
  { k: 'gym', t: 'Gimnasio', ph: 'dónde está' },
  { k: 'note', t: 'Nota', ph: 'respaldo 2, pin 3…' },
];

/** Modo experto: how this machine is set up, so next time you copy it in a glance. */
function MachineSheet({ exerciseId, pref, editable }: { exerciseId: string; pref?: ExPref; editable: boolean }) {
  const c = useTheme();
  const m = pref?.machine ?? {};
  const [open, setOpen] = useState(false);
  const summary = SHEET.filter((f) => m[f.k]).map((f) => `${f.t} ${m[f.k]}`).join(' · ');
  if (!open)
    return (
      <Pressable onPress={editable ? () => setOpen(true) : undefined} accessibilityLabel="Ficha de máquina" style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Text style={{ fontSize: 13 }}>🔧</Text>
        <Text style={{ flex: 1, color: summary ? c.text : c.textSecondary, fontSize: 13, fontWeight: summary ? '600' : '400' }} numberOfLines={2}>{summary || 'Añadir ficha de máquina (asiento, agarre, gimnasio)'}</Text>
      </Pressable>
    );
  return (
    <View style={{ gap: 6, backgroundColor: c.fill, borderRadius: 12, padding: 10 }}>
      {SHEET.map((f) => (
        <View key={f.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ width: 72, color: c.textSecondary, fontSize: 13, fontWeight: '700' }}>{f.t}</Text>
          <Input defaultValue={m[f.k] ?? ''} placeholder={f.ph} maxLength={40} onChangeText={(t) => setPref(exerciseId, { machine: { ...useStore.getState().exPrefs[exerciseId]?.machine, [f.k]: t.trim() || undefined } })} style={{ flex: 1, minWidth: 0, height: 38, fontSize: 15, backgroundColor: c.card }} />
        </View>
      ))}
      <Pressable onPress={() => setOpen(false)} style={{ alignSelf: 'flex-end', padding: 4 }}>
        <Text style={{ color: c.accent, fontSize: 15, fontWeight: '700' }}>Listo</Text>
      </Pressable>
    </View>
  );
}
