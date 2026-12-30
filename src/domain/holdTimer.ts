import type { PrilepinRow } from './progress';
import { beatsTimeRecord } from './records';

/**
 * Máquina de estados del cronómetro de hold. Pura: el tiempo entra como parámetro (`now`, en ms)
 * y los timers, la vibración y el render quedan del lado de la UI.
 */
export type HoldPhase = 'idle' | 'count' | 'run' | 'done';

export interface HoldHit {
  /** Igualó la mejor marca. */
  tie: boolean;
  /** La superó. */
  beat: boolean;
}

export interface HoldState {
  phase: HoldPhase;
  /** Cuenta regresiva previa (3, 2, 1). */
  count: number;
  /** Segundos transcurridos (con decimales mientras corre). */
  secs: number;
  /** Valor ajustable a mano una vez terminado. */
  manual: number;
  hit: HoldHit;
  /** Instante (ms) en que arrancó el hold. */
  startedAt: number;
}

export type HoldAction =
  | { type: 'start' }
  | { type: 'countTick'; now: number }
  | { type: 'runTick'; now: number }
  | { type: 'stop'; now: number }
  | { type: 'reset' }
  | { type: 'adjust'; value: number }
  | { type: 'hit'; hit: HoldHit };

export const HOLD_COUNTDOWN = 3;
const NO_HIT: HoldHit = { tie: false, beat: false };

export function initHold(initial?: number): HoldState {
  return {
    phase: initial !== undefined ? 'done' : 'idle',
    count: HOLD_COUNTDOWN,
    secs: initial ?? 0,
    manual: initial ?? 0,
    hit: NO_HIT,
    startedAt: 0,
  };
}

export function holdReducer(state: HoldState, action: HoldAction): HoldState {
  switch (action.type) {
    case 'start':
      return state.phase === 'idle' ? { ...state, phase: 'count', count: HOLD_COUNTDOWN } : state;
    case 'countTick': {
      if (state.phase !== 'count') return state;
      const count = state.count - 1;
      if (count > 0) return { ...state, count };
      return { ...state, phase: 'run', count: 0, secs: 0, startedAt: action.now };
    }
    case 'runTick':
      return state.phase === 'run' ? { ...state, secs: (action.now - state.startedAt) / 1000 } : state;
    case 'stop': {
      if (state.phase !== 'run') return state;
      const s = Math.floor((action.now - state.startedAt) / 1000);
      return { ...state, phase: 'done', secs: s, manual: s };
    }
    case 'reset':
      return { ...state, phase: 'idle', secs: 0, hit: NO_HIT };
    case 'adjust':
      return { ...state, manual: action.value };
    case 'hit':
      return { ...state, hit: action.hit };
  }
}

/** Qué hacer al tocar el hold: arrancar, cancelar la cuenta o parar. En `done` no hace nada. */
export function toggleHold(state: HoldState, now: number): HoldAction | undefined {
  if (state.phase === 'idle') return { type: 'start' };
  if (state.phase === 'count') return { type: 'reset' };
  if (state.phase === 'run') return { type: 'stop', now };
  return undefined;
}

export type HoldCue = 'tie' | 'beat';

/**
 * Hitos de la marca mientras corre: igualar a los `best` s, superar a `best + 1` s (los segundos
 * se anotan enteros). Devuelve el nuevo estado y la señal más fuerte que corresponde avisar.
 */
export function nextHit(hit: HoldHit, secs: number, best: number | undefined): { hit: HoldHit; cue?: HoldCue } {
  if (best === undefined) return { hit };
  let next = hit;
  let cue: HoldCue | undefined;
  if (!next.tie && secs >= best) {
    next = { ...next, tie: true };
    cue = 'tie';
  }
  if (!next.beat && secs >= best + 1) {
    next = { tie: true, beat: true };
    cue = 'beat';
  }
  return { hit: next, cue };
}

/** Vuelta completa del anillo: tu mejor marca; si no hay, el tope de la franja de Prilepin ×1,33; si no, 20 s. */
export function holdFullLap(best: number | undefined, band: PrilepinRow | undefined): number {
  return best ?? (band ? Math.round(band.perSet[1] * 1.33) : 20);
}

export const HOLD_RING_RADIUS = 52;
export const HOLD_RING_CIRCUMFERENCE = 2 * Math.PI * HOLD_RING_RADIUS;

export interface HoldRing {
  arc: number;
  arc2: number;
  goalDash: string;
  goalOff: number;
}

/** Geometría del anillo (stroke-dasharray/offset): primera vuelta, segunda vuelta y franja objetivo. */
export function holdRing(shown: number, full: number, band: PrilepinRow | undefined): HoldRing {
  const C = HOLD_RING_CIRCUMFERENCE;
  return {
    arc: C * (1 - Math.min(shown, full) / full),
    arc2: C * (1 - Math.min(Math.max(shown - full, 0), full) / full),
    goalDash: band ? `${(C * (band.perSet[1] - band.perSet[0])) / full} ${C}` : `0 ${C}`,
    goalOff: band ? -((C * band.perSet[0]) / full) : 0,
  };
}

/** ¿Lo que se ve es récord? Misma regla que al guardar la serie (`beatsTimeRecord`). */
export const holdIsRecord = (shown: number, best: number | undefined, countsForRecord = true) =>
  countsForRecord && beatsTimeRecord(shown, best);
