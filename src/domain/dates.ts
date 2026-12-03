/** Fechas como strings ISO locales `YYYY-MM-DD`. Sin zonas horarias: todo es "el día del usuario". */
export type IsoDate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toIso(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseIso(s: IsoDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function today(now: Date = new Date()): IsoDate {
  return toIso(now);
}

export function addDays(s: IsoDate, n: number): IsoDate {
  const d = parseIso(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((parseIso(a).getTime() - parseIso(b).getTime()) / 86_400_000);
}

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export function isoWeekday(s: IsoDate): number {
  const wd = parseIso(s).getDay();
  return wd === 0 ? 7 : wd;
}

/** Lunes de la semana de esa fecha. */
export function mondayOf(s: IsoDate): IsoDate {
  return addDays(s, 1 - isoWeekday(s));
}

const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const WEEKDAYS_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const weekdayName = (wd: number) => WEEKDAYS[wd - 1];
export const weekdayShort = (wd: number) => WEEKDAYS_SHORT[wd - 1];

/** "jueves 3 dic" */
export function longDate(s: IsoDate): string {
  const d = parseIso(s);
  return `${WEEKDAYS[isoWeekday(s) - 1]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "3 dic" */
export function shortDate(s: IsoDate): string {
  const d = parseIso(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "3/12" */
export function dayMonth(s: IsoDate): string {
  const d = parseIso(s);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
