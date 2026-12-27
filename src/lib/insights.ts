import { mainGroups } from './coach';
import { MUSCLES } from './labels';
import type { Method, Trainable } from './method';
import { fmtNum, weekStart } from './progress';
import { bestEstimate, hypertrophyReport, REPORT_BODYWEIGHT } from './strength';
import type { BodyWeight, Exercise, SetEntry, WeekGoal, Workout } from './types';

/** The part of an advice that can be done to the routine (see apply.ts). Sets are the weekly ones to reach. */
export type Action =
  | { do: 'sets'; muscle: Trainable; target: number; up: boolean; exerciseId?: string }
  | { do: 'first'; exerciseId: string }
  | { do: 'swap'; exerciseId: string }
  | { do: 'reps'; range: [number, number] };

/** One conclusion about the training: what to do and the numbers of the user behind it. */
export interface Insight {
  id: string;
  tone: 'alerta' | 'mejora' | 'bien';
  title: string;
  why: string;
  exerciseId?: string;
  act?: Action | { do: 'soft' }; // soft = an easy week, which leaves the routine as it is
}

export interface Analysis {
  sessions: number;
  insights: Insight[]; // most important first; empty until NEEDED sessions
}

export interface AnalysisOptions {
  now?: number;
  method: Method;
  weekGoals?: Record<string, WeekGoal>; // by weekStart; this week's one decides what is worth saying
  bodyweights?: BodyWeight[];
}

export const NEEDED = 4;
const DAY = 864e5;
const WEEK = 7 * DAY;
const HISTORY = 12; // weeks looked at
const RECENT = 4; // weeks that count as «now»

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const work = (sets: SetEntry[]) => sets.filter((s) => s.done && !s.warmup);
const n1 = (n: number) => fmtNum(Math.round(n * 10) / 10);
const pct = (n: number) => `${n1(Math.abs(n) * 100)} %`;
const series = (n: number) => `${n1(n)} ${n === 1 ? 'serie' : 'series'}`;
const reps = (n: number) => `${n1(n)} ${n1(n) === '1' ? 'repetición' : 'repeticiones'}`;
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0]);

interface Session { date: number; day: string; best: number; sets: SetEntry[]; place: number }

/** Best estimated 1RM of each session, oldest first. */
function sessionsByExercise(workouts: Workout[], map: Record<string, Exercise>): Map<string, Session[]> {
  const out = new Map<string, Session[]>();
  for (const w of workouts) {
    const merged = new Map<string, SetEntry[]>();
    for (const e of w.exercises) if (map[e.exerciseId] && work(e.sets).length) merged.set(e.exerciseId, [...(merged.get(e.exerciseId) ?? []), ...work(e.sets)]);
    [...merged].forEach(([id, sets], place) => {
      out.set(id, [...(out.get(id) ?? []), { date: w.startedAt, day: new Date(w.startedAt).toDateString(), best: 0, sets, place }]);
    });
  }
  for (const [id, list] of out) {
    // A set without RIR counts as taken to failure, so mixing both ways of logging would look like a gain or a loss.
    const withRir = list.every((s) => s.sets.every((x) => x.rir !== undefined));
    for (const s of list) s.best = bestEstimate(withRir ? s.sets : s.sets.map((x) => ({ ...x, rir: undefined })), map[id], REPORT_BODYWEIGHT);
    out.set(id, list.filter((s) => s.best > 0));
  }
  return out;
}

/** Relative gain per week, from the two first sessions to the two last ones. */
function weeklyGain(list: Session[]): number | undefined {
  if (list.length < 4) return undefined;
  const weeks = (list.at(-1)!.date - list[0].date) / WEEK;
  if (weeks < 2) return undefined;
  const from = avg(list.slice(0, 2).map((s) => s.best));
  return (avg(list.slice(-2).map((s) => s.best)) / from - 1) / weeks;
}

/**
 * The weekly sets a muscle has answered best to: its weeks are split in lighter and heavier halves, and each
 * week is judged by how the strength of its exercises moved the week after.
 */
function ownVolume(muscle: Trainable, byExercise: Map<string, Session[]>, map: Record<string, Exercise>, now: number) {
  const sets = Array<number>(HISTORY).fill(0);
  const best: Record<string, number>[] = sets.map(() => ({}));
  for (const [id, list] of byExercise) {
    if (map[id].muscles[0] !== muscle) continue;
    for (const s of list) {
      const week = HISTORY - 1 - Math.floor((now - s.date) / WEEK);
      if (week < 0) continue;
      sets[week] += s.sets.length;
      best[week][id] = Math.max(best[week][id] ?? 0, s.best);
    }
  }
  const points: { sets: number; gain: number }[] = [];
  for (let w = 0; w < HISTORY - 1; w++) {
    const both = Object.keys(best[w]).filter((id) => best[w + 1][id]);
    if (both.length) points.push({ sets: sets[w], gain: avg(both.map((id) => best[w + 1][id] / best[w][id] - 1)) });
  }
  if (points.length < 8) return undefined;
  points.sort((a, b) => a.sets - b.sets);
  const half = Math.floor(points.length / 2);
  const [less, more] = [points.slice(0, half), points.slice(-half)].map((p) => ({ sets: avg(p.map((x) => x.sets)), gain: avg(p.map((x) => x.gain)) }));
  if (more.sets - less.sets < 3 || Math.abs(more.gain - less.gain) < 0.005) return undefined;
  return more.gain > less.gain ? { best: more, other: less } : { best: less, other: more };
}

/** Weight lost per week as a fraction (0.005 = 0.5 %), if it is clearly going down. */
function losingWeight(weights: BodyWeight[], now: number): number | undefined {
  const last = weights.filter((b) => b.t > now - 6 * WEEK && b.t <= now).sort((a, b) => a.t - b.t);
  if (last.length < 2) return undefined;
  const weeks = (last.at(-1)!.t - last[0].t) / WEEK;
  const rate = weeks >= 2 ? (1 - last.at(-1)!.kg / last[0].kg) / weeks : 0;
  return rate >= 0.004 ? rate : undefined;
}

/**
 * Reads the whole recent history and says what matters now. The same symptom gets a different answer depending on
 * the rest: a stalled lift can be lack of effort, too much of it, too few sets, its place in the session or a diet.
 */
export function analyse(all: Workout[], map: Record<string, Exercise>, { now = Date.now(), method, weekGoals = {}, bodyweights = [] }: AnalysisOptions): Analysis {
  const goal = weekGoals[weekStart(now)]?.focus ?? 'musculo';
  const demo = all.every((w) => w.demo === true);
  const workouts = all
    .filter((w) => (w.demo === true) === demo && w.finishedAt !== undefined && w.startedAt > now - HISTORY * WEEK && w.startedAt <= now && w.exercises.some((e) => work(e.sets).length))
    .sort((a, b) => a.startedAt - b.startedAt);
  const sessions = workouts.length;
  if (sessions < NEEDED) return { sessions, insights: [] };

  const issues: Insight[] = [];
  const good: Insight[] = [];
  const byExercise = sessionsByExercise(workouts, map);
  const name = (id: string) => map[id].name;
  const recent = workouts.filter((w) => w.startedAt > now - RECENT * WEEK);
  const weeks = Math.min(RECENT, Math.max(1, Math.ceil((now - workouts[0].startedAt) / WEEK)));
  const volume = new Map(hypertrophyReport(all, map, now, RECENT, method.landmarks).muscles.map((m) => [m.muscle, m.effectiveSets]));
  const gains = new Map([...byExercise].flatMap(([id, l]) => { const g = weeklyGain(l); return g === undefined ? [] : [[id, g] as const]; }));
  const [, rirMax] = method.rir;
  const reserve = method.rir.join('–');

  // Back from a break: nothing else is comparable yet.
  const away = Math.floor((now - workouts.at(-1)!.startedAt) / DAY);
  if (away >= 10) issues.push({ id: 'vuelta', tone: 'alerta', title: 'Vuelve suave', why: `Llevas ${away} días sin entrenar. Quita un 10 % del peso la primera sesión; en una o dos semanas estarás donde lo dejaste.` });

  // Tired: most lifts fall at once, on different days (one bad day is just a bad day).
  const active = [...byExercise].filter(([, l]) => l.length >= 3 && l.at(-1)!.date > now - 2 * WEEK);
  const drops = active.map(([id, l]) => ({ id, day: l.at(-1)!.day, drop: 1 - l.at(-1)!.best / Math.max(...l.slice(-4, -1).map((s) => s.best)) })).filter((d) => d.drop >= 0.035);
  const tired = away < 10 && drops.length >= 3 && drops.length / active.length >= 0.6 && new Set(drops.map((d) => d.day)).size >= 2;
  if (tired) issues.push({
    id: 'fatiga', tone: 'alerta', title: 'Toca una semana suave', act: { do: 'soft' },
    why: `${drops.length} de tus ${active.length} ejercicios han bajado a la vez, un ${pct(avg(drops.map((d) => d.drop)))} de media. Cuando cae todo junto suele ser cansancio, no falta de trabajo: haz la mitad de series esta semana y deja 3 en recámara.`,
  });

  const diet = losingWeight(bodyweights, now);
  if (away < 10 && !tired && goal !== 'mantener') {
    const stalls = [...byExercise].flatMap(([id, l]) => {
      const last = l.filter((s) => s.date > now - 3 * WEEK);
      const before = l.filter((s) => s.date <= now - 3 * WEEK);
      if (last.length < 2 || before.length < 2 || map[id].muscles[0] === 'cardio') return [];
      const peak = Math.max(...before.map((s) => s.best));
      return Math.max(...last.map((s) => s.best)) <= peak * 1.005 ? [{ id, last, times: l.length }] : [];
    }).sort((a, b) => b.times - a.times);

    if (stalls.length && diet) good.push({ id: 'dieta', tone: 'bien', title: 'Mantienes fuerza perdiendo peso', why: `Bajas un ${pct(diet)} de peso por semana. Que ${list(stalls.slice(0, 2).map((s) => name(s.id)))} no suba ahora es normal: aguantar el peso ya es buena señal.` });
    else for (const { id, last } of stalls.slice(0, 2)) {
      const sets = last.flatMap((s) => s.sets);
      const rirs = sets.flatMap((s) => (s.rir === undefined ? [] : [s.rir]));
      const muscle = map[id].muscles[0] as Trainable;
      const done = volume.get(muscle) ?? 0;
      const { mavLow, mavHigh } = method.landmarks[muscle];
      const place = avg(last.map((s) => s.place + 1));
      const logged = rirs.length >= sets.length / 2;
      const [title, why, act]: [string, string, Action?] =
        logged && avg(rirs) > rirMax ? ['apura más', `Lo dejas con ${reps(avg(rirs))} en recámara de media. Acércate a ${reserve} antes de cambiar nada más.`]
        : logged && rirs.filter((r) => r === 0).length / rirs.length >= 0.6 ? ['deja de ir al fallo', `${rirs.filter((r) => r === 0).length} de ${rirs.length} series fueron al fallo. Deja ${reserve} en recámara y llegarás más fresco a las siguientes.`]
        : done < mavLow && goal === 'musculo' ? ['añádele series', `El esfuerzo está bien, pero ${MUSCLES[muscle].toLowerCase()} lleva ${series(done)} por semana y tu objetivo empieza en ${mavLow}. Suma 2.`, { do: 'sets', muscle, target: Math.round(done) + 2, up: true, exerciseId: id }]
        : done > mavHigh ? ['quítale series', `${MUSCLES[muscle]} lleva ${series(done)} por semana, más de ${mavHigh}. Quita 2 o 3 y mira si vuelve a subir.`, { do: 'sets', muscle, target: Math.max(mavHigh, Math.round(done) - 3), up: false, exerciseId: id }]
        : place >= 3.5 ? ['ponlo antes', `Lo haces el ${Math.round(place)}.º de la sesión, ya cansado. Prueba a empezar por él.`, { do: 'first', exerciseId: id }]
        : !logged ? ['apunta el RIR', 'Con el RIR sabré si te falta esfuerzo o te sobra cansancio.']
        : ['cambia de variante', 'Esfuerzo, series y orden están bien. Haz un ejercicio parecido durante 4 semanas y luego vuelve a este.', { do: 'swap', exerciseId: id }];
      issues.push({ id: `freno-${id}`, tone: 'mejora', title: `${name(id)}: ${title}`, why: `Lleva 3 semanas sin subir. ${why}`, exerciseId: id, act });
    }
  }

  const sets = recent.flatMap((w) => w.exercises.flatMap((e) => (map[e.exerciseId] && map[e.exerciseId].muscles[0] !== 'cardio' ? work(e.sets) : [])));
  const rirs = sets.flatMap((s) => (s.rir === undefined ? [] : [s.rir]));
  if (sets.length >= 12 && goal !== 'mantener' && !tired) {
    const failed = rirs.filter((r) => r === 0).length / rirs.length;
    if (rirs.length / sets.length < 0.4) issues.push({ id: 'rir', tone: 'mejora', title: 'Apunta el RIR', why: `Lo tienes en ${rirs.length} de tus últimas ${sets.length} series. Es lo que me dice si te falta esfuerzo o te sobra cansancio.` });
    else if (avg(rirs) > rirMax + 0.5) issues.push({ id: 'esfuerzo', tone: 'mejora', title: 'Acércate más al fallo', why: `De media te guardas ${reps(avg(rirs))}. Con ${reserve} aprovechas mejor las mismas series.` });
    else if (failed > 0.5) issues.push({ id: 'fallo', tone: 'mejora', title: 'Demasiadas series al fallo', why: `El ${Math.round(failed * 100)} % de tus series acaban en RIR 0. Déjalo para la última de cada ejercicio y te recuperarás mejor.` });
    else good.push({ id: 'esfuerzo-bien', tone: 'bien', title: 'Buen nivel de esfuerzo', why: `De media te quedas a ${reps(avg(rirs))} del fallo.` });
  }

  if (goal === 'musculo' && away < 10 && !tired) {
    const groups: Trainable[][] = [...mainGroups, ['biceps'], ['triceps'], ['gemelos']];
    const low: (Insight & { gap: number })[] = [];
    for (const group of groups) {
      const muscle = group.reduce((a, b) => ((volume.get(b) ?? 0) > (volume.get(a) ?? 0) ? b : a));
      const label = MUSCLES[muscle];
      const now_ = volume.get(muscle) ?? 0;
      const { mavLow, mavHigh } = method.landmarks[muscle];
      const own = ownVolume(muscle, byExercise, map, now);
      const rates = [...gains].filter(([id]) => map[id].muscles[0] === muscle).map(([, g]) => g);
      const gain = rates.length ? avg(rates) : undefined;
      if (own) {
        // The user's own record beats the general range.
        const text = `En tus últimas ${HISTORY} semanas ha ido mejor con unas ${Math.round(own.best.sets)} series por semana que con ${Math.round(own.other.sets)}. Es orientativo, pero sale de tus datos.`;
        const target = Math.round(own.best.sets);
        const there = Math.abs(now_ - own.best.sets) <= 2;
        (there ? good : issues).push({ id: `tuyo-${muscle}`, tone: there ? 'bien' : 'mejora', title: there ? `${label}: has dado con tu volumen` : `${label}: a ti te va mejor con ${target} series`, why: text, ...(!there && { act: { do: 'sets', muscle, target, up: target > now_ } }) });
      } else if (now_ > mavHigh * 1.1) {
        if (gain !== undefined && gain > 0.002) good.push({ id: `alto-${muscle}`, tone: 'bien', title: `${label}: mucho volumen, pero te funciona`, why: `Haces ${series(now_)} por semana y sigues subiendo un ${pct(gain)} semanal. No lo toques mientras suba.` });
        else issues.push({ id: `alto-${muscle}`, tone: 'mejora', title: `${label}: prueba con menos series`, why: `Haces ${series(now_)} por semana y no se nota en la fuerza. Baja hacia ${mavHigh}.`, act: { do: 'sets', muscle, target: mavHigh, up: false } });
      } else if (now_ < mavLow * 0.85) {
        const step = now_ === 0 ? Math.ceil(mavLow / 2) : Math.min(mavLow, Math.max(Math.ceil(now_) + 2, Math.ceil(now_ * 1.25)));
        const going = gain !== undefined && gain > 0.005;
        low.push({
          id: `bajo-${muscle}`, tone: 'mejora', act: { do: 'sets', muscle, target: step, up: true }, gap: (1 - now_ / mavLow) * (going ? 0.5 : 1),
          title: now_ === 0 ? `Te faltan series de ${label.toLowerCase()}` : `${label}: sube a ${step} series`,
          why: now_ === 0 ? `No hay ninguna serie en las últimas ${RECENT} semanas. Empieza con ${step} a la semana.`
            : `Haces ${series(now_)} por semana. ${going ? `Aun así sube un ${pct(gain)} semanal, no hay prisa.` : step < mavLow ? `La meta es ${mavLow}, pero mejor poco a poco.` : 'Con eso llegas a tu objetivo.'}`,
        });
      }

      // Same sets, better spread. Only the sets that train the muscle directly.
      const days = new Map<string, number>();
      for (const w of recent) for (const e of w.exercises) if (map[e.exerciseId]?.muscles[0] === muscle) {
        const day = new Date(w.startedAt).toDateString();
        days.set(day, (days.get(day) ?? 0) + work(e.sets).length);
      }
      if (weeks >= 2 && days.size && days.size / weeks <= 1.25 && avg([...days.values()]) > 10) issues.push({ id: `reparte-${muscle}`, tone: 'mejora', title: `${label}: repártelo en dos días`, why: `Metes ${series(avg([...days.values()]))} en una sola sesión. Las últimas rinden menos; con la mitad en otro día aprovechas todas.` });
    }
    issues.push(...low.sort((a, b) => b.gap - a.gap).slice(0, 2).map(({ gap: _, ...i }) => i));

    if (method.reps) {
      const [lo, hi] = method.reps;
      const counts = recent.flatMap((w) => w.exercises.flatMap((e) => (map[e.exerciseId]?.mode === 'weight_reps' ? work(e.sets).flatMap((s) => (s.reps ? [s.reps] : [])) : [])));
      const under = counts.filter((r) => r < lo).length;
      const over = counts.filter((r) => r > hi).length;
      if (counts.length >= 20 && (under + over) / counts.length >= 0.5) issues.push({ id: 'reps', tone: 'mejora', title: `Llévalo a ${lo}–${hi} repeticiones`, act: { do: 'reps', range: [lo, hi] }, why: `${under + over} de tus ${counts.length} series con peso se salen, casi siempre por ${under > over ? 'abajo: quita algo de peso' : 'arriba: sube el peso'}.` });
    }
  }

  const [top] = [...gains].filter(([id, g]) => g >= 0.004 && byExercise.get(id)!.at(-1)!.date > now - 2 * WEEK).sort((a, b) => b[1] - a[1]);
  if (top) good.unshift({ id: `sube-${top[0]}`, tone: 'bien', title: `Vas lanzado en ${name(top[0])[0].toLowerCase() + name(top[0]).slice(1)}`, why: `Tu fuerza estimada sube un ${pct(top[1])} por semana. Sigue igual.`, exerciseId: top[0] });
  return { sessions, insights: [...issues.slice(0, 4), ...good.slice(0, 2)] };
}
