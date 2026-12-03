import { useEffect, useRef, useState } from 'react';
import { num, type PrilepinRow } from '../domain';
import { Sheet, Stepper, buzz, useWakeLock } from './components';

const R = 52;
const C = 2 * Math.PI * R;

/**
 * Cronómetro de hold de Lastre. La vuelta completa del anillo es tu mejor marca; la franja gris,
 * la duración por serie de Prilepin. Al igualar la marca el arco pulsa; al superarla arranca una
 * segunda vuelta más fina y el número pasa al color de acento.
 */
export function TimerSheet({
  title,
  subtitle,
  best,
  band,
  initial,
  onSave,
  onClose,
  onDelete,
}: {
  title: string;
  subtitle: string;
  best?: number;
  band?: PrilepinRow;
  initial?: number;
  onSave: (secs: number) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const full = best ?? (band ? Math.round(band.perSet[1] * 1.33) : 20);
  const [state, setState] = useState<'idle' | 'count' | 'run' | 'done'>(initial !== undefined ? 'done' : 'idle');
  const [count, setCount] = useState(3);
  const [secs, setSecs] = useState(initial ?? 0);
  const [manual, setManual] = useState(initial ?? 0);
  const [hit, setHit] = useState({ tie: false, beat: false });
  const startAt = useRef(0);
  const tick = useRef<number | undefined>(undefined);
  useWakeLock(state === 'count' || state === 'run');

  const stop = () => {
    window.clearInterval(tick.current);
    tick.current = undefined;
  };
  useEffect(() => stop, []);

  const reset = () => {
    stop();
    setState('idle');
    setSecs(0);
    setHit({ tie: false, beat: false });
  };

  const toggle = () => {
    if (state === 'idle') {
      setState('count');
      setCount(3);
      let c = 3;
      tick.current = window.setInterval(() => {
        c--;
        if (c > 0) return setCount(c);
        stop();
        buzz(30);
        setState('run');
        setSecs(0);
        startAt.current = Date.now();
        tick.current = window.setInterval(() => setSecs((Date.now() - startAt.current) / 1000), 100);
      }, 1000);
    } else if (state === 'count') reset();
    else if (state === 'run') {
      stop();
      const s = Math.floor((Date.now() - startAt.current) / 1000);
      setSecs(s);
      setManual(s);
      setState('done');
    }
  };

  useEffect(() => {
    if (state !== 'run' || best === undefined) return;
    if (!hit.tie && secs >= best) {
      buzz(40);
      setHit((h) => ({ ...h, tie: true }));
    }
    if (!hit.beat && secs >= best + 1) {
      buzz([40, 60, 40]);
      setHit({ tie: true, beat: true });
    }
  }, [secs, state, best, hit]);

  const shown = state === 'done' ? manual : secs;
  const arc = C * (1 - Math.min(shown, full) / full);
  const arc2 = C * (1 - Math.min(Math.max(shown - full, 0), full) / full);
  const goalDash = band ? `${(C * (band.perSet[1] - band.perSet[0])) / full} ${C}` : `0 ${C}`;
  const goalOff = band ? -((C * band.perSet[0]) / full) : 0;
  const pr = best !== undefined && shown > best;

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
