import { swaps } from './ask';
import type { Action } from './insights';
import { MUSCLES } from './labels';
import { musclesOf, USUAL, weeklySets } from './plan';
import { fmtNum } from './progress';
import type { Exercise, Routine, RoutineDay, Workout } from './types';

type Item = RoutineDay['exercises'][number];
/** What an advice would do to the routine: `next` is the routine changed, without it there is nothing left to do. */
export interface Proposal { lines: string[]; next?: Routine }

const MOST = 5; // sets of one exercise in a session
const LEAST = 2;
const low = (s: string) => s[0].toLowerCase() + s.slice(1);

/** The routine in use: the one of the last session that came from a routine, or the first. */
export function currentRoutine(routines: Routine[], workouts: Workout[]): Routine | undefined {
  const last = workouts.filter((w) => routines.some((r) => r.id === w.routineId)).sort((a, b) => b.startedAt - a.startedAt)[0];
  return routines.find((r) => r.id === last?.routineId) ?? routines[0];
}

/**
 * Turns an advice into changes of the routine. The target is weekly sets, not «two more»: applying it twice changes
 * nothing, and a routine that already asks for them is left alone. undefined = it does not depend on the routine.
 */
export function propose(act: Action, r: Routine, map: Record<string, Exercise>): Proposal | undefined {
  const name = (id: string) => low(map[id].name);
  const known = (e: Item) => !!map[e.exerciseId];
  const withDay = (days: RoutineDay[], lines: string[]): Proposal => ({ lines, next: { ...r, days } });
  const fixed = r.days.some((d) => d.weekdays?.length);
  const times = (d: RoutineDay) => (fixed ? d.weekdays?.length ?? 0 : 1);

  if (act.do === 'sets') {
    const { muscle, target, up, exerciseId } = act;
    let days = r.days;
    const planned = () => weeklySets(days, map)[muscle] ?? 0;
    const start = planned();
    const label = MUSCLES[muscle].toLowerCase();
    if (up ? start >= target : start <= target)
      return start ? { lines: [`Tu rutina ya tiene ${fmtNum(start)} series de ${label} por semana.${up ? ' Lo que falta es hacerlas todas.' : ''}`] } : undefined;

    const spots = () => days.flatMap((d, di) => (times(d) ? d.exercises.flatMap((e, ei) => (known(e) && map[e.exerciseId].muscles[0] === muscle ? [{ e, di, ei, times: times(d) }] : [])) : []));
    const change = (di: number, ei: number, sets: number) => { days = days.map((d, i) => (i === di ? { ...d, exercises: d.exercises.map((e, j) => (j === ei ? { ...e, sets } : e)) } : d)); };
    if (up && !spots().length) {
      const id = [...USUAL].find((x) => map[x]?.muscles[0] === muscle);
      const total = (d: RoutineDay) => d.exercises.reduce((n, e) => n + e.sets, 0);
      // The session that already works around it, else the shortest one.
      const near = Object.values(map).find((e) => e.id === id)?.muscles ?? [];
      const day = days.filter(times).sort((a, b) => Number(musclesOf(b, map).some((m) => near.includes(m))) - Number(musclesOf(a, map).some((m) => near.includes(m))) || total(a) - total(b))[0];
      if (!id || !day) return undefined;
      days = days.map((d) => (d === day ? { ...d, exercises: [...d.exercises, { exerciseId: id, sets: 3 }] } : d));
    }
    // One set at a time, while that leaves it closer to the target.
    for (let left = 40; left > 0; left--) {
      const gap = up ? target - planned() : planned() - target;
      const [best] = spots().filter((s) => (up ? s.e.sets < MOST : s.e.sets > LEAST) && gap >= s.times / 2)
        .sort((a, b) => Number(b.e.exerciseId === exerciseId) - Number(a.e.exerciseId === exerciseId) || (up ? a.e.sets - b.e.sets : b.e.sets - a.e.sets));
      if (!best || gap <= 0) break;
      change(best.di, best.ei, best.e.sets + (up ? 1 : -1));
    }
    const lines = days.flatMap((d, di) => d.exercises.flatMap((e, ei) => {
      const was = r.days[di].exercises[ei];
      return !was ? [`${d.name}: añade ${name(e.exerciseId)}, ${e.sets} series`] : was.sets !== e.sets ? [`${d.name}: ${name(e.exerciseId)}, de ${was.sets} a ${e.sets} series`] : [];
    }));
    return lines.length ? withDay(days, lines) : undefined;
  }

  if (act.do === 'first') {
    const lines: string[] = [];
    const days = r.days.map((d) => {
      const i = d.exercises.findIndex((e) => e.exerciseId === act.exerciseId);
      if (i < 1) return d;
      lines.push(`${d.name}: ${name(act.exerciseId)} pasa a ser el primero`);
      return { ...d, exercises: [d.exercises[i], ...d.exercises.filter((_, j) => j !== i)] };
    });
    if (lines.length) return withDay(days, lines);
    return r.days.some((d) => d.exercises[0]?.exerciseId === act.exerciseId) ? { lines: ['En tu rutina ya es el primero.'] } : undefined;
  }

  if (act.do === 'swap') {
    const used = new Set(r.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)));
    if (!used.has(act.exerciseId)) return undefined;
    const other = swaps(act.exerciseId, map, new Set()).find((id) => !used.has(id));
    if (!other) return undefined;
    const lines: string[] = [];
    const days = r.days.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => {
        if (e.exerciseId !== act.exerciseId) return e;
        lines.push(`${d.name}: ${name(other)} en lugar de ${name(e.exerciseId)}`);
        return { ...e, exerciseId: other };
      }),
    }));
    return withDay(days, lines);
  }

  // reps
  const goal = act.range.join('-');
  let n = 0;
  const days = r.days.map((d) => ({
    ...d,
    exercises: d.exercises.map((e) => (e.reps === goal || !e.reps || map[e.exerciseId]?.mode !== 'weight_reps' ? e : (n++, { ...e, reps: goal }))),
  }));
  return n ? withDay(days, [`${n === 1 ? '1 ejercicio pasa' : `${n} ejercicios pasan`} a ${goal} repeticiones`]) : undefined;
}

/** Easy week: half the sets, at least one. The routine itself is not touched, so it ends on its own. */
export const lighter = (d: RoutineDay): RoutineDay => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, sets: Math.ceil(e.sets / 2) })) });
export const isSoft = (until: number | undefined, now: number) => until !== undefined && now < until;
