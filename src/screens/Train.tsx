import { useState } from 'react';
import { useApp } from '../app/context';
import {
  addDays,
  capitalize,
  findWeek,
  fmtSet,
  fmtSummary,
  glossaryFor,
  isDeload,
  isPR,
  isoWeekday,
  lastFor,
  locate,
  longDate,
  prescFor,
  sessionId,
  setsFor,
  shortDate,
  suggest,
  weekNote,
  weekSlots,
  weekdayName,
  weekdayShort,
  type FlatSet,
  type Mesocycle,
  type PlanWeek,
  type SetLog,
  type SlotState,
  type TrainingItem,
} from '../domain';
import { InfoButton, Sheet } from '../ui/components';
import { StatusBar } from '../ui/StatusBar';
import { TimerSheet } from '../ui/Timer';
import { DateRow, SetSheet, TestSheet, useTimeContext } from './sheets';

export function slotLabel(m: Mesocycle, s: SlotState['slot']) {
  const d = m.days[s.day];
  if (d.name.startsWith('Día')) return `${s.day} · ${weekdayShort(s.weekday)}`;
  return capitalize(weekdayShort(s.weekday));
}

/** Primer número después de "×" ("4 × 6–8" → 6) o entre paréntesis en EMOM ("(15 reps)" → 15). */
function suggestedReps(presc: string): number | undefined {
  const m = presc.match(/\((\d+) reps\)/) ?? presc.match(/×\s*(\d+)/) ?? presc.match(/(\d+)\s*(?:–\d+)?\s*por minuto/);
  return m ? Number(m[1]) : undefined;
}

export function Train() {
  const app = useApp();
  const { schedule, data, today, focus, setFocus, program } = app;
  const refDate = focus?.date ?? today;
  const [picker, setPicker] = useState(false);
  const [test, setTest] = useState(false);
  const loc = locate(schedule, refDate);
  const sugg = suggest(schedule, data.logs, refDate);

  let plan: PlanWeek | undefined;
  let states: SlotState[] = [];
  let state: SlotState | undefined;
  const pinned = focus?.mesoId ? findWeek(schedule, focus.mesoId, focus.week ?? 1) : undefined;
  if (pinned || loc.kind === 'week') {
    plan = pinned ?? (loc.kind === 'week' ? loc.plan : undefined)!;
    states = weekSlots(plan, data.logs, today);
    if (focus?.slotId) state = states.find((s) => s.slot.id === focus.slotId);
    else if (sugg.kind === 'train') state = sugg.state;
  }
  const meso = plan?.meso;
  const day = state && meso ? meso.days[state.slot.day] : undefined;
  const logDate = refDate < today ? refDate : today;
  const deload = plan && meso ? isDeload(meso, plan.week) : false;

  const header = plan ? `${capitalize(longDate(refDate))} · ${plan.meso.name} · Semana ${plan.week}${deload ? ' (descarga)' : ''}` : capitalize(longDate(refDate));
  const title = day?.name ?? (sugg.kind === 'rest' ? 'Descanso' : sugg.kind === 'weekDone' ? 'Semana completa' : sugg.kind === 'paused' ? 'Semana en pausa' : 'Entrenar');

  const openInfo = () => {
    if (!meso || !plan) return app.info({ title: 'Guía', sections: Object.values(program.guide), glossary: true });
    app.info({
      title: day ? day.name : `Semana ${plan.week}`,
      text: [weekNote(meso, plan.week)],
      sections: meso.guide.map((g) => program.guide[g]).filter(Boolean),
    });
  };

  return (
    <>
      <StatusBar />
      <div className="large">
        <button type="button" className="picker" onClick={() => setPicker(true)} aria-label="Cambiar el día">
          <small>{header}</small>
        </button>
        <h2>
          {title}
          <InfoButton onClick={openInfo} label="Cómo es esta sesión" />
        </h2>
      </div>
      <div className="scroll">
        {focus && (
          <button type="button" className="link" style={{ justifySelf: 'start', marginTop: -10 }} onClick={() => setFocus(null)}>
            ‹ {focus.date !== today ? 'Volver a hoy' : 'Volver a la de hoy'}
          </button>
        )}

        {plan && meso && (
          <div className="week" role="list" aria-label="Sesiones de la semana">
            {states.map((s) => (
              <button
                key={s.id}
                role="listitem"
                type="button"
                className={'chip ' + s.status + (state?.id === s.id ? ' on' : '')}
                aria-pressed={state?.id === s.id}
                onClick={() => setFocus({ date: refDate, slotId: s.slot.id, mesoId: meso.id, week: plan!.week })}
              >
                {slotLabel(meso, s.slot)}
              </button>
            ))}
          </div>
        )}

        {deload && plan && meso && (
          <div className="banner">
            <span>{weekNote(meso, plan.week)}</span>
            <button className="btn small" type="button" onClick={() => setTest(true)}>
              Cargar test
            </button>
          </div>
        )}

        {!state && <EmptyState />}

        {state && plan && meso && day && (
          <>
            {state.status === 'pending' && state.slot.weekday < isoWeekday(refDate) && (
              <p className="banner" style={{ margin: 0 }}>
                Es la sesión del {weekdayName(state.slot.weekday)} que quedó pendiente. Hacela hoy y la semana sigue en orden.
              </p>
            )}
            {state.log && state.log.date !== refDate && (
              <p className="note" style={{ margin: '-6px 4px 0' }}>
                Hecha el {longDate(state.log.date)}.
              </p>
            )}
            {state.status === 'skipped' && !state.log && (
              <p className="note" style={{ margin: '-6px 4px 0' }}>
                Quedó salteada. Si la hiciste, cargala igual.
              </p>
            )}
            {day.items.map((item) => (
              <ItemBlock key={item.key} item={item} plan={plan} state={state} logDate={state.log?.date ?? logDate} />
            ))}
          </>
        )}
      </div>

      {picker && (
        <Sheet short title="Ir a otro día" onClose={() => setPicker(false)}>
          <div className="scroll">
            <DateRow
              value={refDate}
              label="Día"
              onChange={(d) => {
                setFocus(d === today ? null : { date: d });
                setPicker(false);
              }}
            />
            <div className="list">
              {[
                ['Hoy', today],
                ['Ayer', addDays(today, -1)],
                ['Hace una semana', addDays(today, -7)],
              ].map(([label, d]) => (
                <button
                  key={d}
                  type="button"
                  className="li"
                  onClick={() => {
                    setFocus(d === today ? null : { date: d });
                    setPicker(false);
                  }}
                >
                  {label}
                  <span className="chev">{shortDate(d)} ›</span>
                </button>
              ))}
            </div>
            <p className="note" style={{ margin: '0 4px' }}>
              Para cargar algo atrasado elegí el día en que lo hiciste. Las sesiones se guardan por bloque y semana: un lunes hecho el martes sigue siendo el lunes.
            </p>
          </div>
        </Sheet>
      )}
      {test && <TestSheet onClose={() => setTest(false)} />}
    </>
  );
}

function EmptyState() {
  const { schedule, data, today, focus, setFocus, go } = useApp();
  const refDate = focus?.date ?? today;
  const s = suggest(schedule, data.logs, refDate);
  const card = (text: string, action?: { label: string; onClick: () => void }) => (
    <div className="banner">
      <span>{text}</span>
      {action && (
        <button className="btn ghost small" type="button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
  switch (s.kind) {
    case 'rest':
      return card(`Hoy descansás. La próxima es la del ${weekdayName(s.next.slot.weekday)} (${s.plan.meso.days[s.next.slot.day].name}).`, {
        label: 'Entrenar igual',
        onClick: () => setFocus({ date: refDate, slotId: s.next.slot.id }),
      });
    case 'weekDone':
      return card(
        s.next
          ? `Hiciste todas las sesiones de la semana. La próxima arranca el ${longDate(s.next.start)}: ${s.next.meso.name}, semana ${s.next.week}.`
          : 'Hiciste todas las sesiones. Era la última semana del plan.',
      );
    case 'paused':
      return card(`Esta semana está en pausa y no cuenta para el plan.${s.next ? ` Seguís el ${longDate(s.next.start)}.` : ''}`, {
        label: 'Ver en Config',
        onClick: () => go('config'),
      });
    case 'before':
      return card(`El plan arranca el ${longDate(s.next.start)} con el bloque ${s.next.meso.name.toLowerCase()}.`);
    case 'after':
      return card('Terminaste el plan. Podés ver todo lo que hiciste en Bloques y Metas.', { label: 'Ver metas', onClick: () => go('metas') });
    default:
      return null;
  }
}

type Editing = { index: number } | null;

function ItemBlock({ item, plan, state, logDate }: { item: TrainingItem; plan: PlanWeek; state: SlotState; logDate: string }) {
  const app = useApp();
  const { program, data, store, user, prs, flat } = app;
  const [editing, setEditing] = useState<Editing>(null);
  const meso = plan.meso;
  const presc = prescFor(item, meso, plan.week);
  const tctx = useTimeContext(item.exercise);

  const openInfo = () =>
    app.info({
      title: item.name,
      text: item.note ? [item.note] : undefined,
      sections: item.guide && program.guide[item.guide] ? [program.guide[item.guide]] : undefined,
      terms: glossaryFor(program, item.name, presc, item.exercise?.name ?? ''),
    });

  if (item.kind === 'info') {
    return (
      <section className="group">
        <h3>
          <span className="title">
            {item.tag && <b>{item.tag}</b>}
            <span>{item.name}</span>
          </span>
          <span className="meta">
            <InfoButton onClick={openInfo} label={`Detalle de ${item.name}`} />
          </span>
        </h3>
        <div className="card" style={{ padding: '12px 14px' }}>
          {presc}
        </div>
      </section>
    );
  }

  const ex = item.exercise!;
  const logId = sessionId(meso.id, plan.week, state.slot.id);
  const entry = state.log?.entries[item.key];
  const logged: Record<number, SetLog> = {};
  for (const [k, s] of Object.entries(entry?.sets ?? {})) if (s && typeof s.v === 'number') logged[Number(k)] = s;
  const n = setsFor(item, meso, plan.week);
  const maxLogged = Math.max(-1, ...Object.keys(logged).map(Number));
  const rows = Math.max(n, maxLogged + 1);
  const last = lastFor(program, data.logs, item, logId, logDate);
  const time = ex.metricType === 'TIME';
  const meta = [
    item.kind === 'emom' ? 'EMOM' : null,
    time ? 'Tiempo' : item.loaded ? (ex.load === 'EXTERNAL' ? 'Barra' : 'Lastre') : 'Peso corporal',
    ex.perSide ? 'por pierna' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const save = (index: number, s: { kg?: number; v: number } | null) => {
    const ref = { mesoId: meso.id, week: plan.week, slotId: state.slot.id, dayId: state.slot.day, date: logDate, isNew: !state.log };
    if (!s) {
      store.saveSet(user.uid, ref, item.key, index, null);
      setEditing(null);
      return;
    }
    const at = logged[index]?.at ?? new Date().toISOString();
    const set: SetLog = { v: s.v, at, ...(s.kg !== undefined ? { kg: s.kg } : {}) };
    const candidate: FlatSet = {
      logId,
      itemKey: item.key,
      index,
      exerciseId: ex.id,
      metric: ex.metricType,
      kind: item.kind,
      deload: isDeload(meso, plan.week),
      date: logDate,
      at,
      v: s.v,
      kg: s.kg ?? 0,
    };
    const others = flat.filter((f) => !(f.logId === logId && f.itemKey === item.key && f.index === index));
    if (isPR(candidate, [...others, candidate])) app.toast(`¡Nuevo PR! ${fmtSet(item, set)}`);
    store.saveSet(user.uid, ref, item.key, index, set);
    setEditing(null);
  };

  const defaults = (index: number) => {
    const cur = logged[index];
    const prevHere = logged[index - 1] ?? Object.values(logged).pop();
    const prevTime = last?.sets[index] ?? last?.sets[last.sets.length - 1];
    const src = cur ?? prevHere ?? prevTime;
    return {
      kg: src?.kg ?? ex.defaultKg ?? 0,
      v: src?.v ?? suggestedReps(presc) ?? (time ? 10 : 5),
    };
  };

  return (
    <section className="group">
      <h3>
        <span className="title">
          {item.tag && <b>{item.tag}</b>}
          <span>{item.short ?? item.name}</span>
        </span>
        <span className="meta">
          {meta}
          <InfoButton onClick={openInfo} label={`Detalle de ${item.name}`} />
        </span>
      </h3>
      <p className="presc">{presc}</p>
      <p className="last">
        {last ? (
          <>
            La última vez ({shortDate(last.log.date)}): <b>{fmtSummary(item, last.sets)}</b>
          </>
        ) : (
          'Todavía no hay registros de este ejercicio.'
        )}
      </p>
      <div className="card">
        {Array.from({ length: rows }, (_, i) => {
          const s = logged[i];
          const isPr = prs.has(`${logId}|${item.key}|${i}`);
          return (
            <button key={i} type="button" className="row" onClick={() => setEditing({ index: i })} aria-label={s ? `Editar serie ${i + 1}` : `Anotar serie ${i + 1}`}>
              <span className="n">{item.kind === 'emom' ? '∑' : i + 1}</span>
              {s ? (
                <span className="v">
                  {item.loaded && !time ? (
                    <>
                      {fmtSet(item, s).split(' × ')[0]}
                      <span className="x">×</span>
                      {s.v}
                    </>
                  ) : (
                    fmtSet(item, s)
                  )}
                </span>
              ) : (
                <span className="empty">{item.kind === 'emom' ? 'Reps totales' : `Serie ${i + 1}`}</span>
              )}
              {isPr ? <span className="tag pr">PR</span> : s ? <span /> : <span className="plus">{time ? 'Cronometrar' : 'Anotar'}</span>}
            </button>
          );
        })}
        {item.kind === 'sets' && maxLogged + 1 >= n && (
          <button type="button" className="row add" onClick={() => setEditing({ index: rows })}>
            + Serie extra
          </button>
        )}
      </div>

      {editing && !time && (
        <SetSheet
          item={item}
          title={item.kind === 'emom' ? 'EMOM' : `Serie ${editing.index + 1}`}
          initial={defaults(editing.index)}
          lastText={last ? fmtSummary(item, last.sets) : undefined}
          exists={!!logged[editing.index]}
          onSave={(s) => save(editing.index, s)}
          onDelete={() => save(editing.index, null)}
          onClose={() => setEditing(null)}
        />
      )}
      {editing && time && (
        <TimerSheet
          title={`Serie ${editing.index + 1}`}
          subtitle={`${item.name} · ${presc}`}
          best={tctx.best}
          band={tctx.band}
          initial={logged[editing.index]?.v}
          onSave={(secs) => save(editing.index, { v: secs })}
          onDelete={logged[editing.index] ? () => save(editing.index, null) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
