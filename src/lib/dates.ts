// Hand-rolled Spanish date formatting (Hermes' Intl locale data is not reliable on Android).
const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "lun 3 nov" (+ " 2024" if another year) (+ " · 18:05" with time). */
export function fmtDate(ms: number, time = false): string {
  const d = new Date(ms);
  let s = `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (d.getFullYear() !== new Date().getFullYear()) s += ` ${d.getFullYear()}`;
  if (time) s += ` · ${d.getHours()}:${pad(d.getMinutes())}`;
  return s;
}

export const fmtShort = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

export function fmtDuration(ms: number): string {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)} min`;
}

export const isoDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** New start and end of a finished session after moving its day or time, or setting its length. Never in the future. */
export function moveSession(w: { startedAt: number; finishedAt?: number }, p: { days?: number; hour?: number; minute?: number; minutes?: number }, now = Date.now()) {
  const d = new Date(w.startedAt);
  if (p.days) d.setDate(d.getDate() + p.days);
  if (p.hour !== undefined) d.setHours(p.hour);
  if (p.minute !== undefined) d.setMinutes(p.minute);
  const length = p.minutes !== undefined ? p.minutes * 60000 : (w.finishedAt ?? w.startedAt) - w.startedAt;
  const startedAt = d.getTime() > now ? w.startedAt : d.getTime();
  return { startedAt, finishedAt: startedAt + length };
}

export type Span = 'year' | 'month' | 'week';
/**
 * The days (at 00:00) the training calendar shows. Week and year look back from today to the same weekday / date
 * («desde el martes pasado»); the month is the whole calendar month, from the 1st to its last day.
 */
export function daysOf(span: Span, now = Date.now()): number[] {
  const d = new Date(now);
  const [y, m, day] = [d.getFullYear(), d.getMonth(), d.getDate()];
  const from = span === 'year' ? new Date(y - 1, m, day) : span === 'month' ? new Date(y, m, 1) : new Date(y, m, day - 7);
  const to = span === 'month' ? new Date(y, m + 1, 0) : new Date(y, m, day);
  const out: number[] = [];
  // One calendar day at a time, so a clock change never skips or repeats one.
  for (let i = new Date(from); i <= to; i = new Date(i.getFullYear(), i.getMonth(), i.getDate() + 1)) out.push(i.getTime());
  return out;
}

const LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const monthName = (ms: number) => LONG[new Date(ms).getMonth()];
export const monthShort = (ms: number) => MONTHS[new Date(ms).getMonth()];
export const dayShort = (ms: number) => DAYS[new Date(ms).getDay()];

/** "0:42:07" for the session clock. */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
