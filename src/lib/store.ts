import { copies, kv } from '@/lib/kv';
import { useMemo } from 'react';
import { create } from 'zustand';

import { EXERCISES } from '@/data/exercises';
import { MEASURE_IDS, validCm } from '@/lib/body';
import { isoDate } from '@/lib/dates';
import { makeDemoWorkouts } from '@/lib/demo';
import { methodOf } from '@/lib/method';
import type { BodyWeight, Exercise, ExPref, Measure, Muscle, Routine, SetEntry, WeekGoal, Workout, WorkoutExercise } from '@/lib/types';

const KEY = 'gymlog-v1';

export interface Settings {
  restEnabled: boolean;
  restSeconds: number;
  restFixed?: boolean; // true = restSeconds for every exercise; else each exercise's own default
  restSound: boolean; // chime when the rest is over
  restVolume: number; // 0–1, of that chime
  restNag: boolean; // three notifications in a row when the rest goes on for twice its time
  sessionClock: boolean; // total time of the session, at the top
  weighIn: boolean; // ask for the body weight once a month
  weighEvery: number; // days between reminders once it is put off
  weighSnooze?: number; // ms: put off until then
  weighFrom?: number; // ms: a month was skipped, count from here
  autoOrder: boolean; // on finishing, sort the exercises by when they were really done
  chat: boolean; // «Tu entrenador»: questions about the training
  demo: boolean; // show demo data instead of personal history (never persisted). On until the first session starts
  bodyweight?: number; // kg, for strength ranks
  sex?: 'hombre' | 'mujer';
  name?: string;
  onboarded?: boolean;
  tutorialDone?: boolean;
  focus: boolean; // Modo Focus: high volume, 8–12 reps, RIR 1–2 (see method.ts)
  softUntil?: number; // ms: easy week until then, sessions start with half the sets
  expert: boolean; // Modo experto: machine setup notes and future advanced features
}

export interface Data {
  workouts: Workout[];
  routines: Routine[];
  customExercises: Exercise[];
  favorites: string[];
  weekNotes: Record<string, string>; // key: weekStart ms
  weekGoals: Record<string, WeekGoal>; // key: weekStart ms
  exPrefs: Record<string, ExPref>; // key: exerciseId
  bodyweights: BodyWeight[]; // oldest first
  measures: Measure[]; // oldest first
  settings: Settings;
}

const EMPTY: Data = {
  workouts: [],
  routines: [],
  customExercises: [],
  favorites: [],
  weekNotes: {},
  weekGoals: {},
  exPrefs: {},
  bodyweights: [],
  measures: [],
  settings: { restEnabled: true, restSeconds: 180, restSound: true, restVolume: 0.5, restNag: true, sessionClock: true, weighIn: true, weighEvery: 1, autoOrder: true, focus: true, chat: false, expert: true, demo: true },
};

/** Puts back what was just removed from a list, where it was. */
export const insertAt = <T,>(a: T[], i: number, x: T) => [...a.slice(0, i), x, ...a.slice(i)];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const COPY = /^copia-\d{4}-\d{2}-\d{2}\.json$/;
const KEEP = 7;

/** Automatic copies, newest first. */
export const copyNames = () => copies.names().filter((n) => COPY.test(n)).sort().reverse();
export const readCopy = (name: string) => parseBackup(copies.read(name));

/** Set when the saved data could not be read at launch: what the user must be told. */
export let loadProblem: string | undefined;

function load(): Data {
  let raw: string | null = null;
  try {
    raw = kv.get(KEY);
    if (!raw) return EMPTY;
    const d = JSON.parse(raw);
    if (!Array.isArray(d?.workouts)) throw new Error('sin entrenamientos');
    const settings = { ...EMPTY.settings, demo: false, ...d.settings };
    // Up to 1.5 the demo could stay on over a real history, and its invented sessions passed for the user's own.
    return { ...EMPTY, ...d, settings: { ...settings, demo: settings.demo && !d.workouts.length } };
  } catch {
    // The next change overwrites the saved data, so keep what could not be read before going on.
    try {
      if (raw) copies.write(`danado-${Date.now()}.json`, raw);
      for (const name of copyNames()) {
        try {
          const d = readCopy(name);
          loadProblem = `Tus datos guardados estaban dañados. He recuperado la copia automática del ${name.slice(6, 16).split('-').reverse().join('/')}.`;
          return d;
        } catch {} // damaged too: try the one before
      }
    } catch {}
    loadProblem = 'No he podido leer tus datos guardados y no hay ninguna copia automática. Si tienes una copia de seguridad, restáurala en Ajustes.';
    return { ...EMPTY, settings: { ...EMPTY.settings, demo: false } }; // demo data here would look like someone else's history
  }
}

/** Validates a backup before it replaces the personal history. Throws with a readable message. */
export function parseBackup(text: string): Data {
  let d: any;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (d?.app !== 'gymlog' || !d.data) throw new Error('El archivo no es una copia de seguridad de esta app.');
  const data = d.data;
  for (const k of ['workouts', 'routines', 'customExercises', 'favorites'] as const) {
    if (!Array.isArray(data[k])) throw new Error(`Copia dañada: falta «${k}».`);
  }
  const okEntry = (e: any) => typeof e?.id === 'string' && typeof e.exerciseId === 'string' && Array.isArray(e.sets) && e.sets.every((s: any) => typeof s?.id === 'string');
  const okWorkout = (w: any) => typeof w?.id === 'string' && typeof w.name === 'string' && Number.isFinite(w.startedAt) && Array.isArray(w.exercises) && w.exercises.every(okEntry);
  const okRoutine = (r: any) => typeof r?.id === 'string' && typeof r.name === 'string' && Array.isArray(r.days) && r.days.every((d: any) => typeof d?.id === 'string' && Array.isArray(d.exercises) && (d.weekdays === undefined || (Array.isArray(d.weekdays) && d.weekdays.every((n: any) => Number.isInteger(n) && n >= 0 && n <= 6))));
  const okExercise = (e: any) => typeof e?.id === 'string' && typeof e.name === 'string' && Array.isArray(e.muscles);
  if (!data.workouts.every(okWorkout)) throw new Error('Copia dañada: entrenamiento con formato incorrecto.');
  if (!data.routines.every(okRoutine)) throw new Error('Copia dañada: rutina con formato incorrecto.');
  if (!data.customExercises.every(okExercise)) throw new Error('Copia dañada: ejercicio propio con formato incorrecto.');
  // Keep only declared fields, so a backup can't smuggle unknown state in.
  return {
    workouts: data.workouts.filter((w: Workout) => !w.demo),
    routines: data.routines,
    customExercises: data.customExercises.map((e: Exercise) => ({ ...e, en: typeof e.en === 'string' ? e.en : '' })),
    favorites: data.favorites.filter((f: unknown) => typeof f === 'string'),
    weekNotes: data.weekNotes && typeof data.weekNotes === 'object' ? data.weekNotes : {},
    weekGoals: Object.fromEntries(
      Object.entries(data.weekGoals && typeof data.weekGoals === 'object' ? data.weekGoals : {}).filter(
        ([, g]: [string, any]) => ['musculo', 'fuerza', 'mantener'].includes(g?.focus) && Number.isFinite(g.days),
      ),
    ) as Record<string, WeekGoal>,
    exPrefs: data.exPrefs && typeof data.exPrefs === 'object' && !Array.isArray(data.exPrefs) ? data.exPrefs : {},
    bodyweights: Array.isArray(data.bodyweights) ? data.bodyweights.filter((b: any) => Number.isFinite(b?.t) && Number.isFinite(b?.kg) && b.kg > 0) : [],
    measures: (Array.isArray(data.measures) ? data.measures : []).flatMap((m: any) => {
      const cm = Object.fromEntries(MEASURE_IDS.flatMap((id) => (validCm(m?.cm?.[id]) ? [[id, m.cm[id]]] : [])));
      return Number.isFinite(m?.t) && Object.keys(cm).length ? [{ t: m.t, cm }] : [];
    }),
    settings: { ...EMPTY.settings, ...data.settings, demo: false, onboarded: true, tutorialDone: true }, // restoring means you already use the app
  };
}

type Fn<T> = (w: T) => T;

interface Actions {
  set: (fn: Fn<Data>) => void;
  updateWorkout: (id: string, fn: Fn<Workout>) => void;
  updateEntry: (workoutId: string, entryId: string, fn: Fn<WorkoutExercise>) => void;
  updateSet: (workoutId: string, entryId: string, setId: string, patch: Partial<SetEntry>) => void;
  updateRoutine: (id: string, fn: Fn<Routine>) => void;
}

export const useStore = create<Data & Actions>()((set, get) => ({
  ...load(),
  set: (fn) => set((s) => fn(s)),
  updateWorkout: (id, fn) => set((s) => ({ workouts: s.workouts.map((w) => (w.id === id ? fn(w) : w)) })),
  updateEntry: (wid, eid, fn) =>
    get().updateWorkout(wid, (w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === eid ? fn(e) : e)) })),
  updateSet: (wid, eid, sid, patch) =>
    get().updateEntry(wid, eid, (e) => ({ ...e, sets: e.sets.map((x) => (x.id === sid ? { ...x, ...patch } : x)) })),
  updateRoutine: (id, fn) => set((s) => ({ routines: s.routines.map((r) => (r.id === id ? fn(r) : r)) })),
}));

let copiedOn = '';
/** One automatic copy per day, the last KEEP days. Never throws: a full disk must not stop the logging. */
export function saveCopy(s: Data = useStore.getState()) {
  if (!s.workouts.length && !s.routines.length) return;
  try {
    copiedOn = isoDate(Date.now());
    copies.write(`copia-${copiedOn}.json`, backupJson(s));
    for (const old of copyNames().slice(KEEP)) copies.remove(old);
  } catch {}
}

// Autosave: every change is written synchronously, so a killed app loses nothing.
useStore.subscribe((s, prev) => {
  // First change of the day: copy the data as they were before it.
  const today = isoDate(Date.now());
  if (copiedOn !== today) {
    copiedOn = today;
    let done = false;
    try { done = copies.names().includes(`copia-${today}.json`); } catch {}
    if (!done) saveCopy(prev);
  }
  kv.set(KEY, JSON.stringify(dataOf(s)));
});

/** What is saved, without the actions of the store. */
function dataOf({ workouts, routines, customExercises, favorites, weekNotes, weekGoals, exPrefs, bodyweights, measures, settings }: Data): Data {
  return { workouts, routines, customExercises, favorites, weekNotes, weekGoals, exPrefs, bodyweights, measures, settings };
}

export function backupJson(s: Data = useStore.getState()): string {
  return JSON.stringify({ app: 'gymlog', version: 1, exportedAt: Date.now(), data: dataOf(s) }, null, 1);
}

// ---- selectors ----

const DEMO = { hombre: makeDemoWorkouts(), mujer: makeDemoWorkouts(Date.now(), 0.55) };

/** Workouts shown in the app: personal history, or demo data when demo mode is on. Never mixed. */
export function useWorkouts(): Workout[] {
  const demo = useStore((s) => s.settings.demo);
  const workouts = useStore((s) => s.workouts);
  const sex = useStore((s) => s.settings.sex);
  return demo ? DEMO[sex ?? 'hombre'] : workouts;
}

export function useExerciseMap(): Record<string, Exercise> {
  const custom = useStore((s) => s.customExercises);
  const prefs = useStore((s) => s.exPrefs);
  return getExerciseMap(custom, prefs);
}

let cache: { custom: Exercise[]; prefs: Data['exPrefs']; map: Record<string, Exercise> } | undefined;
/** Every exercise by id, with the user's way of entering the kg, so volume and ranks read them right. */
export function getExerciseMap(custom = useStore.getState().customExercises, prefs = useStore.getState().exPrefs) {
  if (cache?.custom !== custom || cache.prefs !== prefs) {
    const map: Record<string, Exercise> = {};
    for (const e of EXERCISES) map[e.id] = e;
    for (const e of custom) map[e.id] = e;
    for (const [id, { load }] of Object.entries(prefs)) if (load && map[id]) map[id] = { ...map[id], load };
    cache = { custom, prefs, map };
  }
  return cache.map;
}

export const exerciseName = (map: Record<string, Exercise>, id: string) => map[id]?.name ?? 'Ejercicio eliminado';

// ---- workout helpers ----

export function newEntry(exerciseId: string, planned?: WorkoutExercise['planned']): WorkoutExercise {
  return { id: uid(), exerciseId, sets: [], planned };
}

/** Starts a session; returns its id. Only one session may be in progress. The demo data goes away for good. */
export function startWorkout(name: string, exercises: WorkoutExercise[], routine?: { routineId: string; dayId: string }, muscles?: Muscle[]): string {
  const s = useStore.getState();
  if (s.settings.demo) s.set((d) => ({ ...d, settings: { ...d.settings, demo: false } }));
  const open = s.workouts.find((w) => !w.finishedAt);
  if (open) return open.id;
  const w: Workout = { id: uid(), name, startedAt: Date.now(), exercises, ...routine, muscles: muscles?.length ? muscles : undefined };
  s.set((d) => ({ ...d, workouts: [w, ...d.workouts] }));
  return w.id;
}

/** Profile for strength ranks; demo mode falls back to a sample 75 kg man so the showcase has something to show. */
export const useMethod = () => methodOf(useStore((s) => s.settings.focus));

export function useProfile(): { bodyweight: number; sex: 'hombre' | 'mujer' } | undefined {
  const bodyweight = useStore((s) => s.settings.bodyweight);
  const sex = useStore((s) => s.settings.sex);
  const demo = useStore((s) => s.settings.demo);
  return useMemo(() => {
    if (bodyweight && sex) return { bodyweight, sex };
    return demo ? { bodyweight: sex === 'mujer' ? 60 : 75, sex: sex ?? 'hombre' } : undefined;
  }, [bodyweight, sex, demo]);
}

/** Gendered wording: g('listo', 'lista'). Unknown sex falls back to the masculine form. */
export function useG() {
  const sex = useStore((s) => s.settings.sex);
  return (m: string, f: string) => (sex === 'mujer' ? f : m);
}

// ---- per-exercise prefs & body weight ----

export const setPref = (exerciseId: string, patch: Partial<ExPref>) =>
  useStore.getState().set((d) => ({ ...d, exPrefs: { ...d.exPrefs, [exerciseId]: { ...d.exPrefs[exerciseId], ...patch } } }));

/** Logs today's weight (one entry per day) and keeps settings.bodyweight = latest, which the ranks use. */
export function addBodyweight(kg: number, t = Date.now()) {
  const day = new Date(t).toDateString();
  useStore.getState().set((d) => ({
    ...d,
    bodyweights: [...d.bodyweights.filter((b) => new Date(b.t).toDateString() !== day), { t, kg }].sort((a, b) => a.t - b.t),
    settings: { ...d.settings, bodyweight: kg },
  }));
}

const isSim = (w: Workout) => w.id.startsWith('sim-');
export const hasSim = (d: Data) => d.workouts.some(isSim) || d.bodyweights.some((b) => b.sim);
/** Takes the simulated weeks out and leaves everything the user logged. */
export const withoutSim = (d: Data): Data => ({ ...d, workouts: d.workouts.filter((w) => !isSim(w)), bodyweights: d.bodyweights.filter((b) => !b.sim) });

/** Admin: wipes history, goals, notes, weights, measures and per-exercise prefs. Keeps routines, own exercises, favourites, photos and profile. */
export function wipeData() {
  useStore.getState().set((d) => ({ ...d, workouts: [], weekNotes: {}, weekGoals: {}, exPrefs: {}, bodyweights: [], measures: [], settings: { ...d.settings, demo: false, softUntil: undefined } }));
}
