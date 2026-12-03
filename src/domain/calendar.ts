import { addDays, isoWeekday, mondayOf, type IsoDate } from './dates';
import { hasData, sessionId, type Settings, type TrainingLog } from './logs';
import type { Mesocycle, Program, Slot } from './program';

/** Una semana del plan con su lunes real en el calendario. */
export interface PlanWeek {
  meso: Mesocycle;
  week: number;
  start: IsoDate;
}

export interface Schedule {
  weeks: PlanWeek[];
  /** Lunes que no cuentan (pausas) dentro del rango del plan. */
  pauses: IsoDate[];
  start: IsoDate;
  end: IsoDate;
}

/** Arma el calendario: cada semana del programa en orden, salteando las pausas. */
export function buildSchedule(program: Program, settings: Pick<Settings, 'start' | 'pauses'>): Schedule {
  const pauses = new Set(settings.pauses.map(mondayOf));
  const start = mondayOf(settings.start);
  const weeks: PlanWeek[] = [];
  const usedPauses: IsoDate[] = [];
  let cursor = start;
  for (const meso of program.mesocycles) {
    for (let w = 1; w <= meso.weeks; w++) {
      while (pauses.has(cursor)) {
        usedPauses.push(cursor);
        cursor = addDays(cursor, 7);
      }
      weeks.push({ meso, week: w, start: cursor });
      cursor = addDays(cursor, 7);
    }
  }
  return { weeks, pauses: usedPauses, start, end: addDays(cursor, -1) };
}

export type Location =
  | { kind: 'week'; plan: PlanWeek; index: number }
  | { kind: 'paused'; monday: IsoDate; next?: PlanWeek }
  | { kind: 'before'; next: PlanWeek }
  | { kind: 'after' };

export function locate(s: Schedule, date: IsoDate): Location {
  const monday = mondayOf(date);
  if (monday < s.start) return { kind: 'before', next: s.weeks[0] };
  if (s.pauses.includes(monday)) return { kind: 'paused', monday, next: s.weeks.find((w) => w.start > monday) };
  const index = s.weeks.findIndex((w) => w.start === monday);
  if (index === -1) return { kind: 'after' };
  return { kind: 'week', plan: s.weeks[index], index };
}

export const findWeek = (s: Schedule, mesoId: string, week: number) =>
  s.weeks.find((w) => w.meso.id === mesoId && w.week === week);

export type SlotStatus = 'done' | 'pending' | 'skipped';

export interface SlotState {
  slot: Slot;
  id: string;
  status: SlotStatus;
  log?: TrainingLog;
  /** Fecha sugerida en el calendario (el día de la semana del slot). */
  planned: IsoDate;
}

/** Estado de cada sesión de una semana. Las que quedaron sin hacer en una semana ya pasada son "salteadas". */
export function weekSlots(plan: PlanWeek, logs: Record<string, TrainingLog>, today: IsoDate): SlotState[] {
  const weekOver = addDays(plan.start, 6) < today;
  return plan.meso.slots.map((slot) => {
    const id = sessionId(plan.meso.id, plan.week, slot.id);
    const log = logs[id];
    const status: SlotStatus = hasData(log) ? 'done' : weekOver ? 'skipped' : 'pending';
    return { slot, id, status, log, planned: addDays(plan.start, slot.weekday - 1) };
  });
}

export type Suggestion =
  | { kind: 'train'; plan: PlanWeek; state: SlotState; late: boolean }
  | { kind: 'rest'; plan: PlanWeek; next: SlotState }
  | { kind: 'weekDone'; plan: PlanWeek; next?: PlanWeek }
  | { kind: 'paused'; next?: PlanWeek }
  | { kind: 'before'; next: PlanWeek }
  | { kind: 'after' };

/**
 * Qué toca hoy. Secuencial dentro de la semana: la primera sesión pendiente, aunque su día ya haya pasado.
 * Si hoy ya entrenaste, muestra esa sesión. Si la pendiente es para más adelante en la semana, es descanso.
 */
export function suggest(s: Schedule, logs: Record<string, TrainingLog>, date: IsoDate): Suggestion {
  const loc = locate(s, date);
  if (loc.kind === 'before') return loc;
  if (loc.kind === 'after') return loc;
  if (loc.kind === 'paused') return { kind: 'paused', next: loc.next };
  const plan = loc.plan;
  const states = weekSlots(plan, logs, date);
  const trainedToday = states.find((st) => st.log && st.log.date === date && st.status === 'done');
  if (trainedToday) return { kind: 'train', plan, state: trainedToday, late: false };
  const pending = states.find((st) => st.status === 'pending');
  if (!pending) return { kind: 'weekDone', plan, next: s.weeks[loc.index + 1] };
  const wd = isoWeekday(date);
  if (pending.slot.weekday > wd) return { kind: 'rest', plan, next: pending };
  return { kind: 'train', plan, state: pending, late: pending.slot.weekday < wd };
}

/** Agrega una pausa en la semana de esa fecha. */
export function addPause(settings: Pick<Settings, 'pauses'>, date: IsoDate): IsoDate[] {
  const m = mondayOf(date);
  return settings.pauses.includes(m) ? settings.pauses : [...settings.pauses, m].sort();
}
