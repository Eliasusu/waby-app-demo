import { useState } from 'react';
import { useApp } from '../app/context';
import {
  MEASURES,
  bestTime,
  fmtKg,
  lastWeight,
  longDate,
  mondayOf,
  num,
  prilepin,
  testHistory,
  testId,
  capitalize,
  type Exercise,
  type IsoDate,
  type MeasureKey,
  type SetLog,
  type TrainingItem,
} from '../domain';
import { CompactStepper, Sheet, Stepper } from '../ui/components';
import { TimerSheet } from '../ui/Timer';

/** Hoja para anotar una serie de reps (o las reps totales de un EMOM), con lastre si corresponde. */
export function SetSheet({
  item,
  title,
  initial,
  lastText,
  exists,
  onSave,
  onDelete,
  onClose,
}: {
  item: TrainingItem;
  title: string;
  initial: { kg: number; v: number };
  lastText?: string;
  exists: boolean;
  onSave: (s: { kg?: number; v: number }) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [kg, setKg] = useState(initial.kg);
  const [v, setV] = useState(initial.v);
  const ex = item.exercise!;
  const emom = item.kind === 'emom';
  return (
    <Sheet
      title={title}
      onClose={onClose}
      right={
        exists ? (
          <button type="button" className="r" onClick={onDelete}>
            Borrar
          </button>
        ) : undefined
      }
      footer={
        <button className="btn" type="button" onClick={() => onSave(item.loaded ? { kg, v } : { v })} disabled={v <= 0}>
          {exists ? 'Guardar cambios' : 'Anotar serie'}
        </button>
      }
    >
      <div className="large">
        {lastText && <small>La anterior: {lastText}</small>}
        <h2>{item.name}</h2>
      </div>
      <div className="scroll">
        {item.loaded && (
          <Stepper
            label={ex.load === 'EXTERNAL' ? 'Barra' : 'Lastre'}
            value={kg}
            onChange={setKg}
            step={ex.load === 'EXTERNAL' ? 5 : 2.5}
            max={300}
            render={(n) => (ex.load === 'EXTERNAL' ? num(n) : n === 0 ? '0' : '+' + num(n))}
            unit="kg"
          />
        )}
        <Stepper label={emom ? 'Reps totales' : ex.perSide ? 'Reps por pierna' : 'Reps'} value={v} onChange={setV} min={1} max={emom ? 200 : 100} />
        {item.loaded && kg === 0 && ex.load !== 'EXTERNAL' && <p className="note">Con 0 kg queda como peso corporal (PC).</p>}
      </div>
    </Sheet>
  );
}

/** Mejor tiempo y franja de Prilepin para un ejercicio de tiempo. */
export function useTimeContext(exercise: Exercise | undefined) {
  const { program, data, flat } = useApp();
  if (!exercise) return {};
  const a = program.assessments.find((x) => x.exerciseId === exercise.id);
  const hist = a ? testHistory(data.tests, a.key) : [];
  const testMax = hist.length ? hist[hist.length - 1].value : undefined;
  const best = bestTime(flat, exercise.id, hist.length ? Math.max(...hist.map((h) => h.value)) : undefined);
  return { best, band: prilepin(testMax ?? best), testMax };
}

export function DateRow({ value, onChange, label = 'Fecha' }: { value: IsoDate; onChange: (d: IsoDate) => void; label?: string }) {
  const { today } = useApp();
  return (
    <div className="list">
      <label className="li">
        <span>
          {label}
          <span className="sub">{capitalize(longDate(value))}</span>
        </span>
        <input type="date" value={value} max={today} onChange={(e) => e.target.value && onChange(e.target.value)} />
      </label>
    </div>
  );
}

export function WeighSheet({ onClose }: { onClose: () => void }) {
  const { store, user, data, today, toast } = useApp();
  const last = lastWeight(data.body);
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState(data.body[today]?.peso ?? last?.peso ?? 70);
  return (
    <Sheet
      short
      title="Pesarme"
      onClose={onClose}
      footer={
        <button
          className="btn"
          type="button"
          onClick={() => {
            store.saveBody(user.uid, { date, peso: Math.round(kg * 10) / 10 });
            toast(`Peso anotado: ${num(kg)} kg`);
            onClose();
          }}
        >
          Anotar peso
        </button>
      }
    >
      <div className="scroll">
        <p className="note" style={{ margin: '0 4px' }}>
          Al levantarte, después del baño y antes de comer.
        </p>
        <Stepper label="Peso" value={kg} onChange={setKg} step={0.1} min={30} max={200} render={(n) => num(n)} unit="kg" />
        <DateRow value={date} onChange={setDate} />
      </div>
    </Sheet>
  );
}

export function MeasuresSheet({ onClose }: { onClose: () => void }) {
  const { store, user, data, today, toast } = useApp();
  const [date, setDate] = useState(today);
  const prev = Object.values(data.body)
    .filter((e) => MEASURES.some(([k]) => typeof e[k] === 'number'))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const [vals, setVals] = useState<Partial<Record<MeasureKey, number>>>({});
  const any = Object.values(vals).some((v) => v !== undefined);
  return (
    <Sheet
      title="Medidas"
      onClose={onClose}
      footer={
        <button
          className="btn"
          type="button"
          disabled={!any}
          onClick={() => {
            store.saveBody(user.uid, { date, ...vals });
            toast('Medidas anotadas');
            onClose();
          }}
        >
          Anotar medidas
        </button>
      }
    >
      <div className="scroll">
        <p className="note" style={{ margin: '0 4px' }}>
          Cada 4 semanas, en ayunas. Tocá el número para cargarlo; arranca en tu última medida.
        </p>
        {MEASURES.map(([k, label]) => (
          <CompactStepper
            key={k}
            label={label}
            sub={k === 'cintura' ? 'En el ombligo · cm' : 'cm'}
            value={vals[k]}
            placeholder={prev?.[k] ?? 30}
            step={0.5}
            onChange={(n) => setVals((v) => ({ ...v, [k]: n }))}
          />
        ))}
        <DateRow value={date} onChange={setDate} />
      </div>
    </Sheet>
  );
}

/** Test: una serie al máximo de cada ejercicio. Se guarda todo lo de la misma semana en un solo documento. */
export function TestSheet({ onClose }: { onClose: () => void }) {
  const { store, user, data, today, program, toast } = useApp();
  const [date, setDate] = useState(today);
  const existing = data.tests[testId(mondayOf(date))];
  const [vals, setVals] = useState<Record<string, number | undefined>>({});
  const [timing, setTiming] = useState<string | null>(null);
  const any = Object.values(vals).some((v) => v !== undefined);
  const timingA = program.assessments.find((a) => a.key === timing);
  const timingEx = timingA ? program.exercises[timingA.exerciseId] : undefined;
  const tctx = useTimeContext(timingEx);
  const lastOf = (key: string) => {
    const h = testHistory(data.tests, key);
    return h.length ? h[h.length - 1].value : undefined;
  };
  return (
    <Sheet
      title="Test"
      onClose={onClose}
      footer={
        <button
          className="btn"
          type="button"
          disabled={!any}
          onClick={() => {
            const values = Object.fromEntries(Object.entries(vals).filter(([, v]) => v !== undefined)) as Record<string, number>;
            store.saveTest(user.uid, { id: testId(mondayOf(date)), date, values });
            toast('Test guardado');
            onClose();
          }}
        >
          Guardar test
        </button>
      }
    >
      <div className="scroll">
        <p className="note" style={{ margin: '0 4px' }}>
          Una serie al máximo con peso corporal. Completá solo lo que testeaste: lo de la misma semana se junta en una sola columna.
          {existing ? ' Ya hay un test esta semana: lo que cargues se suma.' : ''}
        </p>
        <DateRow value={date} onChange={setDate} />
        {program.assessments.map((a) => {
          const ex = program.exercises[a.exerciseId];
          const time = ex.metricType === 'TIME';
          const prev = existing?.values[a.key] ?? lastOf(a.key);
          return (
            <CompactStepper
              key={a.key}
              label={a.name}
              sub={(time ? 'segundos' : 'reps') + (prev !== undefined ? ` · último ${num(prev)}` : '')}
              value={vals[a.key]}
              placeholder={existing?.values[a.key] ?? prev ?? (time ? 10 : 10)}
              onChange={(n) => setVals((v) => ({ ...v, [a.key]: n }))}
              extra={
                time ? (
                  <button type="button" className="link" style={{ display: 'block', padding: '2px 0', fontSize: '.85rem' }} onClick={() => setTiming(a.key)}>
                    Cronometrar
                  </button>
                ) : undefined
              }
            />
          );
        })}
      </div>
      {timingA && (
        <TimerSheet
          title={timingA.name}
          subtitle="Test · una serie al máximo"
          best={tctx.best}
          onClose={() => setTiming(null)}
          onSave={(s) => {
            setVals((v) => ({ ...v, [timingA.key]: s }));
            setTiming(null);
          }}
        />
      )}
    </Sheet>
  );
}

export function fmtLoggedKg(ex: Exercise, s: SetLog) {
  return fmtKg(ex.load, s.kg);
}
