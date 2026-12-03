import { useState } from 'react';
import { useApp } from '../app/context';
import {
  MEASURES,
  dayMonth,
  fixed,
  goalCard,
  lastWeight,
  loadedProgress,
  measurements,
  num,
  prilepin,
  shortDate,
  signed,
  testHistory,
  weeklyWeight,
  type GoalCard,
} from '../domain';
import { CompactStepper, InfoButton, LineChart, Sheet } from '../ui/components';
import { StatusBar } from '../ui/StatusBar';
import { MeasuresSheet, TestSheet, WeighSheet } from './sheets';

type SheetKind = 'menu' | 'peso' | 'medidas' | 'test' | 'cuerpo' | { goal: string } | null;

export function Goals() {
  const app = useApp();
  const { program, data } = app;
  const [sheet, setSheet] = useState<SheetKind>(null);
  const cards = program.assessments.map((a) => goalCard(a, program.exercises[a.exerciseId], data.tests, data.goals[a.key]));
  const weeks = weeklyWeight(data.body);
  const lastW = weeks[weeks.length - 1];
  const meds = measurements(data.body);
  const lastM = meds[meds.length - 1];
  const lw = lastWeight(data.body);
  const close = () => setSheet(null);

  return (
    <>
      <StatusBar />
      <div className="large">
        <small>Tests en la semana de descarga · peso todos los días</small>
        <h2>
          Metas
          <InfoButton
            onClick={() =>
              app.info({
                title: 'Metas',
                text: [
                  'Cada tarjeta muestra tu último test (una serie al máximo con peso corporal), tu mejor marca y la diferencia contra el test anterior.',
                  'Tocá una tarjeta para ponerle una meta y ver la evolución. Con el botón + cargás un test, tu peso o tus medidas.',
                ],
                sections: [program.guide.descarga].filter(Boolean),
              })
            }
            label="Cómo funcionan las metas"
          />
        </h2>
      </div>
      <div className="scroll">
        <section className="group">
          <h3>Ejercicios</h3>
          <div className="goals">
            {cards.map((c) => (
              <GoalTile key={c.assessment.key} c={c} onClick={() => setSheet({ goal: c.assessment.key })} />
            ))}
          </div>
        </section>

        <section className="group">
          <h3>Cuerpo</h3>
          <button type="button" className="bodycard" onClick={() => setSheet('cuerpo')}>
            <div className="kpis">
              <div>
                <span>Peso</span>
                <b>
                  {lw?.peso !== undefined ? num(lw.peso) : '—'}
                  <small> kg</small>
                </b>
              </div>
              <div>
                <span>Prom. semana</span>
                <b>
                  {lastW ? fixed(lastW.avg) : '—'}
                  {lastW?.delta !== undefined && <small> {signed(lastW.delta)}</small>}
                </b>
              </div>
              {lastM?.values.brazo !== undefined && (
                <div>
                  <span>Brazo</span>
                  <b>
                    {num(lastM.values.brazo)}
                    <small> cm</small>
                  </b>
                </div>
              )}
              {lastM?.values.cintura !== undefined && (
                <div>
                  <span>Cintura</span>
                  <b>
                    {num(lastM.values.cintura)}
                    <small> cm</small>
                  </b>
                </div>
              )}
            </div>
            <LineChart label="Promedio semanal de peso" points={weeks.slice(-12).map((w) => ({ x: dayMonth(w.monday), y: w.avg }))} format={(n) => fixed(n)} />
            {weeks.length < 2 && <span className="note">Con dos semanas de pesajes aparece el gráfico del promedio.</span>}
          </button>
        </section>
      </div>

      <button className="fab" type="button" aria-label="Cargar test, peso o medidas" onClick={() => setSheet('menu')}>
        +
      </button>

      {sheet === 'menu' && (
        <Sheet short title="Cargar" onClose={close}>
          <div className="scroll">
            <div className="list">
              {(
                [
                  ['peso', 'Pesarme', 'Todos los días, al levantarte'],
                  ['medidas', 'Medidas', 'Brazo, pecho, muslo y cintura, cada 4 semanas'],
                  ['test', 'Test', 'Una serie al máximo, en la semana de descarga'],
                ] as const
              ).map(([k, t, sub]) => (
                <button key={k} type="button" className="li" onClick={() => setSheet(k)}>
                  <span>
                    {t}
                    <span className="sub">{sub}</span>
                  </span>
                  <span className="chev">›</span>
                </button>
              ))}
            </div>
          </div>
        </Sheet>
      )}
      {sheet === 'peso' && <WeighSheet onClose={close} />}
      {sheet === 'medidas' && <MeasuresSheet onClose={close} />}
      {sheet === 'test' && <TestSheet onClose={close} />}
      {sheet === 'cuerpo' && <BodySheet onClose={close} />}
      {sheet && typeof sheet === 'object' && <GoalSheet c={cards.find((c) => c.assessment.key === sheet.goal)!} onClose={close} />}
    </>
  );
}

function GoalTile({ c, onClick }: { c: GoalCard; onClick: () => void }) {
  return (
    <button type="button" className="goal" onClick={onClick}>
      <span className="name">{c.assessment.name}</span>
      <span className="val">
        {c.last ? num(c.last.value) : '—'}
        <small> {c.unit}</small>
      </span>
      <span className="sub">
        {c.delta !== undefined ? (
          <span className={c.delta > 0 ? 'up' : undefined}>{signed(c.delta, 0)} vs anterior</span>
        ) : c.last ? (
          `Test del ${shortDate(c.last.date)}`
        ) : (
          'Sin tests todavía'
        )}
      </span>
      {c.goal && (
        <>
          <div className="bar" aria-label={`Meta ${num(c.goal.target)} ${c.unit}`}>
            <i style={{ width: `${Math.round((c.progress ?? 0) * 100)}%` }} />
          </div>
          <span className="sub">
            Meta {num(c.goal.target)} {c.unit}
          </span>
        </>
      )}
    </button>
  );
}

function GoalSheet({ c, onClose }: { c: GoalCard; onClose: () => void }) {
  const { data, store, user, flat, toast } = useApp();
  const [target, setTarget] = useState<number | undefined>(c.goal?.target);
  const hist = testHistory(data.tests, c.assessment.key);
  const time = c.unit === 's';
  const band = time ? prilepin(c.last?.value) : undefined;
  const loaded = time ? [] : loadedProgress(flat, c.assessment.related);
  const changed = target !== c.goal?.target;
  return (
    <Sheet
      title={c.assessment.name}
      onClose={onClose}
      right={
        changed ? (
          <button
            type="button"
            className="r"
            onClick={() => {
              store.saveGoal(user.uid, c.assessment.key, target ?? null);
              toast(target === undefined ? 'Meta quitada' : `Meta: ${num(target)} ${c.unit}`);
              onClose();
            }}
          >
            Guardar
          </button>
        ) : undefined
      }
    >
      <div className="large">
        <small>
          {c.last ? `Último test: ${shortDate(c.last.date)}` : 'Sin tests todavía'}
          {c.best !== undefined ? ` · Mejor: ${num(c.best)} ${c.unit}` : ''}
        </small>
        <h2>
          {c.last ? num(c.last.value) : '—'} {c.unit}
        </h2>
      </div>
      <div className="scroll">
        <section className="group">
          <h3>Meta</h3>
          <CompactStepper
            label="Objetivo"
            sub={target === undefined ? 'Tocá el número para poner una meta' : 'Tocá el número para quitarla'}
            value={target}
            placeholder={c.goal?.target ?? Math.round((c.last?.value ?? 10) * 1.25)}
            onChange={setTarget}
          />
        </section>

        {band && (
          <p className="banner" style={{ margin: 0 }}>
            Con tu máximo de {num(c.last!.value)} s, Prilepin dice series de {band.perSet[0]}–{band.perSet[1]} s, {band.sets[0]}–{band.sets[1]} series ({band.total[0]}–
            {band.total[1]} s en total).
          </p>
        )}

        {hist.length > 0 && (
          <section className="group">
            <h3>Tests</h3>
            <LineChart
              label={`Evolución de ${c.assessment.name}`}
              points={hist.map((h) => ({ x: dayMonth(h.date), y: h.value }))}
              goal={target}
              format={(n) => num(n, 0)}
            />
            <div className="card tablewrap">
              <table className="t data">
                <tbody>
                  {[...hist].reverse().map((h, i, arr) => (
                    <tr key={h.id}>
                      <td>{h.label ?? `Test del ${shortDate(h.date)}`}</td>
                      <td style={{ textAlign: 'right' }}>
                        {num(h.value)} {c.unit}
                        {arr[i + 1] && <span className="d">{signed(h.value - arr[i + 1].value, 0)}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {loaded.length > 0 && (
          <section className="group">
            <h3>Lastrados en el camino</h3>
            <p className="note" style={{ margin: '0 4px 8px' }}>
              La serie más pesada de cada sesión con lastre, para ver cómo subiste entre un test y otro.
            </p>
            <div className="card tablewrap">
              <table className="t data">
                <tbody>
                  {[...loaded].reverse().map((p) => (
                    <tr key={p.date + p.itemKey}>
                      <td>{shortDate(p.date)}</td>
                      <td style={{ textAlign: 'right' }}>
                        +{num(p.kg)} kg · {p.reps.join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {!hist.length && !loaded.length && <p className="note">Cargá tu primer test con el botón + de Metas.</p>}
      </div>
    </Sheet>
  );
}

function BodySheet({ onClose }: { onClose: () => void }) {
  const { data } = useApp();
  const weeks = weeklyWeight(data.body);
  const meds = measurements(data.body);
  return (
    <Sheet title="Cuerpo" onClose={onClose}>
      <div className="scroll">
        <section className="group">
          <h3>Peso: promedio semanal</h3>
          <LineChart label="Promedio semanal de peso" points={weeks.slice(-12).map((w) => ({ x: dayMonth(w.monday), y: w.avg }))} format={(n) => fixed(n)} />
          {weeks.length ? (
            <div className="card tablewrap">
              <table className="t data">
                <thead>
                  <tr>
                    <th>Semana del</th>
                    <th>Promedio</th>
                    <th>Pesajes</th>
                    <th>Cambio</th>
                  </tr>
                </thead>
                <tbody>
                  {[...weeks].reverse().slice(0, 12).map((w) => (
                    <tr key={w.monday}>
                      <td>{shortDate(w.monday)}</td>
                      <td>{fixed(w.avg)} kg</td>
                      <td>{w.n}</td>
                      <td>{w.delta !== undefined ? `${signed(w.delta)} kg` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note">Todavía no hay pesajes.</p>
          )}
        </section>

        <section className="group">
          <h3>Medidas (cm)</h3>
          {meds.length ? (
            <div className="card tablewrap">
              <table className="t data">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    {MEASURES.map(([k, l]) => (
                      <th key={k}>{l}</th>
                    ))}
                    <th>Cint. ÷ brazo</th>
                  </tr>
                </thead>
                <tbody>
                  {[...meds].reverse().map((m) => (
                    <tr key={m.date}>
                      <td>{shortDate(m.date)}</td>
                      {MEASURES.map(([k]) => (
                        <td key={k}>
                          {m.values[k] !== undefined ? num(m.values[k]!) : '—'}
                          {m.deltas[k] !== undefined && <span className="d">({signed(m.deltas[k]!)})</span>}
                        </td>
                      ))}
                      <td>{m.ratio !== undefined ? fixed(m.ratio, 2) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note">Todavía no hay medidas. La primera es tu línea base.</p>
          )}
        </section>

        <section className="group">
          <h3>Cómo leerlo</h3>
          <div className="card tablewrap">
            <table className="t">
              <tbody>
                <tr>
                  <td>Sube el peso, sube el brazo, la cintura estable o sube poco</td>
                  <td>Estás ganando músculo</td>
                </tr>
                <tr>
                  <td>Sube el peso y la cintura sube más rápido que el brazo y el pecho</td>
                  <td>Estás comiendo de más o entrenando de menos</td>
                </tr>
                <tr>
                  <td>El peso no se mueve y las medidas tampoco</td>
                  <td>Estás comiendo lo justo para mantener</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="note" style={{ margin: '8px 4px 0' }}>
            Una ganancia razonable es de 0,5 a 1 kg por mes, sin que la cintura suba más de 0,5 a 1 cm. Si cintura ÷ brazo baja con el tiempo, el brazo crece más rápido que la cintura.
          </p>
        </section>
      </div>
    </Sheet>
  );
}
