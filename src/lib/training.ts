import { EXERCISES } from '../data/exercises';
import { fmtNum } from './progress';
import type { Method } from './method';
import { norm } from './search';
import { e1rm, loadModeOf, rankFromE1rm } from './strength';
import type {
  BodyWeight, Exercise, ExPref, LoadMode, Mood, Routine, RoutineDay, SetEntry, Workout, WorkoutExercise,
} from './types';

export { loadModeOf };

export function loadLabel(mode: LoadMode): string {
  return mode === 'total' ? 'kg' : `kg/${mode}`;
}

export function loadHint(mode: LoadMode, kg?: number): string | undefined {
  if (mode === 'total') return undefined;
  if (mode === 'mano') return 'Peso de cada mancuerna';
  const hint = 'Pon lo que cargas en cada lado (15 + 15 → apunta 15)';
  return kg === undefined ? hint : `${hint}. ${fmtNum(kg)} kg por lado = ${fmtNum(kg * 2)} kg en total`;
}

export function sidesOf(ex: Exercise | undefined, pref?: ExPref): boolean {
  return pref?.sides ?? !!ex?.uni;
}

type ExerciseKind = 'timed' | 'lateral' | 'isolation' | 'compound' | 'heavy';

// Movement names take precedence over equipment: lateral raises and isolation patterns get shorter
// rests, loaded squats/hinges and big free-weight lifts get longer rests, and other presses/pulls
// count as compounds. For custom names, the primary muscle and number of muscles are the fallback.
function exerciseKind(ex: Exercise | undefined): ExerciseKind {
  if (!ex) return 'compound';
  const primary = ex.muscles[0];
  if (ex.mode === 'duration' || ex.mode === 'distance' || primary === 'cardio') return 'timed';
  if (primary === 'gemelos') return 'isolation';
  const movement = norm(`${ex.id} ${ex.name}`);
  if (/\belevacion(?:es)? (?:lateral(?:es)?|lu)\b/.test(movement) && primary === 'hombros') return 'lateral';
  if (/\b(curl|apertura\w*|cruce|extension\w*|patada\w*|pullover|frances|crunch|encogimientos|pajaros|rotacion|abduccion|aduccion)\b|jalon (?:con )?brazos rectos|face pull|press (?:pallof|jm)|elevacion(?:es)? (?:en y|frontal(?:es)?)/.test(movement)) {
    return 'isolation';
  }
  if (/sentadilla|peso muerto|prensa (?:de piernas|piernas|inclinada|horizontal|vertical)|hip thrust|zancada|buenos dias/.test(movement)) {
    return ex.mode === 'weight_reps' && !ex.uni ? 'heavy' : 'compound';
  }
  if (/\b(press|remo|jalon|dominadas|fondos|flexiones|subida al cajon|swing|cargada|arrancada|thruster|puente de gluteos)\b/.test(movement)) {
    return ex.equipment === 'barra' || (ex.equipment === 'mancuernas' && !ex.uni && /\b(press|remo)\b/.test(movement))
      ? 'heavy' : 'compound';
  }
  if (primary && ['biceps', 'triceps', 'antebrazos', 'abdominales', 'oblicuos', 'aductores', 'abductores'].includes(primary)) {
    return 'isolation';
  }
  return ex.muscles.length > 1 || ex.equipment === 'barra' ? 'compound' : 'isolation';
}

/**
 * Exercises in the order they were really done: supersets stay together, untouched ones go last.
 * undefined when the order is unknown (sessions logged before doneAt existed, demo data).
 */
export function realOrder(exercises: WorkoutExercise[]): WorkoutExercise[] | undefined {
  const at = (e: WorkoutExercise) => (e.sets.some((s) => s.done) ? e.doneAt : Infinity);
  if (exercises.some((e) => at(e) === undefined)) return undefined;
  const blocks: WorkoutExercise[][] = [];
  for (const e of exercises) {
    const block = blocks.at(-1);
    if (e.superset && block?.[0].superset === e.superset) block.push(e);
    else blocks.push([e]);
  }
  const first = (block: WorkoutExercise[]) => Math.min(...block.map((e) => at(e)!));
  return blocks.sort((a, b) => (first(a) === first(b) ? 0 : first(a) - first(b))).flat();
}

const REST_SECONDS: Record<ExerciseKind, number> = {
  timed: 60, lateral: 60, isolation: 75, compound: 120, heavy: 180,
};

export function defaultRest(ex: Exercise | undefined): number {
  return REST_SECONDS[exerciseKind(ex)];
}

export function parseRange(reps?: string): [number, number] | undefined {
  const match = reps?.trim().match(/^(\d+)(?:\s*(?:[-–—]|a)\s*(\d+))?$/i);
  if (!match) return undefined;
  const lo = Number(match[1]);
  const hi = Number(match[2] ?? match[1]);
  return Number.isSafeInteger(lo) && Number.isSafeInteger(hi) && lo > 0 && hi >= lo ? [lo, hi] : undefined;
}

export function defaultRange(ex: Exercise | undefined, method?: Method): [number, number] {
  if (ex?.mode === 'reps' || ex?.mode === 'bodyweight') return [8, 15];
  if (method?.reps) return method.reps;
  const kind = exerciseKind(ex);
  return kind === 'isolation' || kind === 'lateral' ? [10, 15] : [6, 10];
}

export interface ProgressionHint {
  kind: 'subir' | 'reps' | 'mantener' | 'bajar';
  text: string;
  nextKg?: number;
}

const isWorkSet = (set: SetEntry) => set.done === true && !set.warmup;
const roundHalf = (kg: number) => Math.round(kg * 2) / 2;

function loadStep(kg: number, ex: Exercise, mode: LoadMode): number {
  if (mode === 'lado') return 2.5;
  if (ex.equipment === 'mancuernas' || mode === 'mano') return kg < 10 ? 1 : 2;
  if (mode === 'total' && kg >= 60 && (ex.equipment === 'maquina' || ex.equipment === 'polea')) return 5;
  return 2.5;
}

export function progressionHint(
  lastSets: SetEntry[], [lo, hi]: [number, number], ex: Exercise | undefined, mode?: LoadMode, maxRir = 3,
): ProgressionHint | undefined {
  if (ex?.mode !== 'weight_reps' && ex?.mode !== 'bodyweight') return undefined;
  const work = lastSets.filter(isWorkSet);
  if (work.length === 0 || work.some(set => set.reps === undefined)) return undefined;
  const kg = Math.max(...work.map(set => Math.max(set.kg ?? 0, set.kgL ?? 0)));
  if (ex.mode === 'bodyweight' && kg <= 0) return undefined;
  const reps = work.map(set => Math.min(set.reps ?? 0, set.repsL ?? Infinity));

  if (reps.every(value => value >= hi)) {
    const reserves = work.flatMap(({ rir }) => rir === undefined ? [] : [rir]);
    if (reserves.length && reserves.reduce((total, rir) => total + rir, 0) / reserves.length < 1) {
      return { kind: 'mantener', text: `Mismo peso: clava ${hi} reps con 1 en recámara y subes` };
    }
    const nextKg = roundHalf(kg + loadStep(kg, ex, mode ?? loadModeOf(ex)));
    return { kind: 'subir', nextKg, text: `⬆ Sube peso: prueba ${fmtNum(nextKg)} kg y vuelve a ${lo} reps` };
  }
  // Short of the top, but by choice: with that much in reserve every set would have reached it.
  const spare = work.map((set, i) => (set.rir === undefined ? NaN : set.rir + reps[i]));
  if (kg > 0 && spare.every(total => total > hi) && work.every(set => set.rir! > maxRir)) {
    const nextKg = roundHalf(kg + loadStep(kg, ex, mode ?? loadModeOf(ex)));
    return { kind: 'subir', nextKg, text: `⬆ Te sobraban repeticiones: prueba ${fmtNum(nextKg)} kg` };
  }
  if (reps.some(value => value < lo)) {
    return { kind: 'bajar', text: `Te quedaste por debajo de ${lo}: baja un poco o mantén y suma reps` };
  }
  return { kind: 'reps', text: `Mismo peso, busca +1 rep (objetivo ${hi})` };
}

export interface SideBalance {
  weaker: 'izquierda' | 'derecha';
  diffPct: number;
}

export function sideBalance(sets: SetEntry[]): SideBalance | undefined {
  let left = 0;
  let right = 0;
  for (const set of sets) {
    if (!isWorkSet(set) || set.repsL === undefined || set.reps === undefined) continue;
    const kg = set.kg ?? 1; // Reps alone are the comparable measure for unweighted sets.
    left += (set.kgL ?? kg) * set.repsL;
    right += kg * set.reps;
  }
  const max = Math.max(left, right);
  if (max === 0) return undefined;
  const diffPct = Math.abs(left - right) / max * 100;
  if (diffPct < 5) return undefined;
  return { weaker: left < right ? 'izquierda' : 'derecha', diffPct: Math.round(diffPct) };
}

export interface SimOptions {
  routine?: Routine;
  exercises: Record<string, Exercise>;
  now: number;
  weeks?: number;
  sex: 'hombre' | 'mujer';
  bodyweight: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MOODS: Mood[] = ['mal', 'chill', 'prime'];

const TEMPLATE: RoutineDay[] = [
  {
    id: 'torso-a', name: 'Torso A', muscles: ['pecho', 'espalda', 'hombros'],
    exercises: [
      { exerciseId: 'press-banca-barra', sets: 3, reps: '6-8' },
      { exerciseId: 'remo-inclinado-barra', sets: 3, reps: '8-10' },
      { exerciseId: 'press-hombros-sentado-mancuernas', sets: 3, reps: '8-10' },
      { exerciseId: 'jalon-al-pecho-polea', sets: 3, reps: '8-12' },
      { exerciseId: 'curl-biceps-barra-z', sets: 3, reps: '10-12' },
    ],
  },
  {
    id: 'pierna', name: 'Pierna', muscles: ['cuadriceps', 'gluteos', 'isquiotibiales'],
    exercises: [
      { exerciseId: 'sentadilla-trasera-barra', sets: 3, reps: '6-8' },
      { exerciseId: 'peso-muerto-rumano-barra', sets: 3, reps: '8-10' },
      { exerciseId: 'prensa-inclinada-a-45-grados', sets: 3, reps: '10-12' },
      { exerciseId: 'curl-femoral-tumbado-maquina', sets: 3, reps: '10-15' },
      { exerciseId: 'plancha-abdominal', sets: 3 },
      { exerciseId: 'saltos-cortos-tobillo', sets: 2, reps: '12-15' },
      { exerciseId: 'bicicleta-estatica', sets: 1 },
    ],
  },
  {
    id: 'torso-b', name: 'Torso B', muscles: ['pecho', 'dorsales', 'hombros'],
    exercises: [
      { exerciseId: 'press-banca-inclinado-mancuernas', sets: 3, reps: '8-10' },
      { exerciseId: 'dominadas-asistidas-maquina', sets: 3, reps: '8-10' },
      { exerciseId: 'fondos-paralelas', sets: 3, reps: '8-10' },
      { exerciseId: 'remo-mancuerna-a-una-mano', sets: 3, reps: '8-10' },
      { exerciseId: 'elevaciones-laterales-mancuernas', sets: 3, reps: '12-15' },
      { exerciseId: 'extension-triceps-polea-cuerda', sets: 3, reps: '10-12' },
    ],
  },
];

const CATALOG = Object.fromEntries(EXERCISES.map(ex => [ex.id, ex]));

function seededRandom(now: number): () => number {
  // Mix both halves of the millisecond timestamp before advancing a 32-bit LCG.
  let seed = (now ^ Math.floor(now / 0x100000000)) >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function middleTierEstimate(ex: Exercise, profile: SimOptions): number | undefined {
  let rank = rankFromE1rm(ex, 0, profile);
  // The third threshold is the p50 estimate in strength.ts (the start of Oro).
  while (rank?.next && rank.next.tier < 3) {
    rank = rankFromE1rm(ex, rank.next.e1rm, profile);
  }
  return rank?.next?.e1rm;
}

const LOAD_GUESSES: Record<Exercise['equipment'], [isolation: number, compound: number]> = {
  barra: [22.5, 50],
  mancuernas: [8, 18],
  maquina: [25, 50],
  polea: [17.5, 35],
  kettlebell: [8, 16],
  bandas: [7.5, 15],
  peso_corporal: [5, 10],
  otro: [10, 20],
};

function startingKg(ex: Exercise, reps: number, o: SimOptions): number | undefined {
  if (ex.mode !== 'weight_reps' && ex.mode !== 'assisted') return undefined;
  const estimate = middleTierEstimate(ex, o);
  const repFactor = e1rm(1, reps, 2);
  if (ex.mode === 'assisted') {
    const effectiveLoad = estimate === undefined ? o.bodyweight * 0.6 : estimate / repFactor;
    return roundHalf(Math.max(5, o.bodyweight - effectiveLoad));
  }

  const kind = exerciseKind(ex);
  const guesses = LOAD_GUESSES[ex.equipment];
  const base = kind === 'isolation' || kind === 'lateral' ? guesses[0] : guesses[1];
  const lowerBody = ex.muscles.some(muscle => muscle === 'cuadriceps' || muscle === 'gluteos' || muscle === 'isquiotibiales');
  const fallback = base * (lowerBody ? 1.3 : 1) * (o.bodyweight / 75) * (o.sex === 'mujer' ? 0.55 : 1);
  const load = estimate === undefined ? fallback : estimate / repFactor;
  return Math.max(1, roundHalf(loadModeOf(ex) === 'lado' ? load / 2 : load));
}

type Lift = { target: number; kg?: number };

function simulatedSet(
  ex: Exercise, kg: number | undefined, reps: number, hi: number, rir: number,
  id: string, week: number, random: () => number,
): SetEntry {
  if (ex.mode === 'duration') {
    const base = ex.muscles[0] === 'cardio' ? 360 : 30;
    return { id, seconds: base + week * 5 + Math.floor(random() * 15), done: true };
  }
  if (ex.mode === 'distance') {
    const seconds = 300 + week * 15 + Math.floor(random() * 30);
    const pace = ex.id.startsWith('bicicleta') ? 5 : ex.id.startsWith('caminata') ? 1.4 : 2.5;
    const cardio = ex.muscles[0] === 'cardio' && !/trineo|ida-y-vuelta/.test(ex.id);
    const meters = cardio ? Math.round(seconds * pace / 10) * 10 : 25 + week * 5;
    return { id, meters, seconds: cardio ? seconds : Math.round(meters / 0.7), done: true };
  }

  const set: SetEntry = { id, reps, rir, done: true };
  if (kg !== undefined) set.kg = kg;
  if (ex.uni) {
    set.reps = Math.min(hi, reps + 1);
    set.repsL = reps;
    if (kg !== undefined) set.kgL = kg;
  }
  return set;
}

function advanceLift(ex: Exercise, lift: Lift, lo: number, hi: number, bodyweight: number, sex: SimOptions['sex']): void {
  if (lift.target < hi) {
    lift.target++;
    return;
  }
  const kg = lift.kg ?? 0;
  if (ex.mode === 'assisted' && kg > 2.5) {
    lift.kg = Math.max(2.5, kg - 2.5);
  } else if (ex.mode === 'weight_reps') {
    lift.kg = roundHalf(kg + loadStep(kg, ex, loadModeOf(ex)));
  } else if (ex.mode === 'bodyweight' && sex === 'hombre' && hi >= 8 && /^(fondos-paralelas|dominadas-(?:pronas|supinas|agarre-neutro))/.test(ex.id) && kg < bodyweight * 0.15) {
    lift.kg = kg + 2.5;
  } else {
    return;
  }
  lift.target = lo;
}

export function simulateWeeks(o: SimOptions): { workouts: Workout[]; bodyweights: BodyWeight[] } {
  const weeks = Math.max(0, Math.floor(o.weeks ?? 4));
  const random = seededRandom(o.now);
  const routine = o.routine?.days.length ? o.routine : undefined;
  // Unassisted dips at bodyweight are already elite for most women: the default template uses the machine.
  const days = routine?.days ?? (o.sex === 'mujer'
    ? TEMPLATE.map(d => ({ ...d, exercises: d.exercises.map(e => e.exerciseId === 'fondos-paralelas' ? { ...e, exerciseId: 'fondos-asistidos-maquina' } : e) }))
    : TEMPLATE);
  const sessionsPerWeek = Math.min(5, Math.max(3, days.length));
  const missedWeek = Math.min(1, weeks - 1);
  const missedSlot = Math.floor(random() * (sessionsPerWeek - 1));
  const lifts = new Map<string, Lift>();
  const workouts: Workout[] = [];

  for (let week = 0; week < weeks; week++) {
    for (let slot = 0; slot < sessionsPerWeek; slot++) {
      const session = week * sessionsPerWeek + slot;
      if (week === missedWeek && slot === missedSlot) continue;
      const day = days[session % days.length];
      const id = `sim-${o.now}-${session}`;
      const daysAgo = (weeks - week - 1) * 7 + Math.round((sessionsPerWeek - slot - 1) * 7 / sessionsPerWeek);
      const finishedAt = o.now - daysAgo * DAY;
      const startedAt = finishedAt - (50 + Math.floor(random() * 31)) * MINUTE;
      const mood = MOODS[Math.floor(random() * MOODS.length)];
      const workout: Workout = { id, name: day.name, muscles: day.muscles?.slice(), startedAt, finishedAt, mood, exercises: [] };
      if (routine) {
        workout.routineId = routine.id;
        workout.dayId = day.id;
      }

      let warmedUp = false;
      for (const item of day.exercises) {
        const ex = o.exercises[item.exerciseId] ?? CATALOG[item.exerciseId];
        if (!ex || item.sets < 1) continue;
        const [lo, hi] = parseRange(item.reps) ?? defaultRange(ex);
        const key = `${ex.id}:${lo}-${hi}`;
        const target = Math.max(lo, hi - 2);
        const lift = lifts.get(key) ?? { target, kg: startingKg(ex, target, o) };
        const entryId = `${id}-${workout.exercises.length}`;
        const sets: SetEntry[] = [];
        const kind = exerciseKind(ex);
        if (!warmedUp && (kind === 'compound' || kind === 'heavy')) {
          let kg = lift.kg;
          if (kg !== undefined) {
            kg = ex.mode === 'assisted' ? Math.min(o.bodyweight, kg + 5) : roundHalf(kg * 0.55);
          }
          sets.push({
            ...simulatedSet(ex, kg, Math.min(8, lo), hi, 4, `${entryId}-w`, week, random),
            warmup: true,
          });
          warmedUp = true;
        }

        for (let set = 0; set < item.sets; set++) {
          const lastSet = set === item.sets - 1;
          const reps = Math.max(lo, lift.target - (lastSet && lift.target < hi ? 1 : 0));
          const rir = item.sets === 1 ? 1 : Math.round(2 * (1 - set / (item.sets - 1)));
          sets.push(simulatedSet(ex, lift.kg, reps, hi, rir, `${entryId}-${set}`, week, random));
        }
        workout.exercises.push({
          id: entryId, exerciseId: ex.id, planned: { sets: item.sets, reps: item.reps }, sets,
        });
        advanceLift(ex, lift, lo, hi, o.bodyweight, o.sex);
        lifts.set(key, lift);
      }
      workouts.push(workout);
    }
  }

  const trend = (random() < 0.5 ? -1 : 1) * (0.1 + random() * 0.2);
  const bodyweights = Array.from({ length: weeks * 2 }, (_, index) => {
    const weeksAgo = (weeks * 2 - index - 1) / 2;
    const kg = weeksAgo === 0 ? o.bodyweight : Math.round((o.bodyweight - weeksAgo * trend) * 10) / 10;
    return { t: o.now - weeksAgo * 7 * DAY, kg };
  });
  return { workouts: workouts.reverse(), bodyweights };
}
