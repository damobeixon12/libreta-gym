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
