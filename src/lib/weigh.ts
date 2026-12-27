import type { Data } from './store';

/** How to weigh yourself so the numbers can be compared. */
export const WEIGH_HOW = 'Recién levantado, después de ir al baño y antes de desayunar.';

type Input = Pick<Data, 'bodyweights' | 'workouts' | 'settings'>;

/** A month has gone by since the last weight (or since the first session, or since «Este mes no»). */
export function weighDue({ bodyweights, workouts, settings: s }: Input, now: number): boolean {
  if (!s.weighIn || s.demo || !s.onboarded) return false;
  const last = bodyweights.filter((b) => !b.sim).at(-1)?.t;
  const first = workouts.length ? Math.min(...workouts.map((w) => w.startedAt)) : undefined;
  const from = Math.max(last ?? first ?? now, s.weighFrom ?? 0);
  const due = new Date(from);
  due.setMonth(due.getMonth() + 1);
  return now >= due.getTime();
}

/** Whether to ask on opening the app: due, not put off, and not in the middle of a session. */
export const askWeight = (d: Input, now: number) => weighDue(d, now) && now >= (d.settings.weighSnooze ?? 0) && d.workouts.every((w) => w.finishedAt);

/** «Posponer»: the next reminders, at 8 in the morning every `every` days, and until when not to ask. */
export function putOff(now: number, every: number, count = 8) {
  const at = (days: number, hour: number) => {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour).getTime();
  };
  // Asks again from 4:00 of that day, for whoever gets up before the reminder.
  return { until: at(every, 4), reminders: Array.from({ length: count }, (_, i) => at(every * (i + 1), 8)) };
}
