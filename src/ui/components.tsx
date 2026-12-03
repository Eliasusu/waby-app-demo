import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { num, type GuideSection, type Program } from '../domain';
import { LOGO_PATH } from './logoPath';

export function Logo({ color = 'currentColor' }: { color?: string }) {
  return (
    <svg viewBox="0 0 50 50" aria-hidden="true">
      <path d={LOGO_PATH} fill={color} />
    </svg>
  );
}

export const Icon = {
  train: <path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" />,
  blocks: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2" />
    </>
  ),
  goals: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  config: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
};

/** Hoja modal estilo iOS. */
export function Sheet({
  title,
  onClose,
  right,
  short,
  children,
  footer,
}: {
  title?: string;
  onClose: () => void;
  right?: ReactNode;
  short?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <>
      <div className="dim" onClick={onClose} />
      <div className={'sheet' + (short ? ' short' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        <div className="sheet-head">
          <button type="button" onClick={onClose}>
            Cerrar
          </button>
          <span>{title}</span>
          <span style={{ justifySelf: 'end' }}>{right}</span>
        </div>
        {children}
        {footer && <div className="cta">{footer}</div>}
      </div>
    </>
  );
}

const round = (n: number, step: number) => Math.round(n / step) * step;

/** Stepper grande de Lastre: − valor + */
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  render,
  unit,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  render?: (n: number) => string;
  unit?: string;
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, round(n, step / 10))));
  const id = useMemo(() => 'st-' + Math.random().toString(36).slice(2, 8), []);
  return (
    <div className="stepper">
      <label htmlFor={id}>{label}</label>
      <div className="ctrl">
        <button className="step" type="button" id={id} aria-label={`Restar ${num(step)}`} onClick={() => set(value - step)}>
          −
        </button>
        <div className="big" aria-live="polite">
          {render ? render(value) : num(value)}
          {unit && <small> {unit}</small>}
        </div>
        <button className="step" type="button" aria-label={`Sumar ${num(step)}`} onClick={() => set(value + step)}>
          +
        </button>
      </div>
    </div>
  );
}

/** Stepper en una fila, para formularios con varios valores. `value` undefined = sin cargar. */
export function CompactStepper({
  label,
  sub,
  value,
  placeholder,
  onChange,
  step = 1,
  min = 0,
  extra,
}: {
  label: string;
  sub?: string;
  value: number | undefined;
  placeholder: number;
  onChange: (n: number | undefined) => void;
  step?: number;
  min?: number;
  extra?: ReactNode;
}) {
  const cur = value ?? placeholder;
  const set = (n: number) => onChange(Math.max(min, round(n, step / 10)));
  return (
    <div className={'stepper compact' + (value === undefined ? ' unset' : '')}>
      <div className="ctrl">
        <div className="lbl">
          {label}
          {sub && <small>{sub}</small>}
          {extra}
        </div>
        <button className="step" type="button" aria-label={`Restar a ${label}`} onClick={() => set(value === undefined ? cur : cur - step)}>
          −
        </button>
        <button
          type="button"
          className="big"
          style={{ background: 'none', border: 0, cursor: 'pointer' }}
          aria-label={`${label}: ${value === undefined ? 'sin cargar' : num(cur)}. Tocá para ${value === undefined ? 'cargar' : 'borrar'}`}
          onClick={() => onChange(value === undefined ? cur : undefined)}
        >
          {value === undefined ? '—' : num(cur)}
        </button>
        <button className="step" type="button" aria-label={`Sumar a ${label}`} onClick={() => set(value === undefined ? cur : cur + step)}>
          +
        </button>
      </div>
    </div>
  );
}

export function InfoButton({ onClick, label = 'Más información' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      className="info"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      i
    </button>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { v: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === value} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Gráfico de línea simple en SVG. */
export function LineChart({
  points,
  goal,
  format = (n) => num(n),
  label,
}: {
  points: { x: string; y: number }[];
  goal?: number;
  format?: (n: number) => string;
  label: string;
}) {
  if (points.length < 2) return null;
  const W = 600,
    H = 190,
    L = 64,
    R = 74,
    T = 16,
    B = 34;
  const ys = points.map((p) => p.y).concat(goal !== undefined ? [goal] : []);
  let lo = Math.min(...ys),
    hi = Math.max(...ys);
  if (hi - lo < 1) {
    const m = (hi + lo) / 2;
    lo = m - 0.5;
    hi = m + 0.5;
  }
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1);
  const y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const last = points[points.length - 1];
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[hi, lo].map((v) => (
          <g key={v}>
            <line className="c-grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className="c-txt" x={L - 10} y={y(v) + 7} textAnchor="end">
              {format(v)}
            </text>
          </g>
        ))}
        {goal !== undefined && <line className="c-goal" x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} />}
        <polyline className="c-line" points={points.map((p, i) => `${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')} />
        {points.map((p, i) => (
          <circle key={i} className="c-dot" cx={x(i)} cy={y(p.y)} r={i === points.length - 1 ? 5 : 3} />
        ))}
        <text className="c-end" x={x(points.length - 1) + 12} y={y(last.y) + 8}>
          {format(last.y)}
        </text>
        <text className="c-txt" x={L} y={H - 6}>
          {points[0].x}
        </text>
        <text className="c-txt" x={W - R} y={H - 6} textAnchor="end">
          {last.x}
        </text>
      </svg>
    </div>
  );
}

export function GuideView({ sections }: { sections: GuideSection[] }) {
  return (
    <div className="guide">
      {sections.map((s) => (
        <section key={s.title} className={s.warn ? 'warnbox' : undefined}>
          <h4>{s.title}</h4>
          {s.text?.map((t) => <p key={t}>{t}</p>)}
          {s.list && (
            <ul>
              {s.list.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {s.steps && (
            <ol>
              {s.steps.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          )}
          {s.table && (
            <div className="card tablewrap" style={{ marginTop: 6 }}>
              <table className="t">
                <thead>
                  <tr>
                    {s.table.head.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r) => (
                    <tr key={r.join()}>
                      {r.map((c, i) => (
                        <td key={i}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export function Terms({ terms }: { terms: [string, string, string][] }) {
  return (
    <dl style={{ margin: 0, display: 'grid', gap: 8 }}>
      {terms.map(([t, en, d]) => (
        <div className="term" key={t}>
          <dt>{t}</dt>
          <dd>
            {d}
            {en && <div className="en">En inglés: {en}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Glossary({ program }: { program: Program }) {
  const [q, setQ] = useState('');
  const items = program.glossary
    .filter((t) => !q || t.join(' ').toLowerCase().includes(q.toLowerCase().trim()))
    .sort((a, b) => a[0].localeCompare(b[0], 'es'));
  return (
    <>
      <input className="search" type="search" placeholder="Buscar un término" aria-label="Buscar un término" value={q} onChange={(e) => setQ(e.target.value)} />
      {items.length ? <Terms terms={items} /> : <p className="note">No hay términos que coincidan.</p>}
    </>
  );
}

/** Vibración corta si el dispositivo la soporta. */
export function buzz(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* nada */
  }
}

/** Mantiene la pantalla encendida mientras corre el cronómetro (si el navegador lo permite). */
export function useWakeLock(active: boolean) {
  const lock = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    navigator.wakeLock
      .request('screen')
      .then((l) => (lock.current = l))
      .catch(() => {});
    return () => {
      lock.current?.release().catch(() => {});
      lock.current = null;
    };
  }, [active]);
}
