import type { Measure, MeasureId, Pose } from './types';

export const MEASURES: Record<MeasureId, { name: string; how: string }> = {
  cintura: { name: 'Cintura', how: 'A la altura del ombligo, sin meter tripa.' },
  pecho: { name: 'Pecho', how: 'Por la parte más ancha, al soltar el aire.' },
  hombros: { name: 'Hombros', how: 'Por la parte más ancha, con los brazos caídos.' },
  brazo: { name: 'Brazo', how: 'Doblado y apretando, por lo más ancho.' },
  cadera: { name: 'Cadera', how: 'Por la parte más ancha del glúteo.' },
  muslo: { name: 'Muslo', how: 'De pie, a media altura.' },
  gemelo: { name: 'Gemelo', how: 'De pie, por lo más ancho.' },
};
export const MEASURE_IDS = Object.keys(MEASURES) as MeasureId[];
export const validCm = (n: unknown): n is number => typeof n === 'number' && n >= 10 && n <= 250;

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** Adds the measures of a day; what was already measured that day is replaced one by one. */
export function addMeasures(log: Measure[], cm: Measure['cm'], t: number): Measure[] {
  const today = log.find((m) => sameDay(m.t, t));
  return [...log.filter((m) => m !== today), { t: today?.t ?? t, cm: { ...today?.cm, ...cm } }].sort((a, b) => a.t - b.t);
}

/** Every value of one measure, oldest first. */
export const seriesOf = (log: Measure[], id: MeasureId) => log.flatMap((m) => (m.cm[id] === undefined ? [] : [{ x: m.t, y: m.cm[id] }]));

/** Takes out the latest value of a measure (a typing mistake). */
export function dropLast(log: Measure[], id: MeasureId): Measure[] {
  const last = log.findLast((m) => m.cm[id] !== undefined);
  return log.map((m) => (m === last ? { ...m, cm: { ...m.cm, [id]: undefined } } : m)).filter((m) => Object.values(m.cm).some((v) => v !== undefined));
}

export const POSES: Record<Pose, string> = { frente: 'Frente', lado: 'Lado', espalda: 'Espalda' };

/** The name of the file says when it was taken and from where: there is no list to keep in step with the folder. */
export const photoName = (t: number, pose: Pose, uri: string) => `${t}-${pose}.${/\.(jpe?g|png|heic|webp)$/i.exec(uri)?.[1].toLowerCase() ?? 'jpg'}`;
export function readPhotoName(name: string): { t: number; pose: Pose } | undefined {
  const m = /^(\d{12,14})-(frente|lado|espalda)\.\w+$/.exec(name);
  return m ? { t: Number(m[1]), pose: m[2] as Pose } : undefined;
}

/** When a picture was really taken («2026:05:01 10:20:00»), so an old one from the gallery goes to its date. */
export function takenAt(exif: Record<string, unknown> | null | undefined, now: number): number {
  const raw = exif?.DateTimeOriginal;
  const m = typeof raw === 'string' ? /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(raw) : null;
  const t = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : NaN;
  return t > new Date(2002, 0, 1).getTime() && t <= now ? t : now;
}
