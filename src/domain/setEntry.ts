import { isDeload, type Mesocycle, type TrainingItem } from './program';
import type { SetLog } from './logs';
import { isPR, type FlatSet, type TestMark } from './records';

/** Primer número después de "×" ("4 × 6–8" → 6) o entre paréntesis en EMOM ("(15 reps)" → 15). */
export function suggestedReps(presc: string): number | undefined {
  const m = presc.match(/\((\d+) reps\)/) ?? presc.match(/×\s*(\d+)/) ?? presc.match(/(\d+)\s*(?:–\d+)?\s*por minuto/);
  return m ? Number(m[1]) : undefined;
}

export interface InitialSetInput {
  index: number;
  /** Series ya anotadas hoy, por índice. */
  logged: Record<number, SetLog>;
  /** Series de la última vez que se hizo el ítem. */
  lastSets?: SetLog[];
  defaultKg?: number;
  presc: string;
  time: boolean;
}

/**
 * Valores con los que abre la hoja de una serie: la propia si ya existe; si no, la anterior de hoy
 * (o la última anotada); si no, la misma serie de la última vez; si no, el default del ejercicio.
 */
export function initialSetValues({ index, logged, lastSets, defaultKg, presc, time }: InitialSetInput): { kg: number; v: number } {
  const cur = logged[index];
  const prevHere = logged[index - 1] ?? Object.values(logged).pop();
  const prevTime = lastSets?.[index] ?? lastSets?.[lastSets.length - 1];
  const src = cur ?? prevHere ?? prevTime;
  return {
    kg: src?.kg ?? defaultKg ?? 0,
    v: src?.v ?? suggestedReps(presc) ?? (time ? 10 : 5),
  };
}

export interface BuildSetInput {
  item: TrainingItem;
  meso: Mesocycle;
  week: number;
  logId: string;
  index: number;
  date: string;
  /** Instante del guardado (ISO). Se usa solo si la serie no existía. */
  now: string;
  /** `at` de la serie ya anotada en ese índice, si la hay: se conserva. */
  existingAt?: string;
  value: { kg?: number; v: number };
  /** Todas las series anotadas (`flatten`). */
  flat: FlatSet[];
  /** Marcas de los tests (`testMarks`): cuentan como marca previa en ejercicios de tiempo. */
  marks?: TestMark[];
}

/** Arma la serie a guardar y dice si es récord (misma definición que `isPR`). */
export function buildSetSave(input: BuildSetInput): { set: SetLog; isRecord: boolean } {
  const { item, meso, week, logId, index, date, now, existingAt, value, flat, marks } = input;
  const ex = item.exercise!;
  const at = existingAt ?? now;
  const set: SetLog = { v: value.v, at, ...(value.kg !== undefined ? { kg: value.kg } : {}) };
  const candidate: FlatSet = {
    logId,
    itemKey: item.key,
    index,
    exerciseId: ex.id,
    metric: ex.metricType,
    kind: item.kind,
    deload: isDeload(meso, week),
    date,
    at,
    v: value.v,
    kg: value.kg ?? 0,
  };
  const others = flat.filter((f) => !(f.logId === logId && f.itemKey === item.key && f.index === index));
  return { set, isRecord: isPR(candidate, [...others, candidate], marks) };
}
