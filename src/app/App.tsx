import { useCallback, useEffect, useMemo, useState } from 'react';
import { createStore, emptyData, type AuthState, type SyncState } from '../data';
import { PROGRAMS, DEFAULT_PROGRAM_ID, buildSchedule, flatten, isPR, testMarks, today as todayIso, type UserData } from '../domain';
import { Glossary, GuideView, Icon, Logo, Sheet, Terms } from '../ui/components';
import { Blocks } from '../screens/Blocks';
import { Goals } from '../screens/Goals';
import { Settings } from '../screens/Settings';
import { Train } from '../screens/Train';
import { Ctx, type AppCtx, type Focus, type InfoContent, type Tab } from './context';

const store = createStore();
const TABS: { id: Tab; label: string; icon: keyof typeof Icon }[] = [
  { id: 'entrenar', label: 'Entrenar', icon: 'train' },
  { id: 'bloques', label: 'Bloques', icon: 'blocks' },
  { id: 'metas', label: 'Metas', icon: 'goals' },
  { id: 'config', label: 'Config', icon: 'config' },
];
const tabFromHash = (): Tab => {
  const h = location.hash.slice(1) as Tab;
  return TABS.some((t) => t.id === h) ? h : 'entrenar';
};

export function applyTheme(theme: string, accent: string) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  root.setAttribute('data-accent', accent);
  try {
    localStorage.setItem('waby-theme', JSON.stringify({ theme, accent }));
  } catch {
    /* nada */
  }
  // Con tema 'system' cada meta vuelve a su color por modo; con tema forzado, las dos toman el fondo de ese tema.
  const forced = theme === 'system' ? null : getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const isDark = m.media.includes('dark');
    m.content = forced || (isDark ? THEME_COLOR.dark : THEME_COLOR.light);
  });
}

const THEME_COLOR = { light: '#F5F4EE', dark: '#1C1B19' };

function Splash({ out }: { out: boolean }) {
  return (
    <div className={'splash' + (out ? ' out' : '')} aria-hidden={out}>
      <div className="logo">
        <Logo color="var(--on-accent)" />
      </div>
      <h1>Waby</h1>
      <p>Demo de Waby</p>
    </div>
  );
}

function Gate({ auth }: { auth: AuthState }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (auth.status === 'denied')
    return (
      <div className="gate">
        <div className="logo">
          <Logo color="var(--on-accent)" />
        </div>
        <h1>Todavía no tenés acceso</h1>
        <p>
          Entraste como <b>{auth.email}</b>. Esta demo es privada: pedile acceso a Elias.
        </p>
        <button className="btn ghost" type="button" onClick={() => store.signOut()}>
          Usar otra cuenta
        </button>
      </div>
    );
  return (
    <div className="gate">
      <div className="logo">
        <Logo color="var(--on-accent)" />
      </div>
      <h1>Waby</h1>
      <p>Tu rutina por bloques: anotá cada serie, seguí tus PR y tus metas.</p>
      <button
        className="btn"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr('');
          try {
            await store.signIn();
          } catch {
            setErr('No se pudo entrar. Probá de nuevo.');
          } finally {
            setBusy(false);
          }
        }}
      >
        Entrar con Google
      </button>
      {err && <p role="alert">{err}</p>}
      <p className="note">Demo de Waby</p>
    </div>
  );
}

export function App() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [data, setData] = useState<UserData | null>(null);
  const [sync, setSync] = useState<SyncState>({ online: navigator.onLine, pending: 0 });
  const [minSplash, setMinSplash] = useState(true);
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [infoContent, setInfo] = useState<InfoContent | null>(null);
  const [toastMsg, setToast] = useState('');
  const [today, setToday] = useState(todayIso());

  useEffect(() => store.onAuth(setAuth), []);
  useEffect(() => {
    const t = setTimeout(() => setMinSplash(false), 900);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (auth.status !== 'ready') {
      setData(null);
      return;
    }
    return store.subscribe(auth.user.uid, setData, setSync);
  }, [auth]);
  useEffect(() => {
    if (data) applyTheme(data.settings.theme, data.settings.accent);
  }, [data?.settings.theme, data?.settings.accent]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    const onVis = () => document.visibilityState === 'visible' && setToday(todayIso());
    window.addEventListener('hashchange', onHash);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const go = useCallback((t: Tab, f?: Focus) => {
    if (f) setFocus(f);
    setTab(t);
    history.replaceState(null, '', '#' + t);
  }, []);

  const d = data ?? emptyData();
  const program = PROGRAMS[d.settings.programId] ?? PROGRAMS[DEFAULT_PROGRAM_ID];
  const schedule = useMemo(() => buildSchedule(program, d.settings), [program, d.settings]);
  const { flat, marks, prs } = useMemo(() => {
    const flat = flatten(program, d.logs);
    const marks = testMarks(program, d.tests);
    const prs = new Set(flat.filter((s) => isPR(s, flat, marks)).map((s) => `${s.logId}|${s.itemKey}|${s.index}`));
    return { flat, marks, prs };
  }, [program, d.logs, d.tests]);

  const loading = auth.status === 'loading' || (auth.status === 'ready' && !data);
  const showSplash = minSplash || loading;

  const ctx: AppCtx | null =
    auth.status === 'ready' && data
      ? {
          store,
          user: auth.user,
          data,
          sync,
          program,
          schedule,
          today,
          flat,
          marks,
          prs,
          tab,
          go,
          focus,
          setFocus,
          info: setInfo,
          toast: setToast,
        }
      : null;

  return (
    <div className="app">
      <Splash out={!showSplash} />
      {!loading && !ctx && <Gate auth={auth} />}
      {ctx && (
        <Ctx.Provider value={ctx}>
          {tab === 'entrenar' && <Train />}
          {tab === 'bloques' && <Blocks />}
          {tab === 'metas' && <Goals />}
          {tab === 'config' && <Settings />}
          <nav className="tabs" aria-label="Secciones">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {Icon[t.icon]}
                </svg>
                {t.label}
              </button>
            ))}
          </nav>
          {infoContent && (
            <Sheet title={infoContent.title} onClose={() => setInfo(null)}>
              <div className="scroll">
                {infoContent.text?.map((t) => (
                  <p className="banner" key={t} style={{ margin: 0 }}>
                    {t}
                  </p>
                ))}
                {infoContent.sections && <GuideView sections={infoContent.sections} />}
                {infoContent.terms && infoContent.terms.length > 0 && (
                  <div className="group">
                    <h3>Glosario</h3>
                    <Terms terms={infoContent.terms} />
                  </div>
                )}
                {infoContent.glossary && <Glossary program={program} />}
              </div>
            </Sheet>
          )}
          {toastMsg && (
            <div className="toast" role="status">
              {toastMsg}
            </div>
          )}
        </Ctx.Provider>
      )}
    </div>
  );
}
