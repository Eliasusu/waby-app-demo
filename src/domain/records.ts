import type { IsoDate } from './dates';
import { setsOf, type SetLog, type TrainingLog } from './logs';
import { allItems, isDeload, type Program, type TrainingItem } from './program';

/** Una serie con todo su contexto, para comparar marcas. */
export interface FlatSet {
  logId: string;
  itemKey: string;
  index: number;
  exerciseId: string;
  metric: 'REPS' | 'TIME';
  kind: TrainingItem['kind'];
  deload: boolean;
  date: IsoDate;
  at: string;
  v: number;
  kg: number;
}

export function flatten(program: Program, logs: Record<string, TrainingLog>): FlatSet[] {
  const items = allItems(program);
  const meso = new Map(program.mesocycles.map((m) => [m.id, m]));
  const out: FlatSet[] = [];
  for (const log of Object.values(logs)) {
    const m = meso.get(log.mesoId);
    const deload = m ? isDeload(m, log.week) : false;
    for (const [key, entry] of Object.entries(log.entries)) {
      const item = items.get(key);
      if (!item?.exercise) continue;
      for (const [idx, s] of Object.entries(entry.sets)) {
        if (!s || typeof s.v !== 'number') continue;
        out.push({
          logId: log.id,
          itemKey: key,
          index: Number(idx),
          exerciseId: item.exercise.id,
          metric: item.exercise.metricType,
          kind: item.kind,
          deload,
          date: log.date,
          at: s.at ?? '',
          v: s.v,
          kg: s.kg ?? 0,
        });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at) || a.index - b.index);
}

const before = (a: FlatSet, b: FlatSet) => a.date < b.date || (a.date === b.date && a.at < b.at);

/** Solo las series normales de una semana normal cuentan para récords: no la descarga ni los EMOM. */
export const countsForRecord = (s: { kind: TrainingItem['kind']; deload: boolean }) => s.kind === 'sets' && !s.deload;
const counts = countsForRecord;

/**
 * Regla única de récord en ejercicios de tiempo: superar estrictamente la mejor marca previa.
 * Igualarla no es récord y, sin marca previa (primera vez), tampoco.
 */
export const beatsTimeRecord = (seconds: number, best: number | undefined): boolean => best !== undefined && seconds > best;

/**
 * PR: una serie que ninguna serie anterior del mismo ejercicio iguala o supera.
 * - Reps: más kg para las mismas reps, o más reps con el mismo peso (o con peso corporal).
 * - Tiempo: más segundos.
 * La primera vez que hacés un ejercicio no es PR. No cuentan la descarga ni los EMOM.
 */
export function isPR(set: FlatSet, all: FlatSet[]): boolean {
  if (!counts(set)) return false;
  const prev = all.filter((p) => p !== set && p.exerciseId === set.exerciseId && counts(p) && before(p, set));
  if (prev.length === 0) return false;
  if (set.metric === 'TIME') return beatsTimeRecord(set.v, Math.max(...prev.map((p) => p.v)));
  return !prev.some((p) => p.kg >= set.kg && p.v >= set.v);
}

/** Índice rápido logId|item|serie → es PR. */
export function prIndex(program: Program, logs: Record<string, TrainingLog>): Set<string> {
  const all = flatten(program, logs);
  const out = new Set<string>();
  for (const s of all) if (isPR(s, all)) out.add(`${s.logId}|${s.itemKey}|${s.index}`);
  return out;
}

/** La sesión anterior que tiene ese ítem (o, si no hay, ese ejercicio en otro ítem). */
export function lastFor(
  program: Program,
  logs: Record<string, TrainingLog>,
  item: TrainingItem,
  excludeLogId: string,
  until: IsoDate,
): { log: TrainingLog; key: string; sets: SetLog[] } | undefined {
  const items = allItems(program);
  const candidates = Object.values(logs)
    .filter((l) => l.id !== excludeLogId && l.date <= until)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  for (const log of candidates) {
    const sets = setsOf(log.entries[item.key]);
    if (sets.length) return { log, key: item.key, sets };
  }
  if (!item.exercise) return undefined;
  for (const log of candidates) {
    for (const [key, entry] of Object.entries(log.entries)) {
      const other = items.get(key);
      if (other?.exercise?.id === item.exercise.id && other.kind === item.kind && other.loaded === item.loaded) {
        const sets = setsOf(entry);
        if (sets.length) return { log, key, sets };
      }
    }
  }
  return undefined;
}

/** Mejor tiempo sostenido en un ejercicio de tiempo, entre entrenamientos y un valor extra (el test). */
export function bestTime(all: FlatSet[], exerciseId: string, extra?: number): number | undefined {
  const vals = all.filter((s) => s.exerciseId === exerciseId && s.metric === 'TIME').map((s) => s.v);
  if (extra !== undefined) vals.push(extra);
  return vals.length ? Math.max(...vals) : undefined;
}

/** Por sesión, la serie más pesada de los ejercicios lastrados: para ver cómo subís entre tests. */
export function loadedProgress(all: FlatSet[], exerciseIds: string[]): { date: IsoDate; kg: number; reps: number[]; itemKey: string }[] {
  const byLog = new Map<string, FlatSet[]>();
  for (const s of all) {
    if (!exerciseIds.includes(s.exerciseId) || s.kg <= 0 || s.metric !== 'REPS') continue;
    const k = `${s.logId}|${s.itemKey}`;
    byLog.set(k, [...(byLog.get(k) ?? []), s]);
  }
  return [...byLog.values()]
    .map((sets) => {
      const kg = Math.max(...sets.map((s) => s.kg));
      return { date: sets[0].date, kg, reps: sets.filter((s) => s.kg === kg).map((s) => s.v), itemKey: sets[0].itemKey };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
