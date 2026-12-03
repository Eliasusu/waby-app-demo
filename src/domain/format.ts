import type { SetLog } from './logs';
import type { Exercise, TrainingItem } from './program';

/** Número con coma decimal y sin ceros de más: 12,5 · 20 · 70,6 */
export function num(n: number, maxDecimals = 1): string {
  return n.toLocaleString('es-AR', { maximumFractionDigits: maxDecimals, minimumFractionDigits: 0 });
}

export function fixed(n: number, decimals = 1): string {
  return n.toLocaleString('es-AR', { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
}

export function signed(n: number, decimals = 1): string {
  const r = Math.round(n * 10 ** decimals) / 10 ** decimals;
  const s = r > 0 ? '+' : r < 0 ? '−' : '±';
  return s + fixed(Math.abs(r), decimals);
}

/** Peso de una serie según el tipo de carga: "+20 kg", "PC" (peso corporal) o "40 kg". */
export function fmtKg(load: Exercise['load'], kg: number | undefined): string {
  if (load === 'EXTERNAL') return `${num(kg ?? 0)} kg`;
  if (!kg) return 'PC';
  return `+${num(kg)} kg`;
}

export function unitOf(item: TrainingItem): string {
  if (item.kind === 'emom') return 'reps totales';
  return item.exercise?.metricType === 'TIME' ? 's' : 'reps';
}

/** "+20 kg × 5", "12 s", "8" */
export function fmtSet(item: TrainingItem, s: SetLog): string {
  if (item.exercise?.metricType === 'TIME') return `${num(s.v, 0)} s`;
  const reps = item.kind === 'emom' ? `${s.v} reps` : String(s.v);
  if (!item.loaded || !item.exercise) return reps;
  return `${fmtKg(item.exercise.load, s.kg)} × ${reps}`;
}

/** Resumen de una sesión anterior: "+12,5 kg · 5, 5, 4" */
export function fmtSummary(item: TrainingItem, sets: SetLog[]): string {
  if (!sets.length) return '';
  const vals = sets.map((s) => s.v).join(', ');
  const unit = item.exercise?.metricType === 'TIME' ? ' s' : item.kind === 'emom' ? ' reps totales' : '';
  if (item.loaded && item.exercise) {
    const kgs = [...new Set(sets.map((s) => s.kg ?? 0))];
    const kg = kgs.length === 1 ? fmtKg(item.exercise.load, kgs[0]) : kgs.map((k) => fmtKg(item.exercise!.load, k)).join('/');
    return `${kg} · ${vals}${unit}`;
  }
  return vals + unit;
}
