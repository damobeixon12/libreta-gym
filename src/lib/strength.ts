import type { Exercise, ExPref, LoadMode, Muscle, SetEntry, Workout } from './types';

export const TIERS = [
  { name: 'Hierro', color: '#8A8F98' }, { name: 'Bronce', color: '#B87333' }, { name: 'Plata', color: '#C7D0D8' },
  { name: 'Oro', color: '#F2C14E' }, { name: 'Platino', color: '#4FD1C5' }, { name: 'Diamante', color: '#5B9BFF' },
  { name: 'Inmortal', color: '#E5484D' }, { name: 'Nova', color: '#A66BFF' }, { name: 'Top 1%', color: '#FFD60A' },
] as const;

export interface Profile { bodyweight: number; sex: 'hombre' | 'mujer' }

type Thresholds = readonly [number, number, number, number, number, number, number, number];
interface Standard {
  label: string;
  id: RegExp;
  equipment: Exercise['equipment'];
  mode?: 'bodyweight';
  hombre: Thresholds;
  mujer: Thresholds;
}

// Multiplicadores del peso corporal para Bronce a Top 1% (p10, p25, p50, p65,
// p80, p90, p96 y p99 orientativos). Hierro es el rango inicial.
// Las cargas con mancuernas son siempre por mano. Las máquinas son referencias
// orientativas: la resistencia real depende de la palanca y las poleas de cada modelo.
// Banca, sentadilla y press de hombros femenino se contrastan con las tablas
// por peso corporal de Strength Level. Los umbrales de la app son estimaciones,
// incluidas las categorías que quedan por encima de Élite (p95).
const STANDARDS: Record<string, Standard> = {
  benchBar: {
    label: 'Press banca con barra', equipment: 'barra', id: /^press-banca-(?:barra(?:-pausa)?|declinado-barra|agarre-cerrado)$/,
    hombre: [0.50, 0.72, 1.00, 1.18, 1.38, 1.58, 1.78, 2.00], mujer: [0.36, 0.50, 0.60, 0.92, 1.10, 1.31, 1.51, 1.72],
  },
  inclineBar: {
    label: 'Press inclinado con barra', equipment: 'barra', id: /^press-banca-inclinado-barra$/,
    hombre: [0.42, 0.62, 0.88, 1.04, 1.22, 1.40, 1.58, 1.78], mujer: [0.23, 0.35, 0.52, 0.63, 0.75, 0.87, 0.99, 1.14],
  },
  benchDumbbell: {
    label: 'Press con mancuernas (por mano)', equipment: 'mancuernas', id: /^press-banca-(?:declinado-)?mancuernas$/,
    hombre: [0.24, 0.35, 0.50, 0.59, 0.69, 0.79, 0.88, 0.99], mujer: [0.14, 0.20, 0.29, 0.35, 0.42, 0.48, 0.55, 0.63],
  },
  inclineDumbbell: {
    label: 'Press inclinado con mancuernas (por mano)', equipment: 'mancuernas', id: /^press-banca-inclinado-mancuernas$/,
    hombre: [0.22, 0.33, 0.46, 0.55, 0.65, 0.74, 0.83, 0.94], mujer: [0.12, 0.18, 0.27, 0.33, 0.39, 0.45, 0.52, 0.60],
  },
  chestMachine: {
    label: 'Press de pecho en máquina', equipment: 'maquina', id: /^press-pecho-(?:inclinado-)?maquina(?:-discos)?$/,
    hombre: [0.42, 0.65, 0.92, 1.12, 1.32, 1.52, 1.77, 2.02], mujer: [0.24, 0.38, 0.55, 0.68, 0.80, 0.94, 1.11, 1.29],
  },
  benchSmith: {
    label: 'Press de banca en multipower', equipment: 'maquina', id: /^press-banca-(?:inclinado-)?multipower$/,
    hombre: [0.43, 0.65, 0.93, 1.10, 1.30, 1.50, 1.71, 1.93], mujer: [0.24, 0.37, 0.55, 0.66, 0.79, 0.92, 1.07, 1.23],
  },
  overheadBar: {
    label: 'Press militar con barra', equipment: 'barra', id: /^press-(?:militar|hombros-sentado)-barra$/,
    hombre: [0.30, 0.43, 0.62, 0.73, 0.86, 0.98, 1.11, 1.26], mujer: [0.17, 0.24, 0.35, 0.42, 0.50, 0.58, 0.68, 0.79],
  },
  overheadDumbbell: {
    label: 'Press de hombros con mancuernas (por mano)', equipment: 'mancuernas', id: /^press-(?:hombros-(?:sentado|pie)-mancuernas|arnold)$/,
    hombre: [0.17, 0.26, 0.37, 0.45, 0.53, 0.61, 0.70, 0.80], mujer: [0.13, 0.19, 0.26, 0.31, 0.35, 0.42, 0.48, 0.60],
  },
  overheadMachine: {
    label: 'Press de hombros en máquina', equipment: 'maquina', id: /^press-hombros-(?:maquina(?:-discos)?|multipower)$/,
    hombre: [0.30, 0.46, 0.66, 0.80, 0.95, 1.10, 1.26, 1.44], mujer: [0.17, 0.26, 0.38, 0.47, 0.56, 0.66, 0.78, 0.91],
  },
  squat: {
    label: 'Sentadilla trasera con barra', equipment: 'barra', id: /^sentadilla-(?:trasera-barra|a-cajon-barra|barra-seguridad)$/,
    hombre: [0.65, 0.92, 1.25, 1.48, 1.73, 1.98, 2.24, 2.53], mujer: [0.62, 0.88, 1.20, 1.42, 1.65, 1.94, 2.22, 2.50],
  },
  frontSquat: {
    label: 'Sentadilla frontal con barra', equipment: 'barra', id: /^sentadilla-(?:frontal|zercher)-barra$/,
    hombre: [0.52, 0.75, 1.04, 1.24, 1.46, 1.68, 1.90, 2.15], mujer: [0.37, 0.54, 0.75, 0.90, 1.06, 1.23, 1.41, 1.60],
  },
  deadlift: {
    label: 'Peso muerto con barra', equipment: 'barra', id: /^peso-muerto-(?:convencional-barra|sumo-barra|barra-hexagonal)$/,
    hombre: [0.79, 1.08, 1.47, 1.73, 2.01, 2.29, 2.57, 2.87], mujer: [0.56, 0.78, 1.07, 1.27, 1.49, 1.70, 1.92, 2.15],
  },
  romanianDeadlift: {
    label: 'Peso muerto rumano con barra', equipment: 'barra', id: /^peso-muerto-(?:rumano|piernas-rigidas)-barra$/,
    hombre: [0.58, 0.84, 1.16, 1.37, 1.62, 1.86, 2.10, 2.36], mujer: [0.42, 0.60, 0.84, 1.00, 1.19, 1.37, 1.56, 1.77],
  },
  legPress: {
    label: 'Prensa inclinada', equipment: 'maquina', id: /^prensa-inclinada(?:-|$)/,
    hombre: [0.98, 1.48, 2.20, 2.72, 3.25, 3.81, 4.38, 5.00], mujer: [0.70, 1.06, 1.60, 1.99, 2.39, 2.82, 3.26, 3.75],
  },
  horizontalLegPress: {
    label: 'Prensa horizontal', equipment: 'maquina', id: /^prensa-horizontal(?:-|$)/,
    hombre: [0.68, 1.04, 1.55, 1.90, 2.27, 2.65, 3.05, 3.50], mujer: [0.48, 0.75, 1.12, 1.39, 1.66, 1.95, 2.26, 2.62],
  },
  hipThrust: {
    label: 'Hip thrust con barra', equipment: 'barra', id: /^hip-thrust-barra$/,
    hombre: [0.72, 1.10, 1.60, 1.93, 2.30, 2.68, 3.08, 3.53], mujer: [0.52, 0.80, 1.17, 1.42, 1.70, 1.99, 2.30, 2.65],
  },
  hipThrustMachine: {
    label: 'Hip thrust en máquina', equipment: 'maquina', id: /^hip-thrust-(?:maquina|multipower)$/,
    hombre: [0.64, 0.98, 1.44, 1.75, 2.09, 2.44, 2.83, 3.25], mujer: [0.46, 0.71, 1.05, 1.29, 1.54, 1.81, 2.11, 2.44],
  },
  rowBar: {
    label: 'Remo con barra', equipment: 'barra', id: /^remo-(?:inclinado-barra|pendlay|barra-(?:tumbado-banco-alto|agarre-supino))$/,
    hombre: [0.45, 0.65, 0.91, 1.08, 1.26, 1.45, 1.64, 1.85], mujer: [0.25, 0.37, 0.53, 0.64, 0.76, 0.88, 1.02, 1.17],
  },
  rowDumbbell: {
    label: 'Remo con mancuerna (por mano)', equipment: 'mancuernas', id: /^remo-(?:mancuerna-a-una-mano|mancuernas-(?:pecho-apoyado|codos-abiertos))$/,
    hombre: [0.23, 0.34, 0.47, 0.56, 0.66, 0.76, 0.87, 0.99], mujer: [0.13, 0.19, 0.27, 0.33, 0.39, 0.46, 0.54, 0.63],
  },
  rowMachine: {
    label: 'Remo en máquina', equipment: 'maquina', id: /^remo-(?:horizontal-maquina-apoyo-pecho|sentado-maquina-discos|maquina-codos-pegados|barra-t-(?:apoyo-pecho|maquina)(?:-agarre-(?:ancho|estrecho))?|(?:alto|bajo)-maquina-palanca)$/,
    hombre: [0.42, 0.64, 0.92, 1.10, 1.31, 1.53, 1.76, 2.01], mujer: [0.24, 0.37, 0.54, 0.65, 0.78, 0.92, 1.07, 1.24],
  },
  rowCable: {
    label: 'Remo sentado en polea', equipment: 'polea', id: /^remo-sentado-polea(?:-|$)/,
    hombre: [0.40, 0.61, 0.86, 1.03, 1.22, 1.42, 1.63, 1.86], mujer: [0.23, 0.35, 0.50, 0.61, 0.73, 0.86, 1.00, 1.16],
  },
  pulldown: {
    label: 'Jalón al pecho en polea', equipment: 'polea', id: /^jalon-al-pecho(?:-|$)/,
    hombre: [0.40, 0.58, 0.80, 0.96, 1.12, 1.30, 1.49, 1.70], mujer: [0.23, 0.34, 0.47, 0.57, 0.68, 0.80, 0.93, 1.07],
  },
  pulldownMachine: {
    label: 'Jalón en máquina', equipment: 'maquina', id: /^jalon-maquina(?:-|$)/,
    hombre: [0.42, 0.62, 0.87, 1.04, 1.23, 1.43, 1.63, 1.86], mujer: [0.24, 0.36, 0.51, 0.62, 0.74, 0.87, 1.00, 1.16],
  },
  pullup: {
    label: 'Dominadas', equipment: 'peso_corporal', mode: 'bodyweight', id: /^dominadas-(?:pronas|supinas|agarre-neutro|pecho-a-barra)$/,
    hombre: [0.76, 0.95, 1.15, 1.27, 1.42, 1.57, 1.74, 1.93], mujer: [0.43, 0.55, 0.70, 0.78, 0.89, 0.99, 1.11, 1.25],
  },
  dip: {
    label: 'Fondos en paralelas', equipment: 'peso_corporal', mode: 'bodyweight', id: /^fondos-paralelas(?:-|$)/,
    hombre: [0.78, 0.99, 1.21, 1.37, 1.53, 1.71, 1.90, 2.13], mujer: [0.44, 0.57, 0.73, 0.83, 0.95, 1.08, 1.21, 1.37],
  },
  pushup: {
    label: 'Flexiones', equipment: 'peso_corporal', mode: 'bodyweight', id: /^flexiones(?:-deficit|-diamante)?$/,
    hombre: [0.53, 0.64, 0.75, 0.83, 0.92, 1.04, 1.17, 1.32], mujer: [0.31, 0.38, 0.45, 0.51, 0.57, 0.65, 0.74, 0.85],
  },
  curlBar: {
    label: 'Curl de bíceps con barra', equipment: 'barra', id: /^curl-(?:biceps-barra-(?:recta|z)|predicador-barra-z|arrastre-barra)$/,
    hombre: [0.21, 0.32, 0.46, 0.55, 0.65, 0.75, 0.86, 0.98], mujer: [0.12, 0.18, 0.26, 0.32, 0.38, 0.45, 0.53, 0.62],
  },
  curlDumbbell: {
    label: 'Curl con mancuerna (por mano)', equipment: 'mancuernas', id: /^curl-(?:biceps-(?:alterno-mancuernas|banco-inclinado)|concentrado-mancuerna|(?:martillo|arana)-mancuernas)$/,
    hombre: [0.10, 0.15, 0.22, 0.27, 0.32, 0.38, 0.44, 0.51], mujer: [0.06, 0.09, 0.13, 0.16, 0.19, 0.23, 0.27, 0.32],
  },
  tricepsCable: {
    label: 'Extensión de tríceps en polea', equipment: 'polea', id: /^extension-triceps-(?:polea-(?:barra|cuerda)|por-encima-cabeza-polea)$/,
    hombre: [0.18, 0.28, 0.40, 0.49, 0.59, 0.70, 0.82, 0.96], mujer: [0.10, 0.16, 0.23, 0.29, 0.35, 0.42, 0.50, 0.60],
  },
  lateralDumbbell: {
    label: 'Elevaciones laterales (por mano)', equipment: 'mancuernas', id: /^elevaciones-laterales-(?:sentado-)?mancuernas$/,
    hombre: [0.05, 0.09, 0.14, 0.17, 0.21, 0.25, 0.30, 0.36], mujer: [0.03, 0.05, 0.08, 0.10, 0.13, 0.15, 0.19, 0.23],
  },
  legExtension: {
    label: 'Extensión de cuádriceps en máquina', equipment: 'maquina', id: /^extension-cuadriceps-(?:reclinado-)?maquina$/,
    hombre: [0.35, 0.53, 0.76, 0.92, 1.10, 1.28, 1.48, 1.72], mujer: [0.25, 0.38, 0.55, 0.67, 0.81, 0.95, 1.10, 1.28],
  },
  legCurl: {
    label: 'Curl femoral en máquina', equipment: 'maquina', id: /^curl-femoral-(?:tumbado|sentado)-maquina$/,
    hombre: [0.25, 0.39, 0.56, 0.67, 0.80, 0.94, 1.08, 1.25], mujer: [0.18, 0.28, 0.40, 0.49, 0.59, 0.69, 0.80, 0.93],
  },
  calfBar: {
    label: 'Elevaciones de gemelos con barra', equipment: 'barra', id: /^elevaciones-talones-pie-barra$/,
    hombre: [0.49, 0.74, 1.05, 1.28, 1.52, 1.78, 2.06, 2.38], mujer: [0.35, 0.53, 0.76, 0.93, 1.12, 1.31, 1.53, 1.78],
  },
  calfMachine: {
    label: 'Elevaciones de gemelos de pie en máquina', equipment: 'maquina', id: /^elevaciones-talones-(?:pie-maquina|multipower|maquina-tipo-burro)$/,
    hombre: [0.50, 0.76, 1.09, 1.33, 1.59, 1.86, 2.15, 2.47], mujer: [0.36, 0.54, 0.79, 0.97, 1.16, 1.37, 1.60, 1.85],
  },
  calfSeated: {
    label: 'Elevaciones de gemelos sentado en máquina', equipment: 'maquina', id: /^elevaciones-talones-sentado-maquina$/,
    hombre: [0.28, 0.44, 0.65, 0.79, 0.95, 1.12, 1.30, 1.50], mujer: [0.20, 0.31, 0.47, 0.57, 0.70, 0.82, 0.96, 1.12],
  },
};

export function standardFor(ex: Exercise): { key: string; label: string; perHand: boolean } | undefined {
  let key: string | undefined;
  if (ex.mode === 'assisted' && (ex.equipment === 'maquina' || ex.equipment === 'bandas')) {
    if (/^dominadas-(?:supinas-)?asistidas-/.test(ex.id)) key = 'pullup';
    if (/^fondos-asistidos-/.test(ex.id)) key = 'dip';
  } else {
    key = Object.keys(STANDARDS).find(candidate => {
      const standard = STANDARDS[candidate];
      return standard.equipment === ex.equipment && (standard.mode ?? 'weight_reps') === ex.mode && standard.id.test(ex.id);
    });
  }
  if (key === undefined) return undefined;
  return { key, label: STANDARDS[key].label, perHand: ex.equipment === 'mancuernas' };
}

const MAX_REPS_WITH_RIR = 15;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const RANK_DAYS = 120;
export const REPORT_BODYWEIGHT = 75;

export function e1rm(load: number, reps: number, rir?: number): number {
  const reserve = rir ?? 0;
  if (!Number.isFinite(load) || load <= 0 || !Number.isFinite(reps) || reps < 1 ||
    !Number.isFinite(reserve) || reserve < 0) return 0;
  const total = Math.min(reps + reserve, MAX_REPS_WITH_RIR);
  return total === 1 ? load : load * (1 + total / 30);
}

/** What the kg of an exercise mean. Exercises from the store's map already carry the user's preference in `load`. */
export function loadModeOf(ex: Exercise | undefined, pref?: ExPref): LoadMode {
  return pref?.load ?? ex?.load ?? (ex?.equipment === 'mancuernas' ? 'mano' : 'total');
}

/** Kilos moved in a set: both sides of the machine, both dumbbells, and left + right when logged per side. */
export function setVolume(s: SetEntry, ex?: Exercise): number {
  const kg = s.kg ?? 0;
  const sided = s.repsL !== undefined;
  const moved = kg * (s.reps ?? 0) + (sided ? (s.kgL ?? kg) * s.repsL! : 0);
  const load = loadModeOf(ex);
  // Logged per side, each side is already one dumbbell; «…-mancuernas» (lunges) hold two on every rep.
  const twice = load === 'lado' ? !sided : load === 'mano' && (!sided || /-mancuernas$/.test(ex?.id ?? ''));
  return moved * (twice ? 2 : 1);
}

export function setLoad(s: SetEntry, ex: Exercise, bodyweight: number): number | undefined {
  const kg = ex.mode === 'bodyweight' ? s.kg ?? 0 : s.kg;
  if (kg === undefined || !Number.isFinite(kg) || kg < 0) return undefined;
  if (ex.mode === 'weight_reps') {
    // Los rangos comparan las mancuernas por mano y todo lo demás con el peso total.
    const load = loadModeOf(ex);
    if (ex.equipment !== 'mancuernas') return load === 'total' ? kg : kg * 2;
    if (load === 'lado') return kg;
    return load === 'total' && !ex.uni && standardFor(ex) ? kg / 2 : kg;
  }
  if (!Number.isFinite(bodyweight) || bodyweight <= 0) return undefined;
  if (ex.mode === 'bodyweight') return bodyweight * (/^flexiones(?:-|$)/.test(ex.id) ? 0.65 : 1) + kg;
  if (ex.mode === 'assisted' && kg <= bodyweight) return bodyweight - kg;
  return undefined;
}

export interface RankInfo {
  tier: number;
  e1rm: number;
  ratio: number;
  standard: string;
  next?: { tier: number; e1rm: number; kgMore: number };
}

export function rankFromE1rm(ex: Exercise, e1rmKg: number, profile: Profile): RankInfo | undefined {
  const { bodyweight, sex } = profile;
  if (!Number.isFinite(bodyweight) || bodyweight <= 0 || !Number.isFinite(e1rmKg) || e1rmKg < 0) return undefined;
  const standard = standardFor(ex);
  if (!standard) return undefined;

  const thresholds = STANDARDS[standard.key][sex];
  const tier = thresholds.findIndex(threshold => e1rmKg < threshold * bodyweight);
  const info: RankInfo = { tier: tier < 0 ? TIERS.length - 1 : tier, e1rm: e1rmKg, ratio: e1rmKg / bodyweight, standard: standard.label };
  if (tier >= 0) {
    const target = thresholds[tier] * bodyweight;
    const kgMore = Math.max(0.5, Math.round((target - e1rmKg) * 2) / 2);
    info.next = { tier: tier + 1, e1rm: target, kgMore };
  }
  return info;
}

// Mismo grupo que progress.ts: el historial preserva una muestra si toda la entrada es demo.
function windowWorkouts(workouts: Workout[], from: number, to: number): Workout[] {
  const demo = workouts.every(workout => workout.demo === true);
  return workouts.filter(workout => (workout.demo === true) === demo && workout.finishedAt !== undefined &&
    workout.startedAt >= from && workout.startedAt <= to);
}

function counts(set: SetEntry): boolean {
  return set.done === true && !set.warmup;
}

export function bestEstimate(sets: SetEntry[], ex: Exercise, bodyweight: number): number {
  let best = 0;
  for (const set of sets) {
    if (!counts(set) || set.reps === undefined) continue;
    const load = setLoad(set, ex, bodyweight);
    if (load !== undefined) best = Math.max(best, e1rm(load, set.reps, set.rir));
  }
  return best;
}

export function exerciseRank(workouts: Workout[], ex: Exercise, profile: Profile, now = Date.now(), days = RANK_DAYS): RankInfo | undefined {
  let best = 0;
  for (const workout of windowWorkouts(workouts, now - days * DAY_MS, now)) {
    for (const entry of workout.exercises) {
      if (entry.exerciseId === ex.id) best = Math.max(best, bestEstimate(entry.sets, ex, profile.bodyweight));
    }
  }
  return best > 0 ? rankFromE1rm(ex, best, profile) : undefined;
}

function fmtNum(n: number): string {
  return String(n).replace('.', ',');
}

export function nextRankText(info: RankInfo, best?: { load: number; reps: number; rir?: number }): string {
  if (!info.next) return 'Rango máximo alcanzado';
  const { e1rm: target, kgMore, tier } = info.next;
  const text = `Te ${kgMore === 1 ? 'falta' : 'faltan'} ${fmtNum(kgMore)} kg de 1RM estimado para ${TIERS[tier].name}`;
  if (!best || !e1rm(best.load, best.reps, best.rir) || target <= best.load) return text;

  // Epley tiene un caso especial en 1 repetición y se satura en 15 con el RIR incluido.
  if (target > e1rm(best.load, MAX_REPS_WITH_RIR)) return text;
  const required = Math.max(2, Math.ceil(30 * (target / best.load - 1) - 1e-10));
  const extra = Math.ceil(required - (best.rir ?? 0) - best.reps);
  return extra > 0 ? `${text}: ≈ ${extra} ${extra === 1 ? 'rep' : 'reps'} más con ${fmtNum(best.load)} kg` : text;
}

export function muscleRanks(workouts: Workout[], exercisesById: Record<string, Exercise>, profile: Profile, now = Date.now()): Partial<Record<Muscle, number>> {
  const bestByExercise = new Map<string, number>();
  for (const workout of windowWorkouts(workouts, now - RANK_DAYS * DAY_MS, now)) {
    for (const entry of workout.exercises) {
      const ex = exercisesById[entry.exerciseId];
      if (!ex?.muscles[0]) continue;
      const best = bestEstimate(entry.sets, ex, profile.bodyweight);
      if (best > (bestByExercise.get(ex.id) ?? 0)) bestByExercise.set(ex.id, best);
    }
  }

  const ranks: Partial<Record<Muscle, number>> = {};
  for (const [id, best] of bestByExercise) {
    const ex = exercisesById[id];
    const rank = rankFromE1rm(ex, best, profile);
    const muscle = ex.muscles[0];
    if (rank && muscle) ranks[muscle] = Math.max(ranks[muscle] ?? 0, rank.tier);
  }
  return ranks;
}

export interface ExerciseTrend {
  exerciseId: string; name: string; sessions: number;
  e1rmStart: number; e1rmEnd: number;
  changePct: number;
  perWeekPct: number;
  effectiveSetsPerWeek: number;
}

export interface MuscleVolume {
  muscle: Muscle;
  effectiveSets: number;
  mev: number; mavLow: number; mavHigh: number; mrv: number;
  status: 'sin datos' | 'por debajo' | 'mantenimiento' | 'óptimo' | 'alto';
}

export interface HypertrophyReport {
  weeks: number; from: number; to: number;
  exercises: ExerciseTrend[];
  muscles: MuscleVolume[];
  score?: number;
  confidence: 'baja' | 'media' | 'alta';
  method: string[];
}

type Landmarks = Pick<MuscleVolume, 'mev' | 'mavLow' | 'mavHigh' | 'mrv'>;
export const LANDMARKS: Record<Exclude<Muscle, 'cardio'>, Landmarks> = {
  pecho: { mev: 8, mavLow: 12, mavHigh: 20, mrv: 22 },
  espalda: { mev: 8, mavLow: 12, mavHigh: 20, mrv: 24 },
  dorsales: { mev: 8, mavLow: 12, mavHigh: 18, mrv: 22 },
  trapecio: { mev: 4, mavLow: 8, mavHigh: 14, mrv: 18 },
  hombros: { mev: 6, mavLow: 10, mavHigh: 16, mrv: 20 },
  biceps: { mev: 5, mavLow: 8, mavHigh: 14, mrv: 18 },
  triceps: { mev: 5, mavLow: 8, mavHigh: 14, mrv: 18 },
  antebrazos: { mev: 4, mavLow: 6, mavHigh: 10, mrv: 14 },
  abdominales: { mev: 4, mavLow: 6, mavHigh: 12, mrv: 16 },
  oblicuos: { mev: 4, mavLow: 6, mavHigh: 10, mrv: 14 },
  lumbares: { mev: 4, mavLow: 6, mavHigh: 10, mrv: 14 },
  gluteos: { mev: 6, mavLow: 10, mavHigh: 18, mrv: 22 },
  cuadriceps: { mev: 8, mavLow: 12, mavHigh: 18, mrv: 22 },
  isquiotibiales: { mev: 6, mavLow: 8, mavHigh: 14, mrv: 18 },
  aductores: { mev: 4, mavLow: 6, mavHigh: 12, mrv: 16 },
  abductores: { mev: 4, mavLow: 6, mavHigh: 12, mrv: 16 },
  gemelos: { mev: 6, mavLow: 8, mavHigh: 16, mrv: 20 },
};

type SessionEstimate = { date: number; estimate: number };

function weekStart(dateMs: number): number {
  const date = new Date(dateMs);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return date.setHours(0, 0, 0, 0);
}

function volumeStatus(volume: number, { mev, mavLow, mavHigh }: Landmarks): MuscleVolume['status'] {
  if (volume === 0) return 'sin datos';
  if (volume < mev) return 'por debajo';
  if (volume < mavLow) return 'mantenimiento';
  if (volume <= mavHigh) return 'óptimo';
  return 'alto';
}

function exerciseTrend(ex: Exercise, sessions: SessionEstimate[], effectiveSetsPerWeek: number): ExerciseTrend | undefined {
  if (sessions.length < 3 || new Set(sessions.map(session => weekStart(session.date))).size < 2) return undefined;
  const ordered = sessions.slice().sort((a, b) => a.date - b.date);
  const count = ordered.length;
  const first = ordered[0].date;
  const avgEstimate = ordered.reduce((sum, session) => sum + session.estimate, 0) / count;
  const avgWeek = ordered.reduce((sum, session) => sum + (session.date - first) / WEEK_MS, 0) / count;
  let covariance = 0;
  let variance = 0;
  for (const { date, estimate } of ordered) {
    const weekOffset = (date - first) / WEEK_MS - avgWeek;
    covariance += weekOffset * (estimate - avgEstimate);
    variance += weekOffset ** 2;
  }

  const e1rmStart = (ordered[0].estimate + ordered[1].estimate) / 2;
  const e1rmEnd = (ordered[count - 2].estimate + ordered[count - 1].estimate) / 2;
  const perWeekPct = Math.max(-5, Math.min(5, (covariance / variance / avgEstimate) * 100));
  return { exerciseId: ex.id, name: ex.name, sessions: count, e1rmStart, e1rmEnd,
    changePct: ((e1rmEnd - e1rmStart) / e1rmStart) * 100, perWeekPct, effectiveSetsPerWeek };
}

function monthlyScore(muscles: MuscleVolume[], trends: ExerciseTrend[], exercisesById: Record<string, Exercise>): number | undefined {
  let weightedProgress = 0;
  let totalWeight = 0;
  for (const { muscle, effectiveSets, mev } of muscles) {
    if (effectiveSets === 0) continue;
    const rates = trends.filter(trend => exercisesById[trend.exerciseId].muscles[0] === muscle)
      .map(trend => trend.perWeekPct).sort((a, b) => a - b);
    if (!rates.length) continue;

    const middle = Math.floor(rates.length / 2);
    const median = rates.length % 2 ? rates[middle] : (rates[middle - 1] + rates[middle]) / 2;
    const factor = Math.min(effectiveSets / mev, 1);
    weightedProgress += median * 4.33 * factor * effectiveSets;
    totalWeight += effectiveSets;
  }
  return totalWeight > 0 ? weightedProgress / totalWeight : undefined;
}

export function hypertrophyReport(workouts: Workout[], exercisesById: Record<string, Exercise>, now = Date.now(), weeks = 6, targets = LANDMARKS): HypertrophyReport {
  const from = now - weeks * WEEK_MS;
  const sessions = new Map<string, SessionEstimate[]>();
  const setsByExercise = new Map<string, number>();
  const setsByMuscle: Partial<Record<Muscle, number>> = {};
  const weeksWithData = new Set<number>();
  // Someone who started 2 weeks ago is judged by those 2 weeks, not by empty ones.
  const first = Math.min(now, ...windowWorkouts(workouts, -Infinity, now).map(workout => workout.startedAt));
  const span = Math.min(weeks, Math.max(1, Math.ceil((now - first) / WEEK_MS)));

  for (const workout of windowWorkouts(workouts, from, now)) {
    const bestInSession = new Map<string, number>();
    for (const entry of workout.exercises) {
      const ex = exercisesById[entry.exerciseId];
      if (!ex) continue;

      const effectiveSets = entry.sets.filter(set => counts(set) && (set.rir === undefined || set.rir <= 4)).length;
      if (effectiveSets > 0) {
        setsByExercise.set(ex.id, (setsByExercise.get(ex.id) ?? 0) + effectiveSets);
        const [primary, ...secondary] = new Set(ex.muscles);
        if (primary) setsByMuscle[primary] = (setsByMuscle[primary] ?? 0) + effectiveSets;
        for (const muscle of secondary) setsByMuscle[muscle] = (setsByMuscle[muscle] ?? 0) + 0.5 * effectiveSets;
      }

      const best = bestEstimate(entry.sets, ex, REPORT_BODYWEIGHT);
      if (best > (bestInSession.get(ex.id) ?? 0)) bestInSession.set(ex.id, best);
    }

    if (bestInSession.size > 0) weeksWithData.add(weekStart(workout.startedAt));
    for (const [id, estimate] of bestInSession) {
      const point = { date: workout.startedAt, estimate };
      const history = sessions.get(id);
      if (history) history.push(point);
      else sessions.set(id, [point]);
    }
  }

  const exercises: ExerciseTrend[] = [];
  for (const [id, history] of sessions) {
    const trend = exerciseTrend(exercisesById[id], history, (setsByExercise.get(id) ?? 0) / span);
    if (trend) exercises.push(trend);
  }
  exercises.sort((a, b) => b.perWeekPct - a.perWeekPct);

  const muscles: MuscleVolume[] = (Object.keys(LANDMARKS) as (keyof typeof LANDMARKS)[]).map(muscle => {
    const effectiveSets = (setsByMuscle[muscle] ?? 0) / span;
    const landmarks = targets[muscle];
    return { muscle, effectiveSets, ...landmarks, status: volumeStatus(effectiveSets, landmarks) };
  });
  muscles.sort((a, b) => b.effectiveSets - a.effectiveSets);

  const confidence = weeksWithData.size < 4 || exercises.length < 3 ? 'baja'
    : weeksWithData.size >= 6 && exercises.length >= 6 ? 'alta' : 'media';
  const score = confidence === 'baja' ? undefined : monthlyScore(muscles, exercises, exercisesById);
  return { weeks, from, to: now, exercises, muscles, score, confidence, method: [
    'Cada serie completada que no es de calentamiento cuenta para la fuerza y, si tiene hasta 4 repeticiones en recámara o no las indica, suma 1 al músculo principal y 0,5 a cada secundario para el volumen medio semanal.',
    `Para el mejor 1RM de cada sesión se usa Epley (1 más la suma de repeticiones y RIR, con tope de 15, dividida entre 30, todo multiplicado por la carga), con RIR 0 si falta y la propia carga si la suma es 1, usando ${REPORT_BODYWEIGHT} kg de referencia para el peso corporal, el 65 % en flexiones, más el lastre o menos la asistencia.`,
    'Con al menos 3 sesiones en 2 semanas distintas, se comparan las medias de las 2 primeras y las 2 últimas, y se divide la pendiente de la regresión del 1RM frente al tiempo en semanas entre el 1RM medio para obtener un porcentaje semanal limitado a ±5 %.',
    'Por músculo principal se multiplica la mediana de esos porcentajes por 4,33 y por la proporción entre series efectivas y volumen mínimo (MEV), limitada a 1, y se promedian los resultados ponderándolos por las series efectivas de cada músculo con tendencia.',
    'El índice mensual estima el progreso muscular de forma indirecta a partir de la fuerza y requiere volumen efectivo en algún músculo con tendencia y confianza media o alta (baja con menos de 4 semanas con 1RM o 3 ejercicios con tendencia, alta desde 6 semanas y 6 ejercicios, y media en el resto).',
  ] };
}
