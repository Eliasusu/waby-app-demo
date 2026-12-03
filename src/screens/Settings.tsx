import { useRef, useState } from 'react';
import { useApp } from '../app/context';
import { addPause, capitalize, convertLegacy, longDate, mondayOf, shortDate, type Accent, type Theme } from '../domain';
import { Seg } from '../ui/components';
import { StatusBar } from '../ui/StatusBar';

const ACCENTS: { v: Accent; label: string; color: string }[] = [
  { v: 'waby', label: 'Waby', color: '#DC2626' },
  { v: 'olive', label: 'Oliva', color: '#5F6E2E' },
  { v: 'ocean', label: 'Océano', color: '#2B5F88' },
  { v: 'plum', label: 'Ciruela', color: '#7A4874' },
  { v: 'mono', label: 'Grafito', color: '#1F1E1C' },
];

export function Settings() {
  const { data, store, user, program, today, toast } = useApp();
  const s = data.settings;
  const save = (patch: Partial<typeof s>) => store.saveSettings(user.uid, patch);
  const file = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const thisMonday = mondayOf(today);
  const pausedNow = s.pauses.includes(thisMonday);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), email: user.email, ...data }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `waby-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importFile = async (f: File) => {
    setImporting(true);
    try {
      const json = JSON.parse(await f.text());
      const r = convertLegacy(program, json);
      await store.importData(user.uid, r);
      toast(`Importado: ${r.logs.length} sesiones, ${r.tests.length} tests, ${r.body.length} registros de cuerpo`);
    } catch (e) {
      console.error(e);
      toast('Ese archivo no es un export de la rutina vieja');
    } finally {
      setImporting(false);
      if (file.current) file.current.value = '';
    }
  };

  return (
    <>
      <StatusBar />
      <div className="large">
        <small>{user.email}</small>
        <h2>Config</h2>
      </div>
      <div className="scroll">
        <section className="group">
          <h3>Apariencia</h3>
          <div className="list">
            <div className="li" style={{ cursor: 'default' }}>
              <span>Tema</span>
              <Seg<Theme>
                label="Tema"
                value={s.theme}
                onChange={(theme) => save({ theme })}
                options={[
                  { v: 'system', label: 'Sistema' },
                  { v: 'light', label: 'Claro' },
                  { v: 'dark', label: 'Oscuro' },
                ]}
              />
            </div>
            <div className="li" style={{ cursor: 'default', flexWrap: 'wrap' }}>
              <span>Acento</span>
              <Seg<Accent>
                label="Acento"
                value={s.accent}
                onChange={(accent) => save({ accent })}
                options={ACCENTS.map((a) => ({
                  v: a.v,
                  label: (
                    <>
                      <i className="dot" style={{ background: a.color }} />
                      {a.label}
                    </>
                  ),
                }))}
              />
            </div>
          </div>
        </section>

        <section className="group">
          <h3>Plan</h3>
          <div className="list">
            <div className="li" style={{ cursor: 'default' }}>
              <span>
                Rutina
                <span className="sub">
                  {program.name}: {program.mesocycles.map((m) => m.name.toLowerCase()).join(', ')}
                </span>
              </span>
            </div>
            <label className="li">
              <span>
                Inicio
                <span className="sub">{capitalize(longDate(s.start))}</span>
              </span>
              <input type="date" value={s.start} onChange={(e) => e.target.value && save({ start: mondayOf(e.target.value) })} />
            </label>
            <button
              type="button"
              className="li"
              disabled={pausedNow}
              onClick={() => {
                save({ pauses: addPause(s, today) });
                toast('Esta semana no cuenta: el plan se corrió una semana');
              }}
            >
              <span>
                Correr el plan 1 semana
                <span className="sub">{pausedNow ? 'Esta semana ya está en pausa' : 'Para cuando perdés una semana entera: esta semana no cuenta y todo lo que sigue se corre'}</span>
              </span>
              <span className="chev">›</span>
            </button>
            {s.pauses.map((p) => (
              <div className="li" key={p} style={{ cursor: 'default' }}>
                <span>
                  Pausa
                  <span className="sub">Semana del {shortDate(p)}</span>
                </span>
                <button type="button" className="link" onClick={() => save({ pauses: s.pauses.filter((x) => x !== p) })}>
                  Quitar
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="group">
          <h3>Datos</h3>
          <div className="list">
            <button type="button" className="li" onClick={exportData}>
              <span>
                Exportar mis datos
                <span className="sub">Un JSON con sesiones, tests, cuerpo, metas y configuración</span>
              </span>
              <span className="chev">›</span>
            </button>
            <button type="button" className="li" disabled={importing} onClick={() => file.current?.click()}>
              <span>
                Importar la rutina vieja
                <span className="sub">{importing ? 'Importando…' : 'El JSON exportado del artifact "Rutina de calistenia"'}</span>
              </span>
              <span className="chev">›</span>
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          </div>
        </section>

        <section className="group">
          <h3>Cuenta</h3>
          <div className="list">
            <div className="li" style={{ cursor: 'default' }}>
              <span>
                {user.name}
                <span className="sub">{user.email}</span>
              </span>
            </div>
            <button type="button" className="li" onClick={() => store.signOut()} style={{ color: 'var(--accent)' }}>
              Cerrar sesión
            </button>
          </div>
        </section>

        <p className="note" style={{ textAlign: 'center' }}>
          Demo de Waby · v{__APP_VERSION__} · {store.mode === 'local' ? 'modo local' : 'Firebase'}
        </p>
      </div>
    </>
  );
}
