import { describe, expect, it } from 'vitest';
import { PROGRAMS, flatten, sessionId, type TrainingLog } from './index';
import { buildSetSave, initialSetValues, suggestedReps } from './setEntry';

const program = PROGRAMS['calistenia-elias'];
const [base] = program.mesocycles;
const find = (m: typeof base, pred: (i: (typeof base.days)[string]['items'][number]) => boolean) => {
  for (const d of Object.values(m.days)) for (const i of d.items) if (pred(i)) return i;
  throw new Error('item no encontrado');
};
const timeItem = find(base, (i) => i.kind === 'sets' && i.exercise?.metricType === 'TIME');
const repsItem = find(base, (i) => i.kind === 'sets' && i.exercise?.metricType === 'REPS' && !i.loaded);
const deloadWeek = base.deloadWeek;
const normalWeek = deloadWeek === 1 ? 2 : 1;

const mkLog = (item: typeof timeItem, week: number, date: string, sets: Record<string, { v: number; kg?: number; at: string }>): TrainingLog => ({
  id: sessionId(base.id, week, 'x'),
  mesoId: base.id,
  week,
  slotId: 'x',
  dayId: 'x',
  date,
  entries: { [item.key]: { sets } },
});

describe('suggestedReps', () => {
  it('toma el primer número tras ×, el de EMOM entre paréntesis y el "por minuto"', () => {
    expect(suggestedReps('4 × 6–8')).toBe(6);
    expect(suggestedReps('3 × 12')).toBe(12);
    expect(suggestedReps('10 min EMOM (15 reps)')).toBe(15);
    expect(suggestedReps('8–10 por minuto')).toBe(8);
    expect(suggestedReps('al fallo')).toBeUndefined();
  });
});

describe('initialSetValues', () => {
  const base_ = { presc: '4 × 6–8', time: false };
  it('usa los defaults si no hay nada', () => {
    expect(initialSetValues({ ...base_, index: 0, logged: {} })).toEqual({ kg: 0, v: 6 });
    expect(initialSetValues({ ...base_, index: 0, logged: {}, defaultKg: 20, presc: 'libre' })).toEqual({ kg: 20, v: 5 });
    expect(initialSetValues({ presc: 'libre', time: true, index: 0, logged: {} })).toEqual({ kg: 0, v: 10 });
  });
  it('prefiere la serie propia, luego la anterior de hoy, luego la última vez', () => {
    const logged = { 0: { v: 8, kg: 5, at: 'a' }, 1: { v: 7, kg: 5, at: 'b' } };
    expect(initialSetValues({ ...base_, index: 1, logged })).toEqual({ kg: 5, v: 7 });
    expect(initialSetValues({ ...base_, index: 2, logged })).toEqual({ kg: 5, v: 7 });
    expect(initialSetValues({ ...base_, index: 3, logged })).toEqual({ kg: 5, v: 7 });
    const lastSets = [{ v: 9, at: 'x' }, { v: 4, kg: 2, at: 'y' }];
    expect(initialSetValues({ ...base_, index: 0, logged: {}, lastSets })).toEqual({ kg: 0, v: 9 });
    expect(initialSetValues({ ...base_, index: 5, logged: {}, lastSets })).toEqual({ kg: 2, v: 4 });
  });
  it('con una serie anterior sin kg usa el default del ejercicio', () => {
    expect(initialSetValues({ ...base_, index: 1, logged: { 0: { v: 3, at: 'a' } }, defaultKg: 10 })).toEqual({ kg: 10, v: 3 });
  });
});

describe('buildSetSave', () => {
  const logId = sessionId(base.id, normalWeek, 'x');
  const common = { meso: base, week: normalWeek, logId, index: 0, date: '2026-11-10', now: '2026-11-10T10:00:00.000Z' };

  it('arma la serie con at nuevo o conservando el existente, y kg solo si viene', () => {
    const a = buildSetSave({ ...common, item: repsItem, value: { v: 8 }, flat: [] });
    expect(a.set).toEqual({ v: 8, at: common.now });
    expect(a.set).not.toHaveProperty('kg');
    const b = buildSetSave({ ...common, item: repsItem, existingAt: 'viejo', value: { v: 8, kg: 5 }, flat: [] });
    expect(b.set).toEqual({ v: 8, kg: 5, at: 'viejo' });
  });

  it('la primera vez no es récord', () => {
    expect(buildSetSave({ ...common, item: repsItem, value: { v: 8 }, flat: [] }).isRecord).toBe(false);
  });

  it('supera una serie anterior: récord; iguala: no', () => {
    const prevLog = mkLog(repsItem, normalWeek, '2026-11-03', { '0': { v: 8, at: '2026-11-03T10:00:00Z' } });
    prevLog.id = 'prev';
    const flat = flatten(program, { prev: prevLog });
    expect(buildSetSave({ ...common, item: repsItem, value: { v: 9 }, flat }).isRecord).toBe(true);
    expect(buildSetSave({ ...common, item: repsItem, value: { v: 8 }, flat }).isRecord).toBe(false);
    expect(buildSetSave({ ...common, item: repsItem, value: { v: 7 }, flat }).isRecord).toBe(false);
  });

  it('al reeditar una serie no se compara contra sí misma', () => {
    const own = mkLog(repsItem, normalWeek, '2026-11-10', { '0': { v: 8, at: '2026-11-10T09:00:00Z' } });
    const flat = flatten(program, { [own.id]: own });
    expect(buildSetSave({ ...common, item: repsItem, existingAt: '2026-11-10T09:00:00Z', value: { v: 8 }, flat }).isRecord).toBe(false);
  });

  it('en tiempo, solo superar estrictamente la mejor es récord', () => {
    const prevLog = mkLog(timeItem, normalWeek, '2026-11-03', { '0': { v: 20, at: '2026-11-03T10:00:00Z' } });
    prevLog.id = 'prev';
    const flat = flatten(program, { prev: prevLog });
    expect(buildSetSave({ ...common, item: timeItem, value: { v: 21 }, flat }).isRecord).toBe(true);
    expect(buildSetSave({ ...common, item: timeItem, value: { v: 20 }, flat }).isRecord).toBe(false);
  });

  it('en semana de descarga nunca es récord', () => {
    const prevLog = mkLog(timeItem, normalWeek, '2026-11-03', { '0': { v: 20, at: '2026-11-03T10:00:00Z' } });
    prevLog.id = 'prev';
    const flat = flatten(program, { prev: prevLog });
    expect(buildSetSave({ ...common, week: deloadWeek, item: timeItem, value: { v: 40 }, flat }).isRecord).toBe(false);
  });
});
