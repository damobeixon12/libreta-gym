import { exerciseHistory, fmtNum } from './progress';
import { realOrder } from './training';
import { e1rm, LANDMARKS, setLoad, setVolume, standardFor } from './strength';
import type { Profile } from './strength';
import type { Exercise, Muscle, SetEntry, WeekGoal, Workout } from './types';

export interface SessionResult {
  durationMin: number;
  exercises: number;
  workSets: number;
  effectiveSets: number;
  failureSets: number;
  avgRir?: number;
  volumeKg: number;
  volumeChangePct?: number;
  records: { exerciseId: string; name: string; e1rm: number; prev: number }[];
  intensity: number;
  intensityLabel: 'Suave' | 'Moderada' | 'Exigente' | 'Muy exigente' | 'Brutal';
  intensityWhy: string[];
  orderNotes: string[]; // exercises done fresher or more tired than last time
  moodNote?: string;
}

export interface WeekCoach {
  start: number;
  goal?: WeekGoal;
  sessions: number;
  score: number;
  scoreLabel: string;
  highlights: string[];
  improve: string[];
  missedNote?: string;
}

type MuscleTarget = { mev: number; mavLow: number; mavHigh: number };

export const MUSCLE_TARGETS: Record<Muscle, MuscleTarget> = {
  ...Object.fromEntries(Object.entries(LANDMARKS).map(([muscle, { mev, mavLow, mavHigh }]) =>
    [muscle, { mev, mavLow, mavHigh }],
  )) as Record<Exclude<Muscle, 'cardio'>, MuscleTarget>,
  cardio: { mev: 0, mavLow: 0, mavHigh: 0 },
};

const muscleNames: Partial<Record<Muscle, string>> = {
  biceps: 'Bíceps', triceps: 'Tríceps', gluteos: 'Glúteos', cuadriceps: 'Cuádriceps',
};

function muscleName(muscle: Muscle): string {
  return muscleNames[muscle] ?? muscle[0].toUpperCase() + muscle.slice(1);
}

function counts(set: SetEntry): boolean {
  return set.done === true && !set.warmup;
}

function isEffective(set: SetEntry): boolean {
  return set.rir === undefined || set.rir <= 4;
}

function workByExercise(workout: Workout): Map<string, SetEntry[]> {
  const entries = new Map<string, SetEntry[]>();
  for (const { exerciseId, sets } of workout.exercises) {
    const work = sets.filter(counts);
    if (!work.length) continue;
    const previous = entries.get(exerciseId);
    if (previous) previous.push(...work);
    else entries.set(exerciseId, work);
  }
  return entries;
}

function effort(sets: SetEntry[]) {
  let effectiveSets = 0;
  let failureSets = 0;
  let closeSets = 0;
  let logged = 0;
  let rirTotal = 0;
  for (const set of sets) {
    if (isEffective(set)) effectiveSets++;
    if (set.rir === undefined) continue;
    logged++;
    rirTotal += set.rir;
    if (set.rir === 0) failureSets++;
    if (set.rir <= 2) closeSets++;
  }
  return { effectiveSets, failureSets, closeSets, logged, avgRir: logged ? rirTotal / logged : undefined };
}

function volume(sets: SetEntry[], exercise: Exercise): number {
  return sets.reduce((sum, set) => sum + setVolume(set, exercise), 0);
}

function bestEstimate(sets: SetEntry[], exercise: Exercise, bodyweight: number): number {
  let best = 0;
  for (const set of sets) {
    const load = setLoad(set, exercise, bodyweight);
    if (load !== undefined) best = Math.max(best, e1rm(load, set.reps ?? 0, set.rir));
  }
  return best;
}

const rirScale = [1, 0.9, 0.75, 0.6, 0.45, 0.25];

function proximity(rir: number | undefined): number {
  if (rir === undefined) return 0.6;
  const bounded = Math.min(5, Math.max(0, rir));
  const lower = Math.floor(bounded);
  return rirScale[lower] + (rirScale[Math.ceil(bounded)] - rirScale[lower]) * (bounded - lower);
}

function formatNumber(number: number): string {
  return fmtNum(Math.round(number * 10) / 10);
}

function formatSets(count: number, effective = false): string {
  const noun = count === 1 ? 'serie' : 'series';
  const suffix = effective ? (count === 1 ? ' efectiva' : ' efectivas') : '';
  return `${formatNumber(count)} ${noun}${suffix}`;
}

/** Work sets that had already hit each exercise's main muscle when it started; undefined if the real order is unknown. */
function setsBefore(workout: Workout, exercisesById: Record<string, Exercise>): Map<string, number> | undefined {
  const order = realOrder(workout.exercises);
  if (!order) return undefined;
  const before = new Map<string, number>();
  const done: MuscleVolume = {};
  for (const { exerciseId, sets } of order) {
    const work = sets.filter(counts).length;
    const exercise = exercisesById[exerciseId];
    if (!work || !exercise) continue;
    if (!before.has(exerciseId)) before.set(exerciseId, done[exercise.muscles[0]] ?? 0);
    for (const muscle of exercise.muscles) done[muscle] = (done[muscle] ?? 0) + work;
  }
  return before;
}

const ORDER_SETS = 3; // fewer earlier sets than this barely change the performance

export function sessionResult(w: Workout, all: Workout[], exercisesById: Record<string, Exercise>, profile?: Profile): SessionResult {
  const entries = workByExercise(w);
  const sets = [...entries.values()].flat();
  const workSets = sets.length;
  const { effectiveSets, failureSets, logged, avgRir } = effort(sets);
  const elapsed = Math.max(0, ((w.finishedAt ?? w.startedAt) - w.startedAt) / 60_000);
  const bodyweight = profile?.bodyweight ?? 75;
  const prior = all.filter(other => other.id !== w.id && other.startedAt < w.startedAt &&
    (other.demo === true) === (w.demo === true));
  const records: SessionResult['records'] = [];
  const before = setsBefore(w, exercisesById);
  const orderNotes: string[] = [];
  let tiredSets = 0;
  let volumeKg = 0;
  let comparableVolume = 0;
  let priorVolume = 0;

  for (const [exerciseId, work] of entries) {
    const exercise = exercisesById[exerciseId];
    if (!exercise) continue;
    const history = exerciseHistory(prior, exerciseId);
    const now = before?.get(exerciseId) ?? 0;
    if (now >= ORDER_SETS && isBasic(exercise)) tiredSets += work.length;
    const then = before && history[0] && setsBefore(history[0].workout, exercisesById)?.get(exerciseId);
    if (then !== undefined && Math.abs(now - then) >= ORDER_SETS) {
      const muscle = muscleName(exercise.muscles[0]).toLowerCase();
      orderNotes.push(now > then
        ? `${exercise.name}: hoy con ${formatSets(now)} de ${muscle} antes (la última vez, ${then}). Si moviste menos, puede ser solo por el orden.`
        : `${exercise.name}: hoy más fresco, con ${formatSets(now)} de ${muscle} antes (la última vez, ${then}). Parte de la mejora puede venir de ahí.`);
    }
    if (exercise.mode === 'weight_reps') {
      const currentVolume = volume(work, exercise);
      volumeKg += currentVolume;
      const last = history[0];
      if (last) {
        comparableVolume += currentVolume;
        priorVolume += volume(last.entry.sets.filter(counts), exercise);
      }
    }

    const estimate = bestEstimate(work, exercise, bodyweight);
    if (!estimate) continue;
    const prev = history.reduce((best, { entry }) =>
      Math.max(best, bestEstimate(entry.sets.filter(counts), exercise, bodyweight)), 0);
    if (prev > 0 && estimate > prev) records.push({ exerciseId, name: exercise.name, e1rm: estimate, prev });
  }

  const volumeChangePct = priorVolume > 0 ? (comparableVolume - priorVolume) / priorVolume * 100 : undefined;
  // Under 15 min the pace says nothing (sets logged after the fact), so density stays neutral.
  const density = elapsed >= 15 ? Math.min(workSets * 60 / elapsed / 25, 1) : 0.5;
  // 55 % proximidad (escala de RIR medio), 25 % proporción efectiva, 10 % densidad
  // (tope de 25 series/h) y 10 % cantidad (tope de 20 series). En sesiones de
  // pocas series, la mezcla se atenúa del 50 % al 100 % hasta llegar a 8 series.
  // El orden suma hasta 5 puntos: series de básicos hechas con el músculo ya cansado.
  const intensity = workSets ? Math.min(100, Math.round(100 * (
    0.55 * proximity(avgRir) + 0.25 * effectiveSets / workSets + 0.10 * density + 0.10 * Math.min(workSets / 20, 1)
    + 0.05 * tiredSets / workSets
  ) * (0.5 + 0.5 * Math.min(workSets / 8, 1)))) : 0;
  const intensityLabel = intensity < 35 ? 'Suave' : intensity < 55 ? 'Moderada' : intensity < 72 ? 'Exigente'
    : intensity < 87 ? 'Muy exigente' : 'Brutal';
  const intensityWhy = [
    `${formatSets(effectiveSets, true)} de ${formatSets(workSets)} de trabajo`,
    logged ? `RIR medio de ${formatNumber(avgRir ?? 0)} en ${formatSets(logged)}` : 'Sin RIR registrado',
  ];
  if (failureSets) intensityWhy.push(`${formatSets(failureSets)} al fallo`);
  if (volumeChangePct !== undefined) {
    const percent = formatNumber(Math.abs(volumeChangePct));
    const change = percent === '0' ? 'Mismo volumen en los ejercicios comparables'
      : `${volumeChangePct > 0 ? '+' : '−'}${percent} % de volumen en los ejercicios comparables`;
    intensityWhy.push(change);
  } else if (elapsed >= 15 && workSets) {
    intensityWhy.push(`${formatSets(workSets * 60 / elapsed)} de trabajo por hora`);
  }

  if (tiredSets) intensityWhy.push(`${formatSets(tiredSets)} de básicos con el músculo ya cansado por el orden`);

  let moodNote: string | undefined;
  if (workSets && w.mood === 'mal') {
    moodNote = intensity >= 55 ? 'El día venía cuesta arriba y sacaste una sesión exigente. Date tiempo para recuperar.'
      : 'El día venía cuesta arriba y entrenaste a tu ritmo. Eso también cuenta.';
  } else if (workSets && w.mood === 'prime' && intensityLabel === 'Suave') {
    moodNote = 'Llegaste con energía y entrenaste con margen. Un día suave también suma.';
  } else if (workSets && w.mood === 'chill' && intensity >= 72) {
    moodNote = 'Empezaste con calma y la sesión acabó siendo exigente. Date tiempo para recuperar.';
  }

  return { durationMin: Math.round(elapsed), exercises: entries.size, workSets, effectiveSets, failureSets, avgRir,
    volumeKg, volumeChangePct, records, intensity, intensityLabel, intensityWhy, orderNotes, moodNote };
}

const mainGroups: Muscle[][] = [
  ['pecho'], ['espalda', 'dorsales'], ['hombros'], ['cuadriceps'], ['gluteos'], ['isquiotibiales'],
];
const isolationStandards = new Set([
  'curlBar', 'curlDumbbell', 'tricepsCable', 'lateralDumbbell', 'legExtension', 'legCurl', 'calfBar', 'calfMachine', 'calfSeated',
]);

function isBasic(exercise: Exercise): boolean {
  const standard = standardFor(exercise);
  return standard !== undefined && !isolationStandards.has(standard.key);
}

function shiftWeek(start: number, days: number): number {
  const date = new Date(start);
  return date.setDate(date.getDate() + days);
}

type MuscleVolume = Partial<Record<Muscle, number>>;

function muscleQuality(volume: number, muscle: Muscle, fraction: number): number {
  const { mev, mavLow } = MUSCLE_TARGETS[muscle];
  const adjusted = volume / fraction;
  return adjusted < mev ? 0.8 * adjusted / mev : 0.8 + 0.2 * Math.min((adjusted - mev) / (mavLow - mev), 1);
}

function weeklyBests(workouts: Workout[], exercisesById: Record<string, Exercise>): Map<string, number> {
  const bests = new Map<string, number>();
  for (const workout of workouts) {
    for (const [id, sets] of workByExercise(workout)) {
      const exercise = exercisesById[id];
      if (!exercise || !isBasic(exercise)) continue;
      // El coach semanal no recibe perfil. Usa la misma referencia en ambas semanas.
      const estimate = bestEstimate(sets, exercise, 75);
      if (estimate > (bests.get(id) ?? 0)) bests.set(id, estimate);
    }
  }
  return bests;
}

export function weekCoach(workouts: Workout[], exercisesById: Record<string, Exercise>, start: number, goal?: WeekGoal): WeekCoach {
  const demo = workouts.every(workout => workout.demo === true);
  const completed = workouts.filter(workout => workout.finishedAt !== undefined && (workout.demo === true) === demo);
  const end = shiftWeek(start, 7);
  const current = completed.filter(workout => workout.startedAt >= start && workout.startedAt < end);
  // Days, not sessions: an empty session or a second one the same day doesn't inflate "2/4 días".
  const sessions = new Set(current.filter(w => w.exercises.some(e => e.sets.some(s => s.done && !s.warmup))).map(w => new Date(w.startedAt).toDateString())).size;
  const highlights: string[] = [];
  const improve: string[] = [];
  if (!sessions) return { start, goal, sessions, score: 0, scoreLabel: 'Sin entrenos aún', highlights, improve,
    missedNote: 'Cuando tengas hueco, una sesión a tu ritmo ya cuenta.' };

  const focus = goal?.focus ?? 'musculo';
  const fraction = Math.min(1, sessions / Math.max(1, goal?.days ?? sessions));
  const byMuscle: MuscleVolume = {};
  const direct = new Set<Muscle>();
  const muscleSets: SetEntry[] = [];
  let heavy = 0;
  let repSets = 0;
  let workSets = 0;
  for (const workout of current) {
    for (const [id, sets] of workByExercise(workout)) {
      workSets += sets.length;
      const exercise = exercisesById[id];
      if (!exercise) continue;
      const muscles = [...new Set(exercise.muscles)];
      const primary = muscles[0];
      if (primary && primary !== 'cardio') {
        direct.add(primary);
        muscleSets.push(...sets);
      }
      const effective = sets.filter(isEffective).length;
      muscles.forEach((muscle, index) => {
        byMuscle[muscle] = (byMuscle[muscle] ?? 0) + (index === 0 ? effective : 0.5 * effective);
      });

      if (focus === 'fuerza') {
        const basic = isBasic(exercise);
        for (const { reps, rir } of sets) {
          if (reps === undefined || reps <= 0) continue;
          repSets++;
          if (basic && (reps <= 6 || (rir ?? Infinity) <= 2)) heavy++;
        }
      }
    }
  }

  const { effectiveSets, closeSets, logged } = effort(muscleSets);
  if (effectiveSets) highlights.push(`${formatSets(effectiveSets, true)} esta semana`);
  else if (workSets) highlights.push(`${formatSets(workSets)} de trabajo esta semana`);

  // Músculo: 70 % volumen medio de los músculos trabajados de forma directa
  // (MEV vale 0,8 y MAV bajo vale 1) y 30 % esfuerzo, con RIR 1–3 como referencia.
  // Fuerza: 75 % proporción de series pesadas (tope al 60 %) y 25 % básicos que
  // mejoran su mejor 1RM estimado frente a la semana previa. Sin comparación, pesa solo lo entrenado.
  // Mantener: media de cobertura del 50 % del MEV de los grupos principales.
  // Los objetivos de volumen se escalan por días hechos/previstos, hasta un máximo del 100 %.
  let quality = 0;
  if (focus === 'fuerza') {
    const previousStart = shiftWeek(start, -7);
    const previous = completed.filter(workout => workout.startedAt >= previousStart && workout.startedAt < start);
    const previousBests = weeklyBests(previous, exercisesById);
    const comparable = [...weeklyBests(current, exercisesById)].filter(([id]) => previousBests.has(id));
    const improved = comparable.filter(([id, estimate]) => estimate > (previousBests.get(id) ?? 0));
    const heavyQuality = repSets ? Math.min(heavy / repSets / 0.6, 1) : 0;
    quality = comparable.length ? 0.75 * heavyQuality + 0.25 * improved.length / comparable.length : heavyQuality;
    if (heavy) highlights.push(`${formatSets(heavy)} con carga exigente en ejercicios básicos`);
    if (improved.length) highlights.push(`Subió el 1RM estimado en ${improved.map(([id]) => exercisesById[id].name).join(', ')}`);
    if (heavyQuality < 0.75) improve.push('Incluye alguna serie corta en un básico que domines y deja margen para mantener la técnica.');
    if (comparable.length && !improved.length) improve.push('Repite un básico la próxima semana y registra carga, repeticiones y RIR para seguir su evolución.');
  } else if (focus === 'mantener') {
    const coverage = mainGroups.map(group => Math.max(...group.map(muscle =>
      Math.min((byMuscle[muscle] ?? 0) / (MUSCLE_TARGETS[muscle].mev * 0.5 * fraction), 1),
    )));
    quality = coverage.reduce((sum, value) => sum + value, 0) / coverage.length;
    const covered = coverage.filter(value => value >= 1).length;
    if (covered) highlights.push(`${covered} de ${coverage.length} grupos principales cubiertos al ritmo de tus sesiones`);
    mainGroups.forEach(([muscle], index) => {
      if (coverage[index] < 1) improve.push(`${muscleName(muscle)} se queda corto. Incluye un ejercicio para este grupo en la próxima sesión.`);
    });
  } else if (direct.size) {
    const trained = [...direct];
    const volumeQuality = trained.reduce((sum, muscle) => sum + muscleQuality(byMuscle[muscle] ?? 0, muscle, fraction), 0) / trained.length;
    const effortQuality = muscleSets.reduce((sum, { rir }) => {
      if (rir === undefined) return sum + 0.65;
      if (rir === 0) return sum + 0.85;
      if (rir <= 3) return sum + 1;
      return sum + (rir <= 4 ? 0.6 : 0.25);
    }, 0) / muscleSets.length;
    quality = 0.7 * volumeQuality + 0.3 * effortQuality;
    const best = trained.filter(muscle => (byMuscle[muscle] ?? 0) >= MUSCLE_TARGETS[muscle].mev)
      .sort((a, b) => (byMuscle[b] ?? 0) - (byMuscle[a] ?? 0))[0];
    if (best) highlights.push(`${muscleName(best)} llegó al mínimo de referencia con ${formatSets(byMuscle[best] ?? 0, true)}`);

    const low = trained.filter(muscle => (byMuscle[muscle] ?? 0) < MUSCLE_TARGETS[muscle].mev)
      .sort((a, b) => (byMuscle[a] ?? 0) / MUSCLE_TARGETS[a].mev - (byMuscle[b] ?? 0) / MUSCLE_TARGETS[b].mev);
    for (const muscle of low.slice(0, 3)) {
      const { mev, mavLow } = MUSCLE_TARGETS[muscle];
      improve.push(`${muscleName(muscle)} lleva ${formatSets(byMuscle[muscle] ?? 0, true)}. Si recuperas bien, apunta a ${mev}–${mavLow} por semana.`);
    }
    if (logged && closeSets / logged < 0.25 && effortQuality < 0.8) {
      improve.push(`${closeSets} de ${formatSets(logged)} registradas a RIR ≤ 2. Prueba a dejar 2–3 repeticiones en recámara en las últimas series.`);
    }
  }

  if (!workSets) improve.unshift('Completa y registra alguna serie de trabajo en la próxima sesión.');
  else if (focus === 'musculo' && !direct.size) improve.push('Incluye un ejercicio de fuerza para el grupo muscular que quieras trabajar.');
  const score = Math.round(quality * 100);
  const scoreLabel = score < 40 ? 'Semana ligera' : score < 60 ? 'Correcta' : score < 75 ? 'Buena'
    : score < 90 ? 'Muy buena' : 'Top';
  const missedNote = goal && sessions < goal.days
    ? `${sessions} de ${goal.days} días. Lo que has hecho cuenta. ${improve[0] ?? 'Si tienes hueco, sigue con la siguiente sesión prevista.'}`
    : undefined;
  return { start, goal, sessions, score, scoreLabel, highlights, improve: improve.slice(0, 4), missedNote };
}
