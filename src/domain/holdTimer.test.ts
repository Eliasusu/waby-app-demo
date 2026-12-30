import { describe, expect, it } from 'vitest';
import {
  HOLD_RING_CIRCUMFERENCE as C,
  holdFullLap,
  holdIsRecord,
  holdReducer,
  holdRing,
  initHold,
  nextHit,
  toggleHold,
  type HoldAction,
  type HoldState,
} from './holdTimer';
import type { PrilepinRow } from './progress';

const run = (s: HoldState, ...actions: HoldAction[]) => actions.reduce(holdReducer, s);

describe('cronómetro de hold: máquina de estados', () => {
  it('arranca idle, o done si viene con un valor inicial', () => {
    expect(initHold()).toMatchObject({ phase: 'idle', secs: 0, manual: 0 });
    expect(initHold(25)).toMatchObject({ phase: 'done', secs: 25, manual: 25 });
  });

  it('cuenta 3, 2, 1 y recién ahí corre, tomando el instante como parámetro', () => {
    let s = run(initHold(), { type: 'start' });
    expect(s).toMatchObject({ phase: 'count', count: 3 });
    s = run(s, { type: 'countTick', now: 1000 });
    expect(s).toMatchObject({ phase: 'count', count: 2 });
    s = run(s, { type: 'countTick', now: 2000 }, { type: 'countTick', now: 3000 });
    expect(s).toMatchObject({ phase: 'run', secs: 0, startedAt: 3000 });
    s = run(s, { type: 'runTick', now: 3000 + 12_340 });
    expect(s.secs).toBeCloseTo(12.34);
  });

  it('al parar redondea hacia abajo a segundos enteros', () => {
    const s = run(initHold(), { type: 'start' }, { type: 'countTick', now: 0 }, { type: 'countTick', now: 0 }, { type: 'countTick', now: 5000 }, { type: 'stop', now: 5000 + 17_999 });
    expect(s).toMatchObject({ phase: 'done', secs: 17, manual: 17 });
  });

  it('toggleHold: idle arranca, count cancela, run para, done no hace nada', () => {
    const idle = initHold();
    expect(toggleHold(idle, 1)).toEqual({ type: 'start' });
    expect(toggleHold({ ...idle, phase: 'count' }, 1)).toEqual({ type: 'reset' });
    expect(toggleHold({ ...idle, phase: 'run' }, 9)).toEqual({ type: 'stop', now: 9 });
    expect(toggleHold({ ...idle, phase: 'done' }, 1)).toBeUndefined();
  });

  it('reset vuelve a idle, limpia los hitos y conserva el manual', () => {
    const s = run({ ...initHold(30), hit: { tie: true, beat: true } }, { type: 'reset' });
    expect(s).toMatchObject({ phase: 'idle', secs: 0, manual: 30, hit: { tie: false, beat: false } });
  });

  it('ignora acciones que no corresponden a la fase', () => {
    const idle = initHold();
    expect(holdReducer(idle, { type: 'runTick', now: 5000 })).toBe(idle);
    expect(holdReducer(idle, { type: 'countTick', now: 5000 })).toBe(idle);
    expect(holdReducer(idle, { type: 'stop', now: 5000 })).toBe(idle);
    const done = initHold(10);
    expect(holdReducer(done, { type: 'start' })).toBe(done);
  });

  it('adjust cambia el manual y hit guarda los hitos', () => {
    const s = run(initHold(10), { type: 'adjust', value: 12 }, { type: 'hit', hit: { tie: true, beat: false } });
    expect(s).toMatchObject({ manual: 12, hit: { tie: true, beat: false } });
  });
});

describe('cronómetro de hold: hitos de la marca', () => {
  const none = { tie: false, beat: false };
  it('sin marca previa no hay hitos', () => {
    expect(nextHit(none, 99, undefined)).toEqual({ hit: none });
  });
  it('iguala a los best s y supera a best + 1', () => {
    expect(nextHit(none, 19.9, 20)).toEqual({ hit: none, cue: undefined });
    expect(nextHit(none, 20, 20)).toEqual({ hit: { tie: true, beat: false }, cue: 'tie' });
    expect(nextHit({ tie: true, beat: false }, 20.9, 20)).toEqual({ hit: { tie: true, beat: false }, cue: undefined });
    expect(nextHit({ tie: true, beat: false }, 21, 20)).toEqual({ hit: { tie: true, beat: true }, cue: 'beat' });
  });
  it('si salta de golpe, queda la señal más fuerte', () => {
    expect(nextHit(none, 30, 20)).toEqual({ hit: { tie: true, beat: true }, cue: 'beat' });
  });
  it('no repite la señal una vez dada', () => {
    expect(nextHit({ tie: true, beat: true }, 40, 20).cue).toBeUndefined();
  });
});

describe('cronómetro de hold: anillo', () => {
  const band: PrilepinRow = { perSet: [10, 15], sets: [3, 4], total: [30, 60] };
  it('vuelta completa: mejor marca, o franja ×1,33, o 20', () => {
    expect(holdFullLap(30, band)).toBe(30);
    expect(holdFullLap(undefined, band)).toBe(Math.round(15 * 1.33));
    expect(holdFullLap(undefined, undefined)).toBe(20);
  });
  it('arco primera y segunda vuelta', () => {
    const r0 = holdRing(0, 20, undefined);
    expect(r0.arc).toBeCloseTo(C);
    expect(r0.arc2).toBeCloseTo(C);
    expect(r0.goalDash).toBe(`0 ${C}`);
    expect(r0.goalOff).toBe(0);
    const half = holdRing(10, 20, undefined);
    expect(half.arc).toBeCloseTo(C / 2);
    expect(half.arc2).toBeCloseTo(C);
    const over = holdRing(30, 20, undefined);
    expect(over.arc).toBeCloseTo(0);
    expect(over.arc2).toBeCloseTo(C / 2);
    expect(holdRing(99, 20, undefined).arc2).toBeCloseTo(0);
  });
  it('franja objetivo', () => {
    const r = holdRing(0, 20, band);
    expect(r.goalDash).toBe(`${(C * 5) / 20} ${C}`);
    expect(r.goalOff).toBeCloseTo(-((C * 10) / 20));
  });
});

describe('holdIsRecord', () => {
  it('exige superar la marca; igualar o no tener marca no es récord', () => {
    expect(holdIsRecord(21, 20)).toBe(true);
    expect(holdIsRecord(20, 20)).toBe(false);
    expect(holdIsRecord(5, undefined)).toBe(false);
  });
  it('no es récord si la serie no cuenta (descarga, EMOM)', () => {
    expect(holdIsRecord(25, 20, false)).toBe(false);
  });
});
