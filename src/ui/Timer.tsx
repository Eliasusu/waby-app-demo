import { useEffect, useReducer } from 'react';
import {
  HOLD_RING_CIRCUMFERENCE as C,
  HOLD_RING_RADIUS as R,
  holdFullLap,
  holdIsRecord,
  holdReducer,
  holdRing,
  initHold,
  nextHit,
  num,
  toggleHold,
  type PrilepinRow,
} from '../domain';
import { Sheet, Stepper, buzz, useWakeLock } from './components';

/**
 * Cronómetro de hold de Lastre. La vuelta completa del anillo es tu mejor marca; la franja gris,
 * la duración por serie de Prilepin. Al igualar la marca el arco pulsa; al superarla arranca una
 * segunda vuelta más fina y el número pasa al color de acento. La máquina de estados vive en el
 * dominio (`holdReducer`); acá quedan los timers, la vibración y el render.
 */
export function TimerSheet({
  title,
  subtitle,
  best,
  band,
  initial,
  countsForRecord = true,
  onSave,
  onClose,
  onDelete,
}: {
  title: string;
  subtitle: string;
  best?: number;
  band?: PrilepinRow;
  initial?: number;
  /** Falso si la serie no puede ser récord (descarga, EMOM): no se avisa PR. */
  countsForRecord?: boolean;
  onSave: (secs: number) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const full = holdFullLap(best, band);
  const [hold, dispatch] = useReducer(holdReducer, initial, initHold);
  const { phase: state, count, secs, manual, hit } = hold;
  useWakeLock(state === 'count' || state === 'run');

  useEffect(() => {
    if (state === 'count') {
      const id = window.setInterval(() => dispatch({ type: 'countTick', now: Date.now() }), 1000);
      return () => window.clearInterval(id);
    }
    if (state === 'run') {
      buzz(30);
      const id = window.setInterval(() => dispatch({ type: 'runTick', now: Date.now() }), 100);
      return () => window.clearInterval(id);
    }
  }, [state]);

  const reset = () => dispatch({ type: 'reset' });
  const toggle = () => {
    const action = toggleHold(hold, Date.now());
    if (action) dispatch(action);
  };

  useEffect(() => {
    if (state !== 'run' || !countsForRecord) return;
    const next = nextHit(hit, secs, best);
    if (next.hit === hit) return;
    if (next.cue === 'beat') buzz([40, 60, 40]);
    else if (next.cue === 'tie') buzz(40);
    dispatch({ type: 'hit', hit: next.hit });
  }, [secs, state, best, hit, countsForRecord]);

  const shown = state === 'done' ? manual : secs;
  const { arc, arc2, goalDash, goalOff } = holdRing(shown, full, band);
  const pr = holdIsRecord(shown, best, countsForRecord);
  const setManual = (value: number) => dispatch({ type: 'adjust', value });

  const hint =
    state === 'idle'
      ? 'Tocá en cualquier lado para empezar'
      : state === 'count'
        ? 'Preparate'
        : state === 'run'
          ? hit.beat
            ? '¡Nuevo PR!'
            : hit.tie
              ? 'Igualaste tu mejor marca'
              : 'Tocá para parar'
          : pr
            ? '¡Nuevo PR!'
            : 'Ajustá si hace falta y anotalo';

  return (
    <Sheet
      title={title}
      onClose={onClose}
      right={
        onDelete ? (
          <button type="button" className="r" onClick={onDelete}>
            Borrar
          </button>
        ) : undefined
      }
      footer={
        state === 'done' ? (
          <div style={{ display: 'grid', gap: 8 }}>
            <button className="btn" type="button" onClick={() => onSave(manual)} disabled={manual <= 0}>
              Anotar {num(manual, 0)} s
            </button>
            <button className="btn ghost small" type="button" onClick={reset}>
              Otra vez
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="large">
        <small>{subtitle}</small>
      </div>
      <div
        className="timer"
        role="button"
        tabIndex={0}
        aria-label="Iniciar o parar el hold"
        onClick={state === 'done' ? undefined : toggle}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && state !== 'done') {
            e.preventDefault();
            toggle();
          }
        }}
        style={state === 'done' ? { cursor: 'default' } : undefined}
      >
        <div>
          <div className={'ring' + (hit.tie && state === 'run' ? ' pulse' : '')}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle className="track" cx="60" cy="60" r={R} />
              <circle className="goal" cx="60" cy="60" r={R} style={{ strokeDasharray: goalDash, strokeDashoffset: goalOff }} />
              <circle className="arc" cx="60" cy="60" r={R} style={{ strokeDasharray: C, strokeDashoffset: arc }} />
              <circle className="arc2" cx="60" cy="60" r={R} style={{ strokeDasharray: C, strokeDashoffset: arc2 }} />
            </svg>
            <div className="center">
              <div className={'t' + (pr ? ' pr bounce' : '')}>{state === 'count' ? count : Math.floor(shown)}</div>
              <div className="u">segundos</div>
            </div>
          </div>
          <div className="hint" role="status">
            {hint}
          </div>
          <div className="facts">
            {band && (
              <div>
                <span>Objetivo</span>
                <b>
                  {band.perSet[0]}–{band.perSet[1]} s
                </b>
              </div>
            )}
            {best !== undefined && (
              <div>
                <span>Mejor</span>
                <b>{num(best, 0)} s</b>
              </div>
            )}
          </div>
        </div>
      </div>
      {state === 'done' && (
        <div style={{ padding: '0 16px' }}>
          <Stepper label="Segundos" value={manual} onChange={setManual} min={0} max={600} />
        </div>
      )}
    </Sheet>
  );
}
