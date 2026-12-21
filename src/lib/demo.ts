import type { SetEntry, Workout } from '@/lib/types';

// Demo history: built in memory, flagged demo:true, never persisted or mixed with personal data.
type Plan = [exerciseId: string, startKg: number, reps: number, stepKg: number];
const DAYS: { name: string; weekday: number; plan: Plan[] }[] = [
  { name: 'Torso A', weekday: 1, plan: [['press-banca-barra', 60, 8, 2.5], ['remo-inclinado-barra', 55, 10, 2.5], ['press-hombros-sentado-mancuernas', 16, 10, 2], ['jalon-al-pecho-polea', 50, 10, 5], ['curl-biceps-barra-z', 25, 10, 2.5]] },
  { name: 'Pierna', weekday: 3, plan: [['sentadilla-trasera-barra', 80, 6, 5], ['peso-muerto-convencional-barra', 100, 5, 5], ['prensa-inclinada-a-45-grados', 140, 10, 10], ['curl-femoral-tumbado-maquina', 35, 12, 2.5], ['plancha-abdominal', 0, 0, 0]] },
  { name: 'Torso B', weekday: 5, plan: [['press-banca-inclinado-mancuernas', 22, 10, 2], ['dominadas-pronas', 0, 6, 0], ['elevaciones-laterales-mancuernas', 8, 14, 1], ['extension-triceps-polea-cuerda', 20, 12, 2.5], ['remo-mancuerna-a-una-mano', 26, 10, 2]] },
];

/** `f` scales loads (the female demo uses lighter, realistic weights). */
export function makeDemoWorkouts(now = Date.now(), f = 1): Workout[] {
  const out: Workout[] = [];
  const monday = new Date(now);
  monday.setHours(18, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7 * 8);
  let n = 0;
  for (let week = 0; week < 9; week++) {
    for (const day of DAYS) {
      const start = new Date(monday);
      start.setDate(monday.getDate() + week * 7 + day.weekday - 1);
      if (start.getTime() > now) continue;
      if (week === 4 && day.name === 'Pierna') continue; // a missed session, like real life
      const id = `demo-${++n}`;
      out.push({
        id,
        demo: true,
        name: day.name,
        startedAt: start.getTime(),
        finishedAt: start.getTime() + 65 * 60000,
        exercises: day.plan.map(([exerciseId, kg0, reps, step], i) => {
          const kg = Math.round((kg0 + step * Math.floor(week / 2)) * f * 2) / 2;
          const extraReps = week % 2; // alternate weeks: same load, +1 rep
          const sets: SetEntry[] =
            exerciseId === 'plancha-abdominal'
              ? [0, 1, 2].map((k) => ({ id: `${id}-${i}-${k}`, seconds: 40 + week * 5, done: true }))
              : exerciseId === 'dominadas-pronas'
                ? [0, 1, 2].map((k) => ({ id: `${id}-${i}-${k}`, kg: week >= 5 && f === 1 ? 5 : undefined, reps: reps + (week % 5) - k, rir: k === 2 ? 0 : 1, done: true }))
                : [
                    { id: `${id}-${i}-w`, kg: Math.round(kg * 0.5), reps: 10, warmup: true, done: true },
                    ...[0, 1, 2].map((k) => ({ id: `${id}-${i}-${k}`, kg, reps: reps + extraReps - (k === 2 ? 1 : 0), rir: k === 2 ? 1 : 2, done: true })),
                  ];
          return { id: `${id}-${i}`, exerciseId, sets };
        }),
      });
    }
  }
  return out.sort((a, b) => b.startedAt - a.startedAt);
}
