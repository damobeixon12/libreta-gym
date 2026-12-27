import { HELP } from '../data/help';
import { fmtDate } from './dates';
import { analyse, type Insight } from './insights';
import { GROUPS, MUSCLES } from './labels';
import type { Method, Trainable } from './method';
import { USUAL, agenda, DAY_NAMES, dayGroups, scheduled, splitOf, SPLITS, weeklySets } from './plan';
import { exerciseHistory, fmtNum, summarizeSets } from './progress';
import { norm } from './search';
import { hypertrophyReport } from './strength';
import { defaultRange, progressionHint } from './training';
import type { BodyWeight, Exercise, Routine, WeekGoal, Workout } from './types';

export interface AskData {
  workouts: Workout[];
  routines: Routine[];
  weekGoals: Record<string, WeekGoal>;
  bodyweights: BodyWeight[];
}

const n1 = (n: number) => fmtNum(Math.round(n * 10) / 10);
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);
const join = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0] ?? '');

const stem = (w: string) => w.replace(/s$/, '');
// Words that many exercises share: on their own they do not name one.
const COMMON = new Set([
  'maquina', 'barra', 'mancuernas', 'mancuerna', 'polea', 'agarre', 'sentado', 'tumbado', 'series', 'serie', 'peso', 'cuerpo', 'para', 'como', 'este', 'esta', 'mejor', 'ejercicio',
  'sobre', 'tengo', 'hago', 'sube', 'entre', 'bien', ...GROUPS.flatMap((g) => norm(g.label).split(' ')), ...Object.values(MUSCLES).map(norm),
].map(stem));

/** Whether two words are the same but for one letter typed wrong, missing, extra or swapped. */
function typo(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  // Another letter only counts inside a long word: «falta» is not «falto», nor «bueno» «sueño».
  return (a.length >= 6 && x.length > 1 && x.slice(1) === y.slice(1)) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** Of these exercises, the ones the question names, best match first. */
export function named(question: string, ids: string[], map: Record<string, Exercise>): string[] {
  const all = norm(question).split(' ').map(stem).filter((w) => w.length >= 4);
  const words = all.filter((w) => !COMMON.has(w));
  const weak = all.filter((w) => COMMON.has(w)); // «mancuernas», «cuádriceps»: only to tell two apart
  const found = [...new Set(ids)].filter((id) => map[id]).map((id) => {
    const own = [map[id].name, ...(map[id].aliases ?? [])].map((n) => norm(n).split(' ').map(stem)).map((n) => ({ hits: words.filter((w) => n.some((x) => typo(x, w))).length, weak: weak.filter((w) => n.includes(w)).length, at: n.findIndex((x) => words.some((w) => typo(x, w))), size: n.length }));
    return { id, ...own.sort((a, b) => b.hits - a.hits || b.weak - a.weak || a.at - b.at || a.size - b.size)[0] };
    // «La prensa» is the leg press before the calf raise done on it: the earlier in the name, the more it is about it.
  }).filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits || b.weak - a.weak || a.at - b.at);
  return found.filter((x) => x.hits === found[0].hits && x.weak === found[0].weak && x.at === found[0].at).sort((a, b) => a.size - b.size).map((x) => x.id);
}

/** Up to three exercises that train the same, each on different equipment; the ones the user already does come first. */
export function swaps(id: string, map: Record<string, Exercise>, own: Set<string>): string[] {
  const ex = map[id];
  const words = (e: Exercise) => norm(e.name).split(' ').map(stem);
  const mine = words(ex);
  const near = Object.values(map).filter((e) => e.id !== id && !e.archived && e.muscles[0] === ex.muscles[0] && e.mode === ex.mode).map((e) => {
    const w = words(e);
    const angle = ['inclinado', 'declinado', 'sentado', 'tumbado'].filter((a) => mine.includes(a) !== w.includes(a)).length;
    return { e, score: (w[0] === mine[0] ? 4 : 0) + e.muscles.filter((m) => ex.muscles.includes(m)).length - angle + (own.has(e.id) ? 1.5 : 0) + (!e.uni === !ex.uni ? 0.5 : 0) - w.length / 10 + (USUAL.has(e.id) ? 2 : 0) - (e.equipment === 'bandas' ? 3 : 0) };
  }).sort((a, b) => b.score - a.score);
  const out: Exercise[] = [];
  for (const { e } of near) if (out.length < 3 && !out.some((o) => o.equipment === e.equipment)) out.push(e);
  return out.map((e) => e.id);
}

/** Starts of words («cansad» = cansado, cansada) or whole phrases, forgiving a typo in the long ones. */
const has = (q: string, ...roots: string[]) => roots.some((r) => ` ${q}`.includes(` ${r}`) || (!r.includes(' ') && r.length >= 5 && q.split(' ').some((w) => typo(w.slice(0, r.length), r) || typo(w, r))));
const tell = (i: Insight) => `${i.title}. ${i.why}`;

// Questions with the same answer for everybody. Each one: the words that call it, and what to say.
const KNOWN: [string[], string][] = [
  [['rir', 'recamara'], 'El RIR son las repeticiones que te guardas al acabar una serie: RIR 2 es que podrías haber hecho 2 más y RIR 0 es llegar al fallo.'],
  [['1rm', 'fuerza estimada'], 'La fuerza estimada (1RM) es el peso con el que podrías hacer una sola repetición. La app la calcula con el peso, las repeticiones y el RIR de tus series.'],
  [['superserie'], 'Una superserie son dos ejercicios seguidos sin descanso entre ellos. Ahorra tiempo y va bien con músculos que no se estorban, como bíceps y tríceps.'],
  [['descanso entre', 'descansar entre', 'descanso entre series', 'cuanto descans', 'cuanto debo descansar'], 'Descansa unos 3 minutos en los básicos pesados y entre 1 y 2 en el resto. El contador de la app ya lo hace así.'],
  [['cardio', 'correr', 'cinta'], 'Si buscas músculo, haz primero las pesas y luego el cardio, o ponlo en otro momento del día. Así llegas fresco a las series.'],
  [['me salto', 'saltarme', 'saltar un dia', 'falto', 'no puedo ir'], 'Saltarte un día suelto no te quita progreso. Recupera esa sesión otro día o sigue con la que toque.'],
  [['cansad', 'agotad', 'sin fuerza', 'sin energia'], 'Si es un día suelto, entrena con algo menos de peso o de series y ya está. Si llevas una o dos semanas así, haz la mitad de series durante una semana, duerme y come bien.'],
  [['agujeta'], 'Con agujetas suaves puedes entrenar, mejor otro músculo o con menos peso. Si te duele al moverte normal, dale un día más a esa zona.'],
  [['creatina'], 'La creatina monohidrato, de 3 a 5 gramos al día, todos los días. La hora da igual. Si tienes algún problema de riñón, pregunta antes a tu médico.'],
  [['dormir', 'duermo', 'sueno'], 'Para recuperarte bien, intenta dormir entre 7 y 9 horas. Si duermes poco varios días seguidos, es normal que baje tu fuerza.'],
  [['respir'], 'Coge aire antes de bajar el peso, mantén el abdomen firme y suéltalo al subir, al pasar lo más duro.'],
  [['perder grasa', 'definir', 'definicion', 'volumen limpio', 'recompos'], 'Se puede perder grasa y ganar músculo a la vez, sobre todo si empiezas o vuelves tras un parón. Come un poco menos de lo que gastas, llega a tu proteína y no bajes el peso de las barras.'],
  [['calentar', 'calentamiento', 'caliento'], 'Antes de tu primer ejercicio haz 2 o 3 series subiendo el peso poco a poco, sin cansarte. En los siguientes suele bastar con una. Apúntalas con «+ Calentamiento» y no contarán como series de trabajo.'],
  [['maquinas o', 'peso libre', 'pesos libres'], 'Para ganar músculo, máquinas y peso libre funcionan igual de bien si te acercas al fallo. Elige el que te deje notar el músculo y subir peso con comodidad.'],
];

/** The answer about the app itself whose key has most words in the question. */
export function appHelp(question: string): string | undefined {
  const q = norm(question);
  let best = 0;
  let text: string | undefined;
  for (const { k, t } of HELP) for (const key of k) {
    const words = key.split(' ');
    const size = key.split(/[ _]/).length;
    if (size > best && words.every((w) => has(q, ...w.replaceAll('_', ' ').split('|')))) [best, text] = [size, t];
  }
  return text;
}

/** The app has the answers; this finds which one is being asked for. Empty = it does not know. */
export function answer(question: string, d: AskData, map: Record<string, Exercise>, method: Method, now = Date.now()): string[] {
  const q = norm(question);
  const help = appHelp(question);
  // «Me molesta el sonido» is about the app, not an injury.
  if ((!help && has(q, 'molest')) || has(q, 'duele', 'dolor', 'lesion', 'pincha', 'me ha dado un tiron', 'me he hecho dano'))
    return ['Para ese ejercicio y no entrenes con dolor. Yo no puedo saber qué tienes: si es fuerte, no se va en unos días o te despierta por la noche, que lo vea un médico o un fisio. Mientras tanto, entrena lo que no te moleste.'];
  if (help) return [help];

  const facts: string[] = KNOWN.filter(([k]) => has(q, ...k)).map(([, t]) => t);
  const done = d.workouts.filter((w) => w.finishedAt !== undefined && w.startedAt <= now).sort((a, b) => b.startedAt - a.startedAt);
  const report = hypertrophyReport(d.workouts, map, now, 4, method.landmarks);
  const { insights } = analyse(d.workouts, map, { now, method, weekGoals: d.weekGoals, bodyweights: d.bodyweights });
  const [r] = d.routines;

  if (has(q, 'proteina')) {
    const kg = d.bodyweights.at(-1)?.kg;
    facts.push(`Para ganar músculo suele bastar con 1,6 a 2,2 gramos de proteína por kilo de peso al día.${kg ? ` Con tus ${n1(kg)} kg, son entre ${Math.round(kg * 1.6)} y ${Math.round(kg * 2.2)} gramos.` : ''} Si tienes algún problema de riñón, pregunta antes a tu médico.`);
  }

  const when = has(q, 'hoy', 'toca', 'dia de descanso', 'cuando descanso', 'manana', 'proximo entren', 'siguiente entren', 'siguiente sesion');
  if (when) {
    const a = agenda(d.routines, d.workouts, now);
    if (!a.fixed) facts.push(r ? 'Tu rutina no tiene días puestos. Ponlos en Editar y te diré qué toca cada día.' : 'No tienes rutina guardada. Créala en Entrenar.');
    else {
      const today = a.today.map((p) => `${p.day.name} (${dayGroups(p.day, map).toLowerCase()})`);
      const left = a.today.some((p) => !p.done);
      facts.push(!today.length ? 'Hoy descansas.' : left ? `Hoy, ${DAY_NAMES[new Date(now).getDay()]}, toca ${join(today)}.` : `Hoy tocaba ${join(today)} y ya lo has hecho.`);
      if (a.next) facts.push(`${a.next.inDays === 1 ? 'Mañana' : `El ${DAY_NAMES[(new Date(now).getDay() + a.next.inDays) % 7]}`} toca ${a.next.day.name}.`);
      if (a.pending) facts.push(`Esta semana te has saltado ${a.pending.day.name}, que iba el ${DAY_NAMES[a.pending.weekday]}. Puedes recuperarlo un día de descanso.`);
    }
  }

  if (has(q, 'rutina', 'division', 'split', 'reparto', 'dias entreno', 'upper', 'ppl', 'push') && r) {
    const split = splitOf(r, map);
    facts.push(`Tu rutina «${r.name}» tiene ${r.days.length} sesiones${split ? ` y es ${SPLITS[split].name}` : ''}: ${join(r.days.map((x) => x.name))}.`);
    const short = (Object.entries(weeklySets(r.days, map)) as [keyof typeof MUSCLES, number][]).filter(([m, n]) => m !== 'cardio' && n < method.landmarks[m].mavLow).map(([m, n]) => `${lower(MUSCLES[m])} (${n1(n)} de ${method.landmarks[m as Trainable].mavLow})`);
    facts.push(short.length ? `Tal como está escrita, se quedan cortos de series por semana: ${join(short.slice(0, 4))}.` : 'Tal como está escrita, todos los músculos que trabaja llegan a su objetivo de series.');
    if (!scheduled(r) && !r.free) facts.push('Le falta decir qué día haces cada sesión.');
  }

  // «Espalda» and «pierna» are several muscles: the ones never trained are left out, unless all are.
  const direct = (m: keyof typeof MUSCLES) => has(q, norm(MUSCLES[m]).replace(/s$/, ''));
  const group = report.muscles.filter(({ muscle: m }) => direct(m) || GROUPS.some((g) => g.muscles.some((x) => x === m) && has(q, norm(g.label).replace(/s$/, ''))));
  const muscles = group.some((m) => m.effectiveSets > 0) ? group.filter((m) => m.effectiveSets > 0) : group.slice(0, 1);
  const doneIds = done.flatMap((w) => w.exercises.map((e) => e.exerciseId));
  const swap = has(q, 'ocupad', 'sustitu', 'alternativa', 'en lugar', 'en vez', 'cambiar el', 'cambiar la', 'cambio el', 'cambio la', 'otro ejercicio', 'parecido', 'no hay', 'no tengo', 'no esta la', 'no esta el');
  const mine = named(question, doneIds, map);
  const [first] = mine.length ? mine : named(question, Object.keys(map).filter((id) => !map[id].archived), map);
  if (swap && first) {
    const other = swaps(first, map, new Set(doneIds));
    if (other.length) return [`En lugar de ${lower(map[first].name)} puedes hacer ${join(other.map((id) => lower(map[id].name))).replace(/ y (?=[^y]*$)/, ' o ')}. Trabajan lo mismo. Mantén las series y las repeticiones, y ajusta el peso con la primera serie.`];
  }
  const exercises = mine.slice(0, 2);
  if (!exercises.length && !when) for (const m of muscles.slice(0, 5)) {
    const name = MUSCLES[m.muscle];
    const about = muscles.length > 2 ? [] : insights.filter((i) => [`tuyo-${m.muscle}`, `reparte-${m.muscle}`].includes(i.id) || (i.exerciseId && map[i.exerciseId].muscles[0] === m.muscle));
    const sets = `${n1(m.effectiveSets)} ${n1(m.effectiveSets) === '1' ? 'serie' : 'series'} por semana y tu objetivo va de ${m.mavLow} a ${m.mavHigh}`;
    facts.push(
      m.effectiveSets === 0 ? `${name}: en las últimas 4 semanas no has hecho ninguna serie. Tu objetivo va de ${m.mavLow} a ${m.mavHigh} por semana.`
      : m.effectiveSets < m.mavLow ? `${name}: te quedas corto. Haces ${sets}. Súbelas poco a poco, 2 más cada semana.`
      : m.effectiveSets <= m.mavHigh ? `${name}: sí, haces suficiente. Haces ${sets}.`
      : `${name}: haces más de lo necesario. Haces ${sets}.`);
    facts.push(...about.slice(0, 2).map(tell));
  }

  for (const id of exercises) {
    const ex = map[id];
    const [last, before] = exerciseHistory(done, id);
    if (!last) continue;
    const t = report.exercises.find((e) => e.exerciseId === id);
    const why = insights.find((i) => i.exerciseId === id);
    const next = progressionHint(last.entry.sets, defaultRange(ex, method), ex, undefined, method.rir[1]);
    const trend = t && (Math.abs(t.perWeekPct) < 0.3 ? 'Tu fuerza está igual este mes.' : `Tu fuerza ${t.perWeekPct > 0 ? 'sube' : 'baja'} un ${n1(Math.abs(t.perWeekPct))} % por semana.`);
    facts.push([
      `${ex.name}: la última vez, el ${fmtDate(last.workout.startedAt)}, hiciste ${summarizeSets(last.entry.sets, ex.mode)}.`,
      before && `La anterior, el ${fmtDate(before.workout.startedAt)}: ${summarizeSets(before.entry.sets, ex.mode)}.`,
      // The analysis knows more than the last session: with both, they could say opposite things.
      why ? tell({ ...why, title: why.title.split(': ').at(-1)![0].toUpperCase() + why.title.split(': ').at(-1)!.slice(1) }) : trend,
      !why && next && `Para la próxima: ${lower(next.text.replace('⬆ ', ''))}.`,
    ].filter(Boolean).join(' '));
  }

  if (has(q, 'peor', 'mejor ejercicio', 'que ejercicio', 'cual sube', 'cuales suben') && report.exercises.length > 1) {
    const [top, low] = [report.exercises[0], report.exercises.at(-1)!];
    const say = (p: number) => (Math.abs(p) < 0.3 ? 'está igual' : `${p > 0 ? 'sube' : 'baja'} un ${n1(Math.abs(p))} % por semana`);
    facts.push(`Tu mejor ejercicio este mes es ${lower(top.name)}, que ${say(top.perWeekPct)}. El que peor va es ${lower(low.name)}, que ${say(low.perWeekPct)}.`);
  }

  if (!facts.length && !muscles.length && first) facts.push(`No has apuntado todavía ${lower(map[first].name)}.`);

  if (has(q, 'falta', 'me dejo', 'descuid', 'olvid', 'flojo', 'pocas series')) {
    const low = report.muscles.filter((m) => m.effectiveSets < m.mavLow && Object.keys(weeklySets(r?.days ?? [], map)).concat(doneIds.flatMap((id) => map[id]?.muscles[0] ?? [])).includes(m.muscle));
    if (done.length) facts.push(low.length ? `Te quedas corto en ${join(low.slice(0, 4).map((m) => `${lower(MUSCLES[m.muscle])} (${n1(m.effectiveSets)} de ${m.mavLow} series por semana)`))}.` : 'Todos los músculos que entrenas llegan a su objetivo de series.');
  }

  if (has(q, 'peso corporal', 'adelgaz', 'engord', 'bascula', 'subido de peso', 'bajado de peso', 'he perdido', 'he ganado') || q === 'cuanto peso') {
    const w = d.bodyweights;
    facts.push(w.length ? `Tu último peso es ${n1(w.at(-1)!.kg)} kg, del ${fmtDate(w.at(-1)!.t)}.${w.length > 1 ? ` El primero que apuntaste, el ${fmtDate(w[0].t)}, fue ${n1(w[0].kg)} kg.` : ''}` : 'Todavía no has apuntado tu peso. Puedes hacerlo en Progreso › Cuerpo.');
  }

  if (has(q, 'ultimo entren', 'ultima sesion', 'ayer') && done[0])
    facts.push(`Tu último entreno fue «${done[0].name}», el ${fmtDate(done[0].startedAt)}: ${join(done[0].exercises.flatMap((e) => (map[e.exerciseId] ? [lower(map[e.exerciseId].name)] : [])))}.`);

  const general = has(q, 'como voy', 'que tal', 'progres', 'mejoro', 'mejorar', 'cambi', 'consejo', 'fallo', 'estanc', 'avanz', 'recomiend', 'que hago', 'semana', 'fuerza', 'resum', 'analiz');
  if (general && (!facts.length || has(q, 'cambi', 'mejorar'))) {
    const known = new Set(facts);
    if (!done.length) facts.push('Todavía no has apuntado ningún entreno. Apunta unos cuantos y te diré cómo vas.');
    else {
      if (!facts.length) facts.push(`Llevas ${done.filter((w) => w.startedAt > now - 28 * 864e5).length} entrenos en las últimas 4 semanas.`);
      const good = insights.filter((i) => i.tone === 'bien');
      const rest = insights.filter((i) => i.tone !== 'bien');
      facts.push(...[...rest.slice(0, 2), ...(rest.length < 2 || !known.size ? good.slice(0, 1) : [])].map(tell).filter((t) => !known.has(t)));
      if (!insights.length) facts.push('Aún no tengo entrenos suficientes para sacar conclusiones.');
    }
  }
  return facts;
}

/** «¿Y espalda?», «¿y la anterior?»: what does not stand on its own is read together with the question before. */
export function reply(question: string, before: string | undefined, ...rest: [AskData, Record<string, Exercise>, Method, number?]): string[] {
  const alone = answer(question, ...rest);
  const q = norm(question);
  const follows = /^(y|e|pero|entonces|por ?que|porq|cuant[oa]s?)\b/.test(q) && q.split(' ').length <= 5;
  return alone.length || !before || !follows ? alone : answer(`${before} ${question}`, ...rest);
}

/** Questions worth asking now, built from what the analysis sees. */
export function ideas(d: AskData, map: Record<string, Exercise>, method: Method, now = Date.now()): string[] {
  const { insights } = analyse(d.workouts, map, { now, method, weekGoals: d.weekGoals, bodyweights: d.bodyweights });
  const stuck = insights.find((i) => i.id.startsWith('freno-') && i.exerciseId);
  const isNew = !d.workouts.some((w) => w.finishedAt);
  return [
    ...(isNew ? ['¿Cómo empiezo?'] : []),
    ...(d.routines.some(scheduled) ? ['¿Qué me toca hoy?'] : []),
    ...(!isNew ? ['¿Cómo voy?', '¿Qué músculo me falta?'] : []),
    ...(stuck ? [`¿Por qué no sube mi ${lower(map[stuck.exerciseId!].name)}?`] : []),
    ...(d.routines.length ? ['¿Qué cambiarías de mi rutina?'] : []),
    'Está ocupada la prensa, ¿qué hago?',
    '¿Cuánta proteína necesito?',
    '¿Cómo funciona la app?',
    '¿Qué son los rangos?',
    '¿Cómo hago una copia?',
  ];
}
