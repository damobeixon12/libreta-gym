import { GROUPS } from './labels';
import type { Method } from './method';
import { weekStart } from './progress';
import { defaultRange } from './training';
import type { Exercise, Muscle, Routine, RoutineDay, SplitId, Workout } from './types';

/** Date.getDay() values, Monday first. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
export const LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']; // by getDay()
export const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** One per session of a routine, so the week and the list below it match at a glance. White text is readable on all. */
export const DAY_COLORS = ['#2F6FED', '#1F8A57', '#B85F00', '#7C4DFF', '#C2255C', '#0B7A88', '#5F6670'];
const position = (wd: number) => WEEKDAYS.indexOf(wd);

const of = (...keys: string[]) => GROUPS.filter((g) => keys.includes(g.key)).flatMap((g) => g.muscles);
const PUSH = { name: 'Push', muscles: of('pecho', 'hombros', 'triceps') };
const PULL = { name: 'Pull', muscles: of('espalda', 'biceps') };
const LEGS = { name: 'Legs', muscles: of('pierna', 'gluteos') };
const UPPER = { name: 'Upper', muscles: of('pecho', 'espalda', 'hombros', 'biceps', 'triceps') };
const LOWER = { ...LEGS, name: 'Lower' };

export const SPLITS: Record<SplitId, { name: string; about: string; sessions: { name: string; muscles: Muscle[] }[] }> = {
  full: { name: 'Full body', about: 'Todo el cuerpo cada día. Ideal con 2 o 3 días.', sessions: [{ name: 'Full body', muscles: of('pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'pierna', 'gluteos') }] },
  ul: { name: 'Upper / Lower', about: 'Un día torso y otro pierna. Cada músculo, dos veces con 4 días.', sessions: [UPPER, LOWER] },
  ppl: { name: 'Push / Pull / Legs', about: 'Empujes, tirones y pierna. Con 6 días das dos vueltas.', sessions: [PUSH, PULL, LEGS] },
  pplul: { name: 'PPL + Upper / Lower', about: 'Las dos juntas en 5 días. Cada músculo, dos veces.', sessions: [PUSH, PULL, LEGS, UPPER, LOWER] },
  arnold: { name: 'Arnold', about: 'Pecho y espalda, hombro y brazo, y pierna. Con 6 días, dos vueltas.', sessions: [{ name: 'Pecho y espalda', muscles: of('pecho', 'espalda') }, { name: 'Hombro y brazo', muscles: of('hombros', 'biceps', 'triceps') }, LEGS] },
  weider: { name: 'Un músculo por día', about: 'Cada músculo solo una vez por semana.', sessions: [{ name: 'Pecho', muscles: of('pecho') }, { name: 'Espalda', muscles: of('espalda') }, { name: 'Pierna', muscles: of('pierna', 'gluteos') }, { name: 'Hombros', muscles: of('hombros') }, { name: 'Brazos', muscles: of('biceps', 'triceps') }] },
};

/** The split that trains every muscle about twice with that many days. */
export const recommend = (days: number): SplitId => (days <= 3 ? 'full' : days === 4 ? 'ul' : days === 5 ? 'pplul' : 'ppl');

/** Sessions of a split laid over the chosen weekdays; it goes round again when there are more days than sessions. */
export function buildDays(split: SplitId, weekdays: number[], newId: () => string): RoutineDay[] {
  const { sessions } = SPLITS[split];
  const days = [...weekdays].sort((a, b) => position(a) - position(b));
  const total = Math.max(days.length, sessions.length);
  return Array.from({ length: total }, (_, i) => {
    const s = sessions[i % sessions.length];
    const repeats = i % sessions.length + sessions.length < total || i >= sessions.length;
    return {
      id: newId(),
      name: repeats ? `${s.name} ${'ABCDEFG'[Math.floor(i / sessions.length)]}` : s.name,
      muscles: s.muscles,
      exercises: [],
      ...(days[i] !== undefined && { weekdays: [days[i]] }),
    };
  });
}

/** Puts a session on a weekday (undefined = rest). A weekday holds one session of the routine. */
export function setWeekday(r: Routine, wd: number, dayId?: string): Routine {
  return {
    ...r,
    free: undefined,
    days: r.days.map((d) => {
      const rest = (d.weekdays ?? []).filter((x) => x !== wd);
      return { ...d, weekdays: d.id === dayId ? [...rest, wd].sort((a, b) => position(a) - position(b)) : rest };
    }),
  };
}

export const scheduled = (r: Routine) => r.days.some((d) => d.weekdays?.length);

/** What a session trains: the groups picked for it, or else what its exercises say. */
export function musclesOf(d: RoutineDay, map: Record<string, Exercise>): Muscle[] {
  if (d.muscles?.length) return d.muscles;
  return [...new Set(d.exercises.flatMap((e) => map[e.exerciseId]?.muscles.slice(0, 1) ?? []))];
}

/** "Pecho, Tríceps": the groups a session touches, or how many exercises it has when they say nothing. */
export function dayGroups(d: RoutineDay, map: Record<string, Exercise>): string {
  const m = musclesOf(d, map);
  return GROUPS.filter((g) => g.muscles.some((x) => m.includes(x))).map((g) => g.label).join(', ') || 'Sin ejercicios';
}

/** The split of a routine: the one the user said, or the one its sessions look like. */
export function splitOf(r: Routine, map: Record<string, Exercise>): SplitId | undefined {
  if (r.split) return r.split;
  const kinds = new Set(r.days.flatMap((d) => {
    const m = musclesOf(d, map);
    const has = (...x: Muscle[]) => x.some((y) => m.includes(y));
    const [chest, back, legs, arms] = [has('pecho'), has('espalda', 'dorsales'), has('cuadriceps', 'isquiotibiales', 'gluteos'), has('hombros', 'biceps', 'triceps')];
    if (legs) return [chest || back ? 'full' : 'legs'];
    if (chest && back) return ['upper'];
    return chest ? ['push'] : back ? ['pull'] : arms ? ['arms'] : [];
  }));
  const is = (...k: string[]) => kinds.size === k.length && k.every((x) => kinds.has(x));
  return is('full') ? 'full' : is('upper', 'legs') ? 'ul' : is('push', 'pull', 'legs') ? 'ppl' : is('push', 'pull', 'legs', 'upper') ? 'pplul'
    : is('upper', 'arms', 'legs') ? 'arnold' : is('push', 'pull', 'legs', 'arms') ? 'weider' : undefined;
}

// Order of the session, and what to offer for each muscle to someone with no history yet.
const PICKS: [Muscle, string][] = [
  ['pecho', 'press-banca-inclinado-mancuernas press-pecho-maquina aperturas-maquina press-pecho-inclinado-maquina'],
  ['dorsales', 'jalon-al-pecho-polea remo-maquina-codos-pegados jalon-unilateral-polea'],
  ['cuadriceps', 'prensa-inclinada-a-45-grados extension-cuadriceps-maquina sentadilla-hack-maquina sentadilla-bulgara-mancuernas'],
  ['isquiotibiales', 'curl-femoral-sentado-maquina peso-muerto-rumano-mancuernas curl-femoral-tumbado-maquina'],
  ['espalda', 'remo-horizontal-maquina-apoyo-pecho remo-barra-t-apoyo-pecho remo-sentado-polea-agarre-ancho'],
  ['hombros', 'elevaciones-laterales-mancuernas press-hombros-maquina pajaros-maquina elevaciones-laterales-maquina'],
  ['gluteos', 'hip-thrust-maquina patada-gluteo-maquina hip-thrust-barra'],
  ['biceps', 'curl-biceps-banco-inclinado curl-predicador-maquina curl-martillo-mancuernas'],
  ['triceps', 'extension-triceps-polea-cuerda extension-triceps-por-encima-cabeza-polea fondos-maquina-triceps'],
  ['gemelos', 'elevaciones-talones-pie-maquina elevaciones-talones-prensa'],
  ['abdominales', 'crunch-rodillas-polea elevaciones-piernas-colgado'],
  ['antebrazos', 'curl-muneca-barra curl-inverso-barra-z'],
  ['cardio', 'bicicleta-estatica'],
];
/** The exercises almost every gym has and almost everybody does. */
export const USUAL = new Set(PICKS.flatMap(([, ids]) => ids.split(' ')));
const PER_SESSION = 7;

/** Fills the empty sessions: first what the user already does most for each muscle, then the usual ones. */
export function suggest(days: RoutineDay[], workouts: Workout[], map: Record<string, Exercise>, method: Method): RoutineDay[] {
  const times = new Map<string, number>();
  for (const w of workouts) if (!w.demo) for (const e of w.exercises) times.set(e.exerciseId, (times.get(e.exerciseId) ?? 0) + 1);
  const own = [...times].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => map[id] && !map[id].archived);
  const used = new Set(days.flatMap((d) => d.exercises.map((e) => e.exerciseId)));

  const filled = days.map((d) => {
    if (d.exercises.length) return d;
    const picks = PICKS.filter(([m]) => d.muscles?.includes(m)).map(([m, ids]) => [...new Set([...own.filter((id) => map[id].muscles[0] === m), ...ids.split(' ')])]);
    // A round takes one exercise of each muscle, so every muscle gets its first one before any gets a second.
    const chosen = picks.map((): string[] => []);
    for (let round = 0, n = 0; round < 3 && n < PER_SESSION; round++) {
      picks.forEach((ids, i) => {
        // Not the one another session already has, while there is another to offer.
        const left = ids.filter((x) => !chosen[i].includes(x));
        const id = left.find((x) => !used.has(x)) ?? left[0];
        if (n === PER_SESSION || !id) return;
        used.add(id);
        chosen[i].push(id);
        n++;
      });
    }
    return { ...d, exercises: chosen.flat().map((exerciseId) => ({ exerciseId, sets: map[exerciseId].muscles[0] === 'cardio' ? 1 : 3, reps: map[exerciseId].mode === 'weight_reps' ? defaultRange(map[exerciseId], method).join('-') : undefined })) };
  });

  // A muscle that would still fall short of its weekly target gets one more set per exercise.
  const volume = weeklySets(filled, map);
  return filled.map((d, i) => days[i].exercises.length ? d : {
    ...d,
    exercises: d.exercises.map((e) => {
      const m = map[e.exerciseId].muscles[0];
      return m !== 'cardio' && (volume[m] ?? 0) < method.landmarks[m].mavLow ? { ...e, sets: e.sets + 1 } : e;
    }),
  });
}

/** Sets per week of each muscle if the routine is followed; the secondary ones count half, as in Progreso. */
export function weeklySets(days: RoutineDay[], map: Record<string, Exercise>): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  const fixed = days.some((d) => d.weekdays?.length);
  for (const d of days) {
    const times = fixed ? d.weekdays?.length ?? 0 : 1;
    for (const e of d.exercises) map[e.exerciseId]?.muscles.forEach((m, i) => { out[m] = (out[m] ?? 0) + e.sets * times * (i ? 0.5 : 1); });
  }
  return out;
}

export interface Planned { routine: Routine; day: RoutineDay }
export interface Agenda {
  fixed: boolean; // some routine has days
  today: (Planned & { done: boolean })[];
  pending?: Planned & { weekday: number }; // latest session of this week that was skipped
  next?: Planned & { inDays: number };
}

export function agenda(routines: Routine[], workouts: Workout[], now: number): Agenda {
  const all: Planned[] = routines.flatMap((routine) => routine.days.map((day) => ({ routine, day })));
  const on = (wd: number) => all.filter((p) => p.day.weekdays?.includes(wd));
  const wd = new Date(now).getDay();
  const start = weekStart(now);
  const week = workouts.filter((w) => !w.demo && w.finishedAt && w.startedAt >= start && w.startedAt <= now);
  const today = new Date(now).toDateString();

  let pending: Agenda['pending'];
  for (const weekday of WEEKDAYS.slice(0, position(wd))) for (const p of on(weekday)) {
    // Done on another day of the week also counts.
    const due = p.day.weekdays!.filter((x) => position(x) <= position(weekday)).length;
    if (week.filter((w) => w.dayId === p.day.id).length < due) pending = { ...p, weekday };
  }
  let next: Agenda['next'];
  for (let inDays = 1; inDays <= 7 && !next; inDays++) {
    const [p] = on((wd + inDays) % 7);
    if (p) next = { ...p, inDays };
  }
  return {
    fixed: all.some((p) => p.day.weekdays?.length),
    today: on(wd).map((p) => ({ ...p, done: week.some((w) => w.dayId === p.day.id && new Date(w.startedAt).toDateString() === today) })),
    pending,
    next,
  };
}
