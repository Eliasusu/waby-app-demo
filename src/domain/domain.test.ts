import { describe, expect, it } from 'vitest';
import legacyJson from './fixtures/legacy-sample.json';
import {
  PROGRAMS,
  addPause,
  beatsTimeRecord,
  bestTime,
  countsForRecord,
  buildSchedule,
  convertLegacy,
  flatten,
  fmtSet,
  glossaryFor,
  isPR,
  lastFor,
  locate,
  measurements,
  prescFor,
  prilepin,
  sessionId,
  setsFor,
  suggest,
  testMarks,
  weeklyWeight,
  type FlatSet,
  type TrainingLog,
} from './index';

const program = PROGRAMS['calistenia-elias'];
const settings = { start: '2026-10-26', pauses: [] as string[] };
const [base, fuerza] = program.mesocycles;
const day = (m: typeof base, d: string) => m.days[d];
const item = (m: typeof base, d: string, key: string) => day(m, d).items.find((i) => i.key === key)!;

function log(mesoId: string, week: number, slotId: string, dayId: string, date: string, entries: TrainingLog['entries'] = { x: { sets: { 0: { v: 1, at: date } } } }): TrainingLog {
  return { id: sessionId(mesoId, week, slotId), mesoId, week, slotId, dayId, date, entries };
}

describe('programa', () => {
  it('carga y resuelve plantillas', () => {
    expect(program.mesocycles.map((m) => m.id)).toEqual(['base', 'fuerza', 'resistencia']);
    expect(item(fuerza, 'L', 'rdl').exercise?.id).toBe('rdl_bstance');
    expect(item(fuerza, 'S', 'hspu').tag).toBe('2');
    expect(item(fuerza, 'V', 'fz_dom_bw').loaded).toBe(false);
    expect(item(base, 'A', 'dom').loaded).toBe(true);
    expect(item(base, 'A', 'rdl').guide).toBe('rodilla');
  });

  it('series y prescripción por semana, con descarga', () => {
    expect(setsFor(item(base, 'A', 'dom'), base, 3)).toBe(4);
    expect(setsFor(item(base, 'A', 'dom'), base, 6)).toBe(2);
    expect(setsFor(item(base, 'A', 'rdl'), base, 6)).toBe(2);
    expect(setsFor(item(fuerza, 'Mi', 'fz_dom_7'), fuerza, 4)).toBe(5);
    expect(setsFor(item(fuerza, 'Mi', 'fz_dom_7'), fuerza, 7)).toBe(3);
    expect(setsFor(item(fuerza, 'L', 'fz_dom_emom'), fuerza, 3)).toBe(1);
    expect(prescFor(item(fuerza, 'V', 'fz_dom_bw'), fuerza, 7)).toBe('Test: 1 serie al máximo');
    expect(prescFor(item(base, 'B', 'hspu'), base, 6)).toBe('2 × 3');
  });

  it('glosario por ejercicio', () => {
    const terms = glossaryFor(program, 'Peso muerto rumano B-stance', 'EMOM alternado').map((t) => t[0]);
    expect(terms).toContain('B-stance');
    expect(terms).toContain('Peso muerto rumano');
    expect(terms).toContain('EMOM');
  });
});

describe('calendario', () => {
  it('los bloques arrancan en las fechas de la rutina original', () => {
    const s = buildSchedule(program, settings);
    expect(s.weeks.find((w) => w.meso.id === 'fuerza' && w.week === 1)?.start).toBe('2026-12-07');
    expect(s.weeks.find((w) => w.meso.id === 'resistencia' && w.week === 1)?.start).toBe('2027-01-25');
    const loc = locate(s, '2026-12-03');
    expect(loc.kind === 'week' && [loc.plan.meso.id, loc.plan.week]).toEqual(['base', 6]);
  });

  it('una pausa corre todo lo que viene una semana', () => {
    const pauses = addPause({ pauses: [] }, '2026-12-16');
    expect(pauses).toEqual(['2026-12-14']);
    const s = buildSchedule(program, { ...settings, pauses });
    expect(locate(s, '2026-12-16').kind).toBe('paused');
    const w = locate(s, '2026-12-22');
    expect(w.kind === 'week' && [w.plan.meso.id, w.plan.week]).toEqual(['fuerza', 2]);
    expect(s.weeks.find((x) => x.meso.id === 'resistencia' && x.week === 1)?.start).toBe('2027-02-01');
  });

  it('antes y después del plan', () => {
    const s = buildSchedule(program, settings);
    expect(suggest(s, {}, '2026-10-20').kind).toBe('before');
    expect(suggest(s, {}, '2027-04-01').kind).toBe('after');
  });

  it('secuencial: si el lunes no entrenaste, el martes te propone el lunes', () => {
    const s = buildSchedule(program, settings);
    const sg = suggest(s, {}, '2026-12-08');
    expect(sg.kind).toBe('train');
    if (sg.kind === 'train') {
      expect(sg.state.slot.id).toBe('L');
      expect(sg.late).toBe(true);
    }
  });

  it('con el lunes hecho, el martes es descanso y el próximo es el miércoles', () => {
    const s = buildSchedule(program, settings);
    const logs = { [sessionId('fuerza', 1, 'L')]: log('fuerza', 1, 'L', 'L', '2026-12-07') };
    const sg = suggest(s, logs, '2026-12-08');
    expect(sg.kind).toBe('rest');
    if (sg.kind === 'rest') expect(sg.next.slot.id).toBe('Mi');
  });

  it('el lunes hecho el martes cuenta como lunes y sigue mostrándose ese día', () => {
    const s = buildSchedule(program, settings);
    const logs = { [sessionId('fuerza', 1, 'L')]: log('fuerza', 1, 'L', 'L', '2026-12-08') };
    const sg = suggest(s, logs, '2026-12-08');
    expect(sg.kind === 'train' && sg.state.slot.id).toBe('L');
    const next = suggest(s, logs, '2026-12-09');
    expect(next.kind === 'train' && next.state.slot.id).toBe('Mi');
  });

  it('semana completa', () => {
    const s = buildSchedule(program, settings);
    const logs = Object.fromEntries(
      fuerza.slots.map((sl) => [sessionId('fuerza', 1, sl.id), log('fuerza', 1, sl.id, sl.day, '2026-12-07')]),
    );
    expect(suggest(s, logs, '2026-12-13').kind).toBe('weekDone');
  });
});

describe('marcas', () => {
  const at = (d: string, i: number) => `${d}T08:0${i}:00Z`;
  const mk = (date: string, week: number, key: string, sets: [number, number?][], meso = 'base', slot = 'A-lun', dayId = 'A'): TrainingLog =>
    log(meso, week, slot, dayId, date, {
      [key]: { sets: Object.fromEntries(sets.map(([v, kg], i) => [String(i), kg === undefined ? { v, at: at(date, i) } : { v, kg, at: at(date, i) }])) },
    });

  it('lastre: más kg para las mismas reps, o más reps con el mismo kg', () => {
    const logs = Object.fromEntries(
      [
        mk('2026-11-10', 3, 'dom', [[4, 10.5]]),
        { ...mk('2026-11-16', 4, 'dom', [[4, 10.5], [5, 10.5]]), id: 'b' },
        { ...mk('2026-11-23', 5, 'dom', [[4, 12.5], [3, 12.5]]), id: 'c' },
      ].map((l) => [l.id, l]),
    );
    const all = flatten(program, logs);
    const flags = all.map((s) => [s.date, s.v, s.kg, isPR(s, all)]);
    expect(flags).toEqual([
      ['2026-11-10', 4, 10.5, false],
      ['2026-11-16', 4, 10.5, false],
      ['2026-11-16', 5, 10.5, true],
      ['2026-11-23', 4, 12.5, true],
      ['2026-11-23', 3, 12.5, false],
    ]);
  });

  it('tiempo: más segundos; descarga y EMOM no cuentan', () => {
    const logs = Object.fromEntries(
      [
        mk('2026-11-11', 3, 'hs', [[9], [12]], 'base', 'B-mar', 'B'),
        { ...mk('2026-11-17', 4, 'hs', [[13]], 'base', 'B-mar', 'B'), id: 'b' },
        { ...mk('2026-12-01', 6, 'hs', [[20]], 'base', 'B-mar', 'B'), id: 'c' },
        { ...mk('2026-12-07', 1, 'fz_dom_emom', [[30, 20]], 'fuerza', 'L', 'L'), id: 'd' },
      ].map((l) => [l.id, l]),
    );
    const all = flatten(program, logs);
    expect(all.filter((s) => isPR(s, all)).map((s) => [s.date, s.v])).toEqual([
      ['2026-11-11', 12],
      ['2026-11-17', 13],
    ]);
  });

  it('la última vez busca el mismo ítem y si no, el mismo ejercicio', () => {
    const logs = { a: { ...mk('2026-11-26', 5, 'dom', [[5, 12.5]]), id: 'a' } };
    const fz = item(fuerza, 'Mi', 'fz_dom_7');
    const last = lastFor(program, logs, fz, 'x', '2026-12-09');
    expect(last?.key).toBe('dom');
    expect(fmtSet(fz, last!.sets[0])).toBe('+12,5 kg × 5');
  });
});

describe('progreso', () => {
  it('Prilepin', () => {
    expect(prilepin(16)?.perSet).toEqual([9, 12]);
    expect(prilepin(22)?.perSet).toEqual([12, 16]);
    expect(prilepin(5)).toBeUndefined();
  });

  it('promedio semanal y medidas', () => {
    const w = weeklyWeight({ a: { date: '2026-11-30', peso: 71 }, b: { date: '2026-12-01', peso: 72 }, c: { date: '2026-11-24', peso: 70 } });
    expect(w.map((x) => [x.monday, x.avg, x.delta])).toEqual([
      ['2026-11-23', 70, undefined],
      ['2026-11-30', 71.5, 1.5],
    ]);
    const m = measurements({ a: { date: '2026-11-11', brazo: 30, cintura: 85 }, b: { date: '2026-12-03', brazo: 31, cintura: 85 } });
    expect(m[1].deltas).toEqual({ brazo: 1, cintura: 0 });
  });
});

describe('importación del artifact', () => {
  it('convierte fecha_día en bloque_semana_slot', () => {
    const r = convertLegacy(program, legacyJson);
    const ids = r.logs.map((l) => `${l.id}@${l.date}`);
    expect(ids).toContain('base_s4_A-lun@2026-11-16');
    expect(ids).toContain('base_s4_A-jue@2026-11-20');
    expect(ids).toContain('base_s4_B-vie@2026-11-21');
    expect(ids).toContain('base_s3_S@2026-11-14');
    const rdl = r.logs.find((l) => l.id === 'base_s3_A-lun')!.entries.rdl.sets['0'];
    expect(rdl.kg).toBe(40);
    expect(r.tests.map((t) => t.id)).toEqual(['w2026-10-19', 'w2026-11-30']);
    expect(r.body).toHaveLength(3);
  });
});

describe('definición única de récord', () => {
  it('beatsTimeRecord: estricto y sin marca previa no hay récord', () => {
    expect(beatsTimeRecord(21, 20)).toBe(true);
    expect(beatsTimeRecord(20, 20)).toBe(false);
    expect(beatsTimeRecord(0, 0)).toBe(false);
    expect(beatsTimeRecord(1, 0)).toBe(true);
    expect(beatsTimeRecord(10, undefined)).toBe(false);
  });
  it('countsForRecord: ni descarga ni EMOM', () => {
    expect(countsForRecord({ kind: 'sets', deload: false })).toBe(true);
    expect(countsForRecord({ kind: 'sets', deload: true })).toBe(false);
    expect(countsForRecord({ kind: 'emom', deload: false })).toBe(false);
  });
  it('isPR en tiempo usa la mayor marca previa, no la última', () => {
    const mk = (index: number, date: string, v: number, extra: object = {}): FlatSet => ({ logId: `l${date}`, itemKey: 'k', index, exerciseId: 'e', metric: 'TIME', kind: 'sets', deload: false, date, at: date, v, kg: 0, ...extra });
    const a = mk(0, '2026-01-01', 30);
    const b = mk(0, '2026-01-02', 20);
    const c = mk(0, '2026-01-03', 25);
    expect(isPR(c, [a, b, c])).toBe(false);
    expect(isPR(mk(0, '2026-01-03', 31), [a, b, mk(0, '2026-01-03', 31)])).toBe(true);
    // una descarga previa más larga no cuenta como marca
    const d = mk(0, '2026-01-00', 99, { deload: true });
    const e = mk(0, '2026-01-04', 31);
    expect(isPR(e, [d, a, e])).toBe(true);
    // si lo único previo no cuenta, es la primera vez
    expect(isPR(e, [d, e])).toBe(false);
  });
  describe('base única de récord en tiempo (series que cuentan + tests)', () => {
    const mk = (date: string, v: number, extra: object = {}): FlatSet => ({ logId: `l${date}`, itemKey: 'k', index: 0, exerciseId: 'e', metric: 'TIME', kind: 'sets', deload: false, date, at: date, v, kg: 0, ...extra });
    const mark = (date: string, v: number) => ({ exerciseId: 'e', date, v });

    it('superar un test es PR aunque sea la primera serie', () => {
      const s = mk('2026-01-05', 31);
      expect(isPR(s, [s], [mark('2026-01-01', 30)])).toBe(true);
    });
    it('igualar o no superar el test no es PR', () => {
      expect(isPR(mk('2026-01-05', 30), [mk('2026-01-05', 30)], [mark('2026-01-01', 30)])).toBe(false);
      expect(isPR(mk('2026-01-05', 25), [mk('2026-01-05', 25)], [mark('2026-01-01', 30)])).toBe(false);
    });
    it('un test posterior a la serie o de otro ejercicio no cuenta', () => {
      const a = mk('2026-01-02', 20);
      const s = mk('2026-01-05', 31);
      expect(isPR(s, [a, s], [mark('2026-01-06', 60)])).toBe(true);
      expect(isPR(s, [a, s], [{ exerciseId: 'otro', date: '2026-01-01', v: 60 }])).toBe(true);
      expect(isPR(s, [s], [mark('2026-01-06', 60)])).toBe(false);
    });
    it('sin series ni tests previos no es PR', () => {
      const s = mk('2026-01-05', 31);
      expect(isPR(s, [s], [])).toBe(false);
    });
    it('la base es el máximo entre series previas y tests', () => {
      const a = mk('2026-01-02', 40);
      const s = mk('2026-01-05', 35);
      expect(isPR(s, [a, s], [mark('2026-01-01', 30)])).toBe(false);
      expect(isPR(s, [mk('2026-01-02', 20), s], [mark('2026-01-01', 30)])).toBe(true);
    });
    it('bestTime ignora descarga y EMOM y suma el test: coincide con isPR', () => {
      const all = [mk('2026-01-01', 20), mk('2026-01-02', 99, { deload: true }), mk('2026-01-03', 98, { kind: 'emom' })];
      expect(bestTime(all, 'e')).toBe(20);
      expect(bestTime(all, 'e', 30)).toBe(30);
      expect(bestTime([all[1]], 'e')).toBeUndefined();
    });
    it('testMarks toma solo los assessments de ejercicios de tiempo', () => {
      const tests = { w1: { id: 'w1', date: '2026-01-05', values: Object.fromEntries(program.assessments.map((a, i) => [a.key, 10 + i])) } };
      const marks = testMarks(program, tests);
      expect(marks.length).toBeGreaterThan(0);
      expect(marks.length).toBeLessThan(program.assessments.length + 1);
      expect(marks.every((m) => m.date === '2026-01-05' && typeof m.v === 'number')).toBe(true);
    });
  });
});
