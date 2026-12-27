// Shared data model. Catalog (exercises.ts) and logic (progress.ts) depend on it.

export type Equipment =
  | 'maquina'
  | 'polea'
  | 'barra'
  | 'mancuernas'
  | 'bandas'
  | 'peso_corporal'
  | 'kettlebell'
  | 'otro';

export type Muscle =
  | 'pecho'
  | 'espalda'
  | 'dorsales'
  | 'trapecio'
  | 'hombros'
  | 'biceps'
  | 'triceps'
  | 'antebrazos'
  | 'abdominales'
  | 'oblicuos'
  | 'lumbares'
  | 'gluteos'
  | 'cuadriceps'
  | 'isquiotibiales'
  | 'aductores'
  | 'abductores'
  | 'gemelos'
  | 'cardio';

/**
 * How a set is logged.
 * - weight_reps: kg × reps
 * - reps: reps only
 * - bodyweight: bodyweight reps; optional extra load (lastre) in kg
 * - assisted: bodyweight reps with assistance in kg (more kg = easier)
 * - duration: seconds (optional kg)
 * - distance: metres (optional seconds)
 */
export type TrackMode = 'weight_reps' | 'reps' | 'bodyweight' | 'assisted' | 'duration' | 'distance';

export interface Exercise {
  id: string; // unique slug, e.g. 'press-banca-barra'
  name: string; // Spanish
  en: string; // usual English name(s), used for search
  muscles: Muscle[]; // primary muscles first
  equipment: Equipment;
  mode: TrackMode;
  custom?: boolean;
  aliases?: string[]; // colloquial names people search for ("press militar mancuernas", "peck deck posterior")
  archived?: boolean; // deleted custom exercise: hidden from the picker, kept so past sets still display
  load?: LoadMode; // how the kg are entered, when it differs from the default (see loadModeOf in training.ts)
  uni?: boolean; // one arm/leg at a time: each set logs left and right
}

/** What the kg field means: the whole load, what you put on each side of a 2-sided machine, or per dumbbell. */
export type LoadMode = 'total' | 'lado' | 'mano';

export interface SetEntry {
  id: string;
  kg?: number; // load, lastre (bodyweight) or assistance (assisted)
  reps?: number;
  seconds?: number;
  meters?: number;
  warmup?: boolean; // false/undefined = serie efectiva
  rir?: number; // repeticiones en recámara; 0 = al fallo
  done?: boolean; // set automatically when the set has the values its mode needs
  note?: string;
  kgL?: number; // per-side logging: left side (kg/reps above are the right side); kgL undefined = same kg
  repsL?: number;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  sets: SetEntry[];
  planned?: { sets: number; reps?: string }; // from the routine, e.g. 3 × "8-10"
  note?: string;
  doneAt?: number; // ms epoch when its first set was completed live: the real order of the session
  superset?: string; // consecutive exercises with the same key are a superset (one rest after the last)
}

export interface Workout {
  id: string;
  name: string; // routine day name or "Entrenamiento libre"
  routineId?: string;
  dayId?: string;
  muscles?: Muscle[]; // groups chosen for this session; filters the catalogue
  mood?: Mood; // pre-workout check-in
  startedAt: number; // ms epoch
  finishedAt?: number; // undefined = in progress
  exercises: WorkoutExercise[];
  demo?: boolean; // demo data, never mixed with personal history
}

export interface RoutineDay {
  id: string;
  name: string; // "Torso A", "Pierna"...
  muscles?: Muscle[]; // groups this day trains; filters the catalogue
  exercises: { exerciseId: string; sets: number; reps?: string }[];
  weekdays?: number[]; // Date.getDay() values it is done on
}

/** How the week is shared out (see plan.ts). */
export type SplitId = 'full' | 'ul' | 'ppl' | 'pplul' | 'arnold' | 'weider';

export interface Routine {
  id: string;
  name: string;
  days: RoutineDay[];
  split?: SplitId; // said by the user; undefined = worked out from the sessions
  free?: boolean; // «no tengo días fijos»: stop asking for them
}

/** Pre-workout check-in: how you arrive today. */
export type Mood = 'mal' | 'chill' | 'prime';

/** What this week is about; scored only on this week's sessions (missed days never break a streak). */
export interface WeekGoal {
  focus: 'musculo' | 'fuerza' | 'mantener';
  days: number; // planned sessions this week
}

/** Per-exercise preferences that persist across sessions. */
export interface ExPref {
  load?: LoadMode;
  sides?: boolean; // log left/right separately (default: exercise.uni)
  rest?: number; // seconds; default defaultRest(exercise)
  machine?: { seat?: string; grip?: string; gym?: string; note?: string }; // expert mode: machine setup
}

export interface BodyWeight {
  t: number; // ms epoch
  kg: number;
  sim?: boolean; // made up by «Simular 4 semanas»
}

export type MeasureId = 'cintura' | 'pecho' | 'hombros' | 'brazo' | 'cadera' | 'muslo' | 'gemelo';

/** Body measures of one day, in cm. */
export interface Measure {
  t: number; // ms epoch
  cm: Partial<Record<MeasureId, number>>;
}

export type Pose = 'frente' | 'lado' | 'espalda';
