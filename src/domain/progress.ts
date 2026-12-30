import { mondayOf, type IsoDate } from './dates';
import type { AssessmentLog, BodyEntry, Goal } from './logs';
import type { Assessment, Exercise } from './program';

/** Fila de la tabla de Prilepin para isométricos según tu máximo en segundos. */
export interface PrilepinRow {
  perSet: [number, number];
  sets: [number, number];
  total: [number, number];
}

const PRILEPIN: { max: [number, number]; row: PrilepinRow }[] = [
  { max: [26, 33], row: { perSet: [16, 20], sets: [3, 4], total: [60, 76] } },
  { max: [19, 25], row: { perSet: [12, 16], sets: [4, 5], total: [52, 65] } },
  { max: [13, 18], row: { perSet: [9, 12], sets: [4, 5], total: [45, 60] } },
  { max: [8, 12], row: { perSet: [6, 8], sets: [5, 6], total: [36, 48] } },
];

export function prilepin(maxSeconds: number | undefined): PrilepinRow | undefined {
  if (maxSeconds === undefined || maxSeconds < 8) return undefined;
  if (maxSeconds > 33) {
    const a = Math.round(maxSeconds * 0.6);
    const b = Math.round(maxSeconds * 0.7);
    return { perSet: [a, b], sets: [3, 4], total: [a * 3, b * 4] };
  }
  // Huecos entre filas (p. ej. 12,5 s): se usa la fila de abajo.
  const r = PRILEPIN.find((p) => maxSeconds >= p.max[0]);
  return r?.row;
}

export interface TestPoint {
  id: string;
  date: IsoDate;
  label?: string;
  value: number;
}

/** Historial de un Assessment, de más viejo a más nuevo. */
export function testHistory(tests: Record<string, AssessmentLog>, key: string): TestPoint[] {
  return Object.values(tests)
    .filter((t) => typeof t.values?.[key] === 'number')
    .map((t) => ({ id: t.id, date: t.date, label: t.label, value: t.values[key] }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface GoalCard {
  assessment: Assessment;
  exercise: Exercise;
  unit: 'reps' | 's';
  last?: TestPoint;
  best?: number;
  /** Cambio del último test contra el anterior. */
  delta?: number;
  goal?: Goal;
  /** 0..1 hacia la meta. */
  progress?: number;
}

export function goalCard(a: Assessment, exercise: Exercise, tests: Record<string, AssessmentLog>, rawGoal?: Goal): GoalCard {
  // Un doc `{key}` sin target numérico (meta quitada en versiones viejas) cuenta como sin meta.
  const goal = rawGoal && Number.isFinite(rawGoal.target) ? rawGoal : undefined;
  const h = testHistory(tests, a.key);
  const last = h[h.length - 1];
  const prev = h[h.length - 2];
  const best = h.length ? Math.max(...h.map((p) => p.value)) : undefined;
  const progress = goal && last ? Math.max(0, Math.min(1, last.value / goal.target)) : undefined;
  return {
    assessment: a,
    exercise,
    unit: exercise.metricType === 'TIME' ? 's' : 'reps',
    last,
    best,
    delta: last && prev ? last.value - prev.value : undefined,
    goal,
    progress,
  };
}

export interface WeekAverage {
  monday: IsoDate;
  avg: number;
  n: number;
  delta?: number;
}

/** Promedio semanal del peso (lunes a domingo). */
export function weeklyWeight(body: Record<string, BodyEntry>): WeekAverage[] {
  const by = new Map<IsoDate, number[]>();
  for (const e of Object.values(body)) {
    if (typeof e.peso !== 'number') continue;
    const k = mondayOf(e.date);
    by.set(k, [...(by.get(k) ?? []), e.peso]);
  }
  const weeks = [...by.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monday, vals]) => ({ monday, avg: vals.reduce((x, y) => x + y, 0) / vals.length, n: vals.length }));
  return weeks.map((w, i) => (i ? { ...w, delta: w.avg - weeks[i - 1].avg } : w));
}

export const MEASURES = [
  ['brazo', 'Brazo'],
  ['pecho', 'Pecho'],
  ['muslo', 'Muslo'],
  ['cintura', 'Cintura'],
] as const;
export type MeasureKey = (typeof MEASURES)[number][0];

export interface MeasureRow {
  date: IsoDate;
  values: Partial<Record<MeasureKey, number>>;
  /** Diferencia contra la primera medición (línea base). */
  deltas: Partial<Record<MeasureKey, number>>;
  ratio?: number;
}

export function measurements(body: Record<string, BodyEntry>): MeasureRow[] {
  const rows = Object.values(body)
    .filter((e) => MEASURES.some(([k]) => typeof e[k] === 'number'))
    .sort((a, b) => a.date.localeCompare(b.date));
  const first: Partial<Record<MeasureKey, number>> = {};
  return rows.map((e) => {
    const values: Partial<Record<MeasureKey, number>> = {};
    const deltas: Partial<Record<MeasureKey, number>> = {};
    for (const [k] of MEASURES) {
      const v = e[k];
      if (typeof v !== 'number') continue;
      values[k] = v;
      if (first[k] === undefined) first[k] = v;
      else deltas[k] = v - first[k]!;
    }
    const ratio = values.cintura && values.brazo ? values.cintura / values.brazo : undefined;
    return { date: e.date, values, deltas, ratio };
  });
}

export function lastWeight(body: Record<string, BodyEntry>): BodyEntry | undefined {
  return Object.values(body)
    .filter((e) => typeof e.peso === 'number')
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}
