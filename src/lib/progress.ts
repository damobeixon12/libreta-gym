import { setVolume } from './strength';
import type { Exercise, Muscle, SetEntry, TrackMode, Workout, WorkoutExercise } from './types';

export interface HistoryItem { workout: Workout; entry: WorkoutExercise }

export interface ChartPoint {
  date: number;
  topKg?: number;
  topReps?: number;
  bestReps?: number;
  volume?: number;
  seconds?: number;
  meters?: number;
}

export interface WeekSummary {
  start: number;
  end: number;
  sessions: number;
  exercises: number;
  workSets: number;
  setsByMuscle: Partial<Record<Muscle, number>>;
  volumeKg: number;
}

export function fmtNum(n: number): string {
  return String(n).replace('.', ',');
}

function displayNumber(n: number | undefined): string {
  return n === undefined ? '—' : fmtNum(n);
}

function load(kg: number | undefined, mode: TrackMode): string {
  if (mode === 'bodyweight') return kg ? `PC +${fmtNum(kg)} kg` : 'PC';
  if (mode === 'assisted') return `${kg === undefined ? '—' : `−${fmtNum(kg)}`} kg asist.`;
  return `${displayNumber(kg)} kg`;
}

function duration(seconds: number | undefined): string {
  if (seconds === undefined || seconds < 60) return `${displayNumber(seconds)} s`;

  const minutes = Math.floor(seconds / 60);
  const [wholeSeconds, fraction] = clockParts(seconds);
  return wholeSeconds || fraction ? `${minutes} min ${wholeSeconds}${fraction} s` : `${minutes} min`;
}

function clockParts(seconds: number): [number, string] {
  const [, fraction] = fmtNum(seconds).split(',');
  return [Math.floor(seconds) % 60, fraction ? `,${fraction}` : ''];
}

function clockTime(seconds: number): string {
  const [wholeSeconds, fraction] = clockParts(seconds);
  return `${Math.floor(seconds / 60)}:${String(wholeSeconds).padStart(2, '0')}${fraction}`;
}

export function formatSet(s: SetEntry, mode: TrackMode): string {
  if (s.repsL !== undefined) {
    const kg = s.kgL !== undefined && s.kgL !== s.kg ? `${fmtNum(s.kgL)}×` : '';
    return `${formatSet({ ...s, repsL: undefined }, mode)} · I ${kg}${s.repsL}`;
  }
  switch (mode) {
    case 'weight_reps':
    case 'bodyweight':
    case 'assisted':
      return `${load(s.kg, mode)} × ${displayNumber(s.reps)}`;
    case 'reps':
      return `${displayNumber(s.reps)} reps`;
    case 'duration':
      return s.kg === undefined ? duration(s.seconds) : `${load(s.kg, mode)} · ${duration(s.seconds)}`;
    case 'distance':
      return `${displayNumber(s.meters)} m${s.seconds === undefined ? '' : ` · ${clockTime(s.seconds)}`}`;
  }
}

function counts(s: SetEntry): boolean {
  return s.done === true && !s.warmup;
}

function compactSet(s: SetEntry, mode: TrackMode): string {
  switch (mode) {
    case 'weight_reps':
      return `${displayNumber(s.kg)}×${displayNumber(s.reps)}`;
    case 'bodyweight':
      return `${s.kg ? `PC+${fmtNum(s.kg)}` : 'PC'}×${displayNumber(s.reps)}`;
    case 'assisted':
      return `${s.kg === undefined ? '—' : `−${fmtNum(s.kg)}`}×${displayNumber(s.reps)}`;
    default:
      return formatSet(s, mode);
  }
}

export function summarizeSets(sets: SetEntry[], mode: TrackMode): string {
  const workSets = sets.filter(counts);
  const first = workSets[0];
  if (!first) return 'Sin series de trabajo';

  const count = workSets.length === 1 ? '1 serie' : `${workSets.length} series`;
  const formatted = formatSet(first, mode);
  if (workSets.some(set => set.repsL !== undefined)) return `${count}: ${workSets.map(set => formatSet(set, mode)).join(', ')}`;
  if (!workSets.every(set => formatSet(set, mode) === formatted)) {
    return `${count}: ${workSets.map(set => compactSet(set, mode)).join(', ')}`;
  }

  switch (mode) {
    case 'weight_reps':
    case 'bodyweight':
    case 'assisted':
      return `${count} de ${displayNumber(first.reps)} con ${load(first.kg, mode)}`;
    case 'duration':
      return `${count} de ${duration(first.seconds)}${first.kg === undefined ? '' : ` con ${load(first.kg, mode)}`}`;
    default:
      return `${count} de ${formatted}`;
  }
}

function workoutGroup(workouts: Workout[], current?: Workout): Workout[] {
  const demo = current ? current.demo === true : workouts.every(workout => workout.demo === true);
  return workouts.filter(workout => (workout.demo === true) === demo);
}

export function exerciseHistory(workouts: Workout[], exerciseId: string): HistoryItem[] {
  const history: HistoryItem[] = [];

  for (const workout of workoutGroup(workouts)) {
    if (workout.finishedAt === undefined) continue;

    const entries = workout.exercises.filter(entry => entry.exerciseId === exerciseId);
    const first = entries[0];
    if (!first) continue;

    const sets = entries.flatMap(entry => entry.sets);
    if (sets.some(counts)) history.push({ workout, entry: { ...first, sets } });
  }

  return history.sort((a, b) => b.workout.startedAt - a.workout.startedAt);
}

export function lastPerformance(workouts: Workout[], exerciseId: string, current?: Workout): HistoryItem | undefined {
  if (!current) return exerciseHistory(workouts, exerciseId)[0];

  const previous = workoutGroup(workouts, current).filter(workout =>
    workout.id !== current.id && workout.startedAt < current.startedAt,
  );
  return exerciseHistory(previous, exerciseId)[0];
}

function maxRecorded(previous: number | undefined, next: number): number {
  return Math.max(previous ?? -Infinity, next);
}

export function chartSeries(history: HistoryItem[], mode: TrackMode, ex?: Exercise): ChartPoint[] {
  const points: ChartPoint[] = [];

  for (const { workout, entry } of history) {
    const sets = entry.sets.filter(counts);
    if (sets.length === 0) continue;

    const point: ChartPoint = { date: workout.startedAt };
    if (mode === 'weight_reps') point.volume = 0;

    for (const set of sets) {
      const kg = comparableKg(set, mode);
      if (kg !== undefined && (
        point.topKg === undefined || (mode === 'assisted' ? kg < point.topKg : kg > point.topKg) ||
        (kg === point.topKg && (set.reps ?? -Infinity) > (point.topReps ?? -Infinity))
      )) {
        point.topKg = kg;
        if (set.reps === undefined) delete point.topReps;
        else point.topReps = set.reps;
      }

      if (set.reps !== undefined) point.bestReps = maxRecorded(point.bestReps, set.reps);
      if (set.seconds !== undefined) point.seconds = maxRecorded(point.seconds, set.seconds);
      if (set.meters !== undefined) point.meters = maxRecorded(point.meters, set.meters);
      if (point.volume !== undefined) point.volume += setVolume(set, ex);
    }

    points.push(point);
  }

  return points.sort((a, b) => a.date - b.date);
}

function countChange(delta: number, singular: string, plural: string): string {
  const amount = Number(Math.abs(delta).toPrecision(12));
  return `${fmtNum(amount)} ${amount === 1 ? singular : plural} ${delta > 0 ? 'más' : 'menos'}`;
}

function repChange(delta: number): string {
  return countChange(delta, 'repetición', 'repeticiones');
}

function comparableKg(set: SetEntry, mode: TrackMode): number | undefined {
  return mode === 'bodyweight' ? set.kg ?? 0 : set.kg;
}

function compareReps(before: SetEntry, after: SetEntry, mode: TrackMode): string | undefined {
  const repDelta = before.reps === undefined || after.reps === undefined ? 0 : after.reps - before.reps;
  if (mode === 'reps') return repDelta ? repChange(repDelta) : undefined;

  const beforeKg = comparableKg(before, mode);
  const afterKg = comparableKg(after, mode);
  if (beforeKg === undefined || afterKg === undefined) return repDelta ? repChange(repDelta) : undefined;

  if (beforeKg === afterKg) {
    const same = mode === 'assisted' ? 'misma asistencia' : mode === 'bodyweight' ? 'mismo lastre' : 'mismo peso';
    return repDelta ? `${same}, ${repChange(repDelta)}` : undefined;
  }

  const rose = afterKg > beforeKg;
  const detail = mode === 'assisted' ? ' la asistencia' : '';
  const from = mode === 'weight_reps' ? fmtNum(beforeKg) : load(beforeKg, mode);
  const change = `${rose ? 'subiste' : 'bajaste'}${detail} de ${from} a ${load(afterKg, mode)}`;
  if (before.reps === undefined || after.reps === undefined) return change;
  if (!repDelta) return `${change} con las mismas repeticiones`;

  const harder = mode === 'assisted' ? !rose : rose;
  const tradeoff = harder !== (repDelta > 0) ? ' (no es comparable directamente)' : '';
  return `${change}; hiciste ${repChange(repDelta)}${tradeoff}`;
}

/** Sets logged per side: each side is compared with itself. */
function compareSides(before: SetEntry, after: SetEntry, mode: TrackMode): string | undefined {
  const right = compareReps(before, after, mode);
  if (before.repsL === undefined || after.repsL === undefined) return right;
  const leftOf = (set: SetEntry) => ({ ...set, kg: set.kgL ?? set.kg, reps: set.repsL });
  const left = compareReps(leftOf(before), leftOf(after), mode);
  if (left === right) return right;
  return [left && `izquierda, ${left}`, right && `derecha, ${right}`].filter(Boolean).join('; ');
}

function compareTimeOrDistance(before: SetEntry, after: SetEntry, mode: 'duration' | 'distance'): string | undefined {
  const changes: string[] = [];

  if (mode === 'distance' && before.meters !== undefined && after.meters !== undefined && before.meters !== after.meters) {
    changes.push(`recorriste ${countChange(after.meters - before.meters, 'metro', 'metros')}`);
  }

  if (before.seconds !== after.seconds) {
    if (before.seconds !== undefined && after.seconds !== undefined) {
      changes.push(`hiciste ${countChange(after.seconds - before.seconds, 'segundo', 'segundos')}`);
    } else if (mode === 'distance') {
      changes.push(before.seconds === undefined
        ? `registraste ${duration(after.seconds)} de tiempo`
        : `la vez anterior registraste ${duration(before.seconds)} de tiempo`);
    }
  }

  if (mode === 'duration' && before.kg !== after.kg) {
    if (before.kg !== undefined && after.kg !== undefined) {
      changes.push(`pasaste de ${fmtNum(before.kg)} a ${fmtNum(after.kg)} kg`);
    } else {
      changes.push(after.kg === undefined
        ? `la vez anterior registraste ${load(before.kg, mode)} de carga`
        : `registraste ${load(after.kg, mode)} de carga`);
    }
  }

  return changes.length ? changes.join('; ') : undefined;
}

function hasComparableValue(before: SetEntry, after: SetEntry, mode: TrackMode): boolean {
  switch (mode) {
    case 'weight_reps':
    case 'bodyweight':
    case 'assisted':
      return before.reps !== undefined && after.reps !== undefined &&
        comparableKg(before, mode) !== undefined && comparableKg(after, mode) !== undefined;
    case 'reps':
      return before.reps !== undefined && after.reps !== undefined;
    case 'duration':
      return before.seconds !== undefined && after.seconds !== undefined;
    case 'distance':
      return before.meters !== undefined && after.meters !== undefined;
  }
}

const samePerformance: Record<TrackMode, string> = {
  weight_reps: 'Mismas cargas y repeticiones que la vez anterior',
  bodyweight: 'Mismo lastre y mismas repeticiones que la vez anterior',
  assisted: 'Misma asistencia y mismas repeticiones que la vez anterior',
  reps: 'Mismas repeticiones que la vez anterior',
  duration: 'Misma duración que la vez anterior',
  distance: 'Misma distancia que la vez anterior',
};

export function compareSessions(prev: SetEntry[], curr: SetEntry[], mode: TrackMode): string[] {
  const before = prev.filter(counts);
  const after = curr.filter(counts);
  const paired = Math.min(before.length, after.length);
  if (!paired) return ['No hay datos comparables'];

  const changes: { detail: string; first: number; last: number; loadChanged: boolean }[] = [];
  let allEqual = before.length === after.length;
  const sharedKg = before[0]?.kg;
  let sameWeight = mode === 'weight_reps' && before.length === after.length && sharedKg !== undefined;
  let totalRepChange = 0;
  let repDirection = 0;

  for (let index = 0; index < paired; index++) {
    const previous = before[index]!;
    const current = after[index]!;
    const detail = mode === 'duration' || mode === 'distance'
      ? compareTimeOrDistance(previous, current, mode)
      : compareSides(previous, current, mode);

    if (detail) {
      const loadChanged = mode !== 'reps' && mode !== 'distance' &&
        comparableKg(previous, mode) !== comparableKg(current, mode);
      const prior = changes[changes.length - 1];
      // Same change on consecutive sets → one phrase ("Series 1–3: …") instead of three identical ones.
      if (prior && prior.detail === detail && prior.last === index) prior.last = index + 1;
      else changes.push({ detail, first: index + 1, last: index + 1, loadChanged });
    }

    allEqual &&= hasComparableValue(previous, current, mode) && formatSet(previous, mode) === formatSet(current, mode);

    if (sameWeight) {
      if (previous.repsL !== undefined || current.repsL !== undefined || previous.kg !== sharedKg || current.kg !== sharedKg || previous.reps === undefined || current.reps === undefined) {
        sameWeight = false;
      } else {
        const delta = current.reps - previous.reps;
        const direction = Math.sign(delta);
        if (direction && repDirection && direction !== repDirection) sameWeight = false;
        if (direction) repDirection = direction;
        totalRepChange += delta;
      }
    }
  }

  if (sameWeight && totalRepChange) {
    return [`Con el mismo peso (${load(sharedKg, mode)}) hiciste ${repChange(totalRepChange)} en total`];
  }

  const countDelta = after.length - before.length;
  const phrases = changes.sort((a, b) => Number(b.loadChanged) - Number(a.loadChanged))
    .slice(0, countDelta ? 3 : 4)
    .map(change => change.first === change.last ? `Serie ${change.first}: ${change.detail}` : `Series ${change.first}–${change.last}: ${change.detail}`);

  if (countDelta) {
    phrases.push(`Hiciste ${countChange(countDelta, 'serie de trabajo', 'series de trabajo')} que la vez anterior`);
  }

  if (phrases.length) return phrases;
  return [allEqual ? samePerformance[mode] : 'No hay datos comparables'];
}

export function weekStart(d: Date | number): number {
  const date = new Date(d instanceof Date ? d.getTime() : d);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return date.setHours(0, 0, 0, 0);
}

export function weeklySummary(workouts: Workout[], exercisesById: Record<string, Exercise>, start: number): WeekSummary {
  const nextWeek = new Date(start);
  const end = nextWeek.setDate(nextWeek.getDate() + 7);
  const summary: WeekSummary = { start, end, sessions: 0, exercises: 0, workSets: 0, setsByMuscle: {}, volumeKg: 0 };
  const exerciseIds = new Set<string>();

  for (const workout of workoutGroup(workouts)) {
    if (workout.finishedAt === undefined || workout.startedAt < start || workout.startedAt >= end) continue;
    // A session finished without any work set is not a session.
    if (workout.exercises.some(entry => entry.sets.some(counts))) summary.sessions++;

    for (const entry of workout.exercises) {
      const sets = entry.sets.filter(counts);
      if (!sets.length) continue;

      exerciseIds.add(entry.exerciseId);
      summary.workSets += sets.length;
      const exercise = exercisesById[entry.exerciseId];

      for (const muscle of new Set(exercise?.muscles)) {
        summary.setsByMuscle[muscle] = (summary.setsByMuscle[muscle] ?? 0) + sets.length;
      }

      if (exercise?.mode === 'weight_reps') {
        for (const set of sets) summary.volumeKg += setVolume(set, exercise);
      }
    }
  }

  summary.exercises = exerciseIds.size;
  return summary;
}

const muscleNames: Partial<Record<Muscle, string>> = {
  biceps: 'bíceps',
  triceps: 'tríceps',
  gluteos: 'glúteos',
  cuadriceps: 'cuádriceps',
};

function signed(n: number): string {
  if (n === 0) return '0';
  return `${n > 0 ? '+' : '−'}${fmtNum(Math.abs(n))}`;
}

function volumeNumber(n: number): string {
  const [whole = '', fraction] = fmtNum(Number(n.toPrecision(15))).split(',');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${fraction ? `,${fraction}` : ''}`;
}

export function compareWeeks(curr: WeekSummary, prev: WeekSummary): string[] {
  if (prev.sessions === 0) return ['No hay datos de la semana anterior para comparar'];
  if (curr.sessions === 0) return ['Aún no hay sesiones esta semana'];

  const sessions = curr.sessions - prev.sessions;
  const workSets = curr.workSets - prev.workSets;
  const phrases = [
    sessions ? `${signed(sessions)} ${Math.abs(sessions) === 1 ? 'sesión' : 'sesiones'}` : 'Mismo número de sesiones',
    workSets ? `${signed(workSets)} ${Math.abs(workSets) === 1 ? 'serie' : 'series'} de trabajo` : 'Mismo número de series de trabajo',
  ];

  const muscles = new Set([...Object.keys(curr.setsByMuscle), ...Object.keys(prev.setsByMuscle)] as Muscle[]);
  const muscleChanges = [...muscles]
    .map(muscle => ({ muscle, delta: (curr.setsByMuscle[muscle] ?? 0) - (prev.setsByMuscle[muscle] ?? 0) }))
    .filter(({ delta }) => delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);

  for (const { muscle, delta } of muscleChanges) {
    phrases.push(`${signed(delta)} ${Math.abs(delta) === 1 ? 'serie' : 'series'} de trabajo de ${muscleNames[muscle] ?? muscle}`);
  }

  const volume = `Volumen: ${volumeNumber(curr.volumeKg)} kg`;
  if (prev.volumeKg === 0) {
    phrases.push(`${volume} (0 kg la semana anterior)`);
  } else {
    const percent = (curr.volumeKg - prev.volumeKg) / prev.volumeKg * 100;
    const rounded = Math.sign(percent) * Math.round(Math.abs(percent));
    phrases.push(`${volume} (${signed(rounded)} % respecto a la semana anterior)`);
  }
  return phrases;
}
