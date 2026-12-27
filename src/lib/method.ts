import { LANDMARKS } from './strength';
import type { Muscle } from './types';

export type Trainable = Exclude<Muscle, 'cardio'>;

/** What the app aims at when it judges the training. */
export interface Method {
  landmarks: typeof LANDMARKS;
  rir: [number, number];
  reps?: [number, number]; // same range for every exercise; undefined = depends on the exercise
}

export const FREE: Method = { landmarks: LANDMARKS, rir: [1, 3] };

// Modo Focus: 12–20 weekly sets for each big muscle, 8–12 reps, 1–2 in reserve. The small ones already get
// indirect work from everything else, so they keep their usual range.
const BIG: Trainable[] = ['pecho', 'espalda', 'dorsales', 'hombros', 'biceps', 'triceps', 'cuadriceps', 'isquiotibiales', 'gluteos', 'gemelos'];
export const FOCUS: Method = {
  landmarks: { ...LANDMARKS, ...Object.fromEntries(BIG.map((m) => [m, { mev: 8, mavLow: 12, mavHigh: 20, mrv: 24 }])) },
  rir: [1, 2],
  reps: [8, 12],
};

export const methodOf = (focus: boolean): Method => (focus ? FOCUS : FREE);
