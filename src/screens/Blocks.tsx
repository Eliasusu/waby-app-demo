import { Fragment, useState } from 'react';
import { useApp } from '../app/context';
import { addDays, isDeload, locate, prescFor, shortDate, weekLabel, weekSlots, type PlanWeek } from '../domain';
import { InfoButton } from '../ui/components';
import { StatusBar } from '../ui/StatusBar';
import { slotLabel } from './Train';

export function Blocks() {
  const app = useApp();
  const { schedule, program, today } = app;
  const loc = locate(schedule, today);
  const current = loc.kind === 'week' ? loc.plan : undefined;
  const [open, setOpen] = useState<string | null>(current ? `${current.meso.id}-${current.week}` : null);

  return (
    <>
      <StatusBar />
      <div className="large">
        <small>
          {program.name} · {shortDate(schedule.start)} al {shortDate(schedule.end)}
        </small>
        <h2>
          Bloques
          <InfoButton onClick={() => app.info({ title: 'Guía', sections: Object.values(program.guide) })} label="Guía de la rutina" />
        </h2>
      </div>
      <div className="scroll">
        <div className="list">
          <button type="button" className="li" onClick={() => app.info({ title: 'Guía', sections: Object.values(program.guide) })}>
            <span>
              Guía
              <span className="sub">Semana tipo, entrada en calor, pesos, descarga, discos y Prilepin</span>
            </span>
            <span className="chev">›</span>
          </button>
          <button type="button" className="li" onClick={() => app.info({ title: 'Glosario', glossary: true })}>
            <span>
              Glosario
              <span className="sub">{program.glossary.length} términos de la rutina</span>
            </span>
            <span className="chev">›</span>
          </button>
        </div>

        {program.mesocycles.map((m) => {
          const weeks = schedule.weeks.filter((w) => w.meso.id === m.id);
          const first = weeks[0];
          const lastW = weeks[weeks.length - 1];
          const isCurrent = current?.meso.id === m.id;
          return (
            <details className="blk" key={m.id} open={isCurrent || undefined}>
              <summary>
                <span>
                  <b>{m.name}</b>
                  <br />
                  <span>
                    {shortDate(first.start)} al {shortDate(addDays(lastW.start, 6))} · {m.weeks} semanas
                  </span>
                </span>
                <InfoButton
                  onClick={() =>
                    app.info({ title: `Bloque ${m.name.toLowerCase()}`, text: [m.weekNotes.default ?? ''], sections: m.guide.map((g) => program.guide[g]).filter(Boolean) })
                  }
                  label={`Guía del bloque ${m.name}`}
                />
              </summary>
              {weeks.map((w) => {
                const k = `${m.id}-${w.week}`;
                const pausesBefore = schedule.pauses.filter((p) => p < w.start && p > addDays(w.start, -8));
                return (
                  <Fragment key={k}>
                    {pausesBefore.map((p) => (
                      <div className="pause" key={p}>
                        Pausa · semana del {shortDate(p)}
                      </div>
                    ))}
                    <WeekRow w={w} now={current === w} open={open === k} onToggle={() => setOpen(open === k ? null : k)} />
                  </Fragment>
                );
              })}
            </details>
          );
        })}
      </div>
    </>
  );
}

function WeekRow({ w, now, open, onToggle }: { w: PlanWeek; now: boolean; open: boolean; onToggle: () => void }) {
  const { data, today, go } = useApp();
  const states = weekSlots(w, data.logs, today);
  const m = w.meso;
  const mainDays = [...new Set(m.slots.map((s) => s.day))].filter((d) => m.days[d].items.some((it) => it.short));
  return (
    <div className={'wk' + (now ? ' now' : '')}>
      <button type="button" className="wk-head" onClick={onToggle} aria-expanded={open}>
        <span>
          <b>{weekLabel(m, w.week)}</b> <span>· {shortDate(w.start)}</span>
        </span>
        <span>{open ? '▾' : '▸'}</span>
      </button>
      <div className="week" style={{ padding: 0 }}>
        {states.map((s) => (
          <button
            key={s.id}
            type="button"
            className={'chip ' + s.status}
            onClick={() => go('entrenar', { date: s.log?.date ?? s.planned, slotId: s.slot.id, mesoId: m.id, week: w.week })}
            aria-label={`${slotLabel(m, s.slot)}: ${s.status === 'done' ? 'hecha' : s.status === 'skipped' ? 'salteada' : 'pendiente'}`}
          >
            {slotLabel(m, s.slot)}
          </button>
        ))}
      </div>
      {open && (
        <div className="wk-detail">
          {mainDays.map((d) => (
            <div key={d}>
              <b>{m.days[d].name}</b>
              {m.days[d].items
                .filter((it) => it.short)
                .map((it) => (
                  <div key={it.key}>
                    {it.short}: {prescFor(it, m, w.week)}
                  </div>
                ))}
            </div>
          ))}
          {isDeload(m, w.week) && <div className="note">Semana de descarga: tests en Metas.</div>}
        </div>
      )}
    </div>
  );
}
