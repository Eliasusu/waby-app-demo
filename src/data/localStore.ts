import { sessionId, type UserData } from '../domain';
import { clean, defaultSettings, emptyData, type AuthState, type Store } from './store';

/**
 * Modo local: todo en localStorage, sin login. Sirve para desarrollar y probar sin Firebase
 * (`pnpm dev:local`) o cuando la app se abre sin configuración.
 */
const KEY = 'waby-local-v1';
const USER = { uid: 'local', email: 'local@waby', name: 'Modo local' };

function load(): UserData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const d = JSON.parse(raw) as UserData;
    return { ...emptyData(), ...d, settings: { ...defaultSettings(), ...d.settings } };
  } catch {
    return emptyData();
  }
}

export function createLocalStore(): Store {
  let data = load();
  const listeners = new Set<(d: UserData) => void>();
  let signedIn = localStorage.getItem(KEY + '-out') !== '1';
  const authListeners = new Set<(a: AuthState) => void>();
  const auth = (): AuthState => (signedIn ? { status: 'ready', user: USER } : { status: 'signedOut' });

  const commit = (next: UserData) => {
    data = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* sin espacio: se pierde al recargar */
    }
    listeners.forEach((l) => l(data));
    return Promise.resolve();
  };

  return {
    mode: 'local',
    onAuth(cb) {
      authListeners.add(cb);
      cb(auth());
      return () => authListeners.delete(cb);
    },
    async signIn() {
      signedIn = true;
      localStorage.removeItem(KEY + '-out');
      authListeners.forEach((l) => l(auth()));
    },
    async signOut() {
      signedIn = false;
      localStorage.setItem(KEY + '-out', '1');
      authListeners.forEach((l) => l(auth()));
    },
    subscribe(_uid, cb, onSync) {
      listeners.add(cb);
      cb(data);
      onSync({ online: true, pending: 0 });
      return () => listeners.delete(cb);
    },
    saveSet(_uid, ref, itemKey, index, set) {
      const id = sessionId(ref.mesoId, ref.week, ref.slotId);
      const prev = data.logs[id] ?? { id, mesoId: ref.mesoId, week: ref.week, slotId: ref.slotId, dayId: ref.dayId, date: ref.date, entries: {} };
      const entry = { sets: { ...(prev.entries[itemKey]?.sets ?? {}) } };
      if (set) entry.sets[String(index)] = clean(set);
      else delete entry.sets[String(index)];
      const log = { ...prev, entries: { ...prev.entries, [itemKey]: entry }, updatedAt: new Date().toISOString() };
      return commit({ ...data, logs: { ...data.logs, [id]: log } });
    },
    saveTest(_uid, test) {
      const prev = data.tests[test.id];
      const merged = prev ? { ...prev, ...test, values: { ...prev.values, ...test.values } } : test;
      return commit({ ...data, tests: { ...data.tests, [test.id]: merged } });
    },
    saveBody(_uid, entry) {
      return commit({ ...data, body: { ...data.body, [entry.date]: { ...data.body[entry.date], ...clean(entry) } } });
    },
    saveGoal(_uid, key, target) {
      const goals = { ...data.goals };
      if (target === null) delete goals[key];
      else goals[key] = { key, target };
      return commit({ ...data, goals });
    },
    saveSettings(_uid, patch) {
      return commit({ ...data, settings: { ...data.settings, ...patch } });
    },
    importData(_uid, imp) {
      const logs = { ...data.logs };
      imp.logs.forEach((l) => (logs[l.id] = l));
      const tests = { ...data.tests };
      imp.tests.forEach((t) => (tests[t.id] = { ...tests[t.id], ...t, values: { ...tests[t.id]?.values, ...t.values } }));
      const body = { ...data.body };
      imp.body.forEach((b) => (body[b.date] = { ...body[b.date], ...b }));
      return commit({ ...data, logs, tests, body });
    },
  };
}
