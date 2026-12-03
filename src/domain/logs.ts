import type { IsoDate } from './dates';

/** Una serie hecha: reps o segundos, con kg opcionales (lastre o barra). */
export interface SetLog {
  v: number;
  kg?: number;
  at: string;
}

/** Lo hecho en un ítem de la sesión. Las series van por índice ("0", "1"…) para poder guardarlas de a una. */
export interface ItemLog {
  sets: Record<string, SetLog>;
}

/** Sesión registrada: identificada por bloque, semana y slot, no por fecha (un lunes hecho el martes sigue siendo el lunes). */
export interface TrainingLog {
  id: string;
  mesoId: string;
  week: number;
  slotId: string;
  dayId: string;
  date: IsoDate;
  entries: Record<string, ItemLog>;
  updatedAt?: string;
}

/** Test de la semana: un valor por Assessment (reps o segundos). Un documento por semana. */
export interface AssessmentLog {
  id: string;
  date: IsoDate;
  label?: string;
  values: Record<string, number>;
}

export interface BodyEntry {
  date: IsoDate;
  peso?: number;
  brazo?: number;
  pecho?: number;
  muslo?: number;
  cintura?: number;
}

export interface Goal {
  key: string;
  target: number;
}

export type Theme = 'system' | 'light' | 'dark';
export type Accent = 'waby' | 'olive' | 'ocean' | 'plum' | 'mono';

export interface Settings {
  programId: string;
  start: IsoDate;
  /** Lunes de las semanas que no cuentan ("correr el plan una semana"). */
  pauses: IsoDate[];
  theme: Theme;
  accent: Accent;
}

export interface UserData {
  settings: Settings;
  logs: Record<string, TrainingLog>;
  tests: Record<string, AssessmentLog>;
  body: Record<string, BodyEntry>;
  goals: Record<string, Goal>;
}

export const sessionId = (mesoId: string, week: number, slotId: string) => `${mesoId}_s${week}_${slotId}`;
export const testId = (monday: IsoDate) => `w${monday}`;

/** Series cargadas de un ítem, en orden. */
export function setsOf(entry: ItemLog | undefined): SetLog[] {
  if (!entry) return [];
  return Object.entries(entry.sets)
    .filter(([, s]) => s && typeof s.v === 'number')
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([, s]) => s);
}

export const hasData = (log: TrainingLog | undefined) =>
  !!log && Object.values(log.entries).some((e) => setsOf(e).length > 0);
