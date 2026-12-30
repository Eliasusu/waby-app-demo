import type { FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QuerySnapshot,
} from 'firebase/firestore';
import { sessionId, type UserData } from '../domain';
import { clean, defaultSettings, emptyData, type Store } from './store';

/**
 * Firestore con caché offline persistente: las escrituras sin conexión quedan en cola y se suben solas.
 *
 * users/{uid}                 { settings }
 * users/{uid}/logs/{sesión}   bloque_sSemana_slot
 * users/{uid}/tests/{wLunes}
 * users/{uid}/body/{fecha}
 * users/{uid}/goals/{key}
 * config/acceso               { emails: [...] }  (lo leen solo las reglas)
 */
export function createFirestoreStore(app: FirebaseApp): Store {
  const auth = getAuth(app);
  const db: Firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const userDoc = (uid: string) => doc(db, 'users', uid);
  const sub = (uid: string, name: string) => collection(db, 'users', uid, name);

  return {
    mode: 'firebase',
    onAuth(cb) {
      cb({ status: 'loading' });
      return onAuthStateChanged(auth, async (u) => {
        if (!u) return cb({ status: 'signedOut' });
        const user = { uid: u.uid, email: u.email ?? '', name: u.displayName ?? u.email ?? '' };
        try {
          // Las reglas solo dejan leer tu documento si tu email está en config/acceso.
          await getDoc(userDoc(u.uid));
          cb({ status: 'ready', user });
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === 'permission-denied') cb({ status: 'denied', email: user.email });
          else cb({ status: 'ready', user }); // sin conexión: seguimos con la caché
        }
      });
    },
    async signIn() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, provider);
        } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') throw e;
      }
    },
    signOut: () => signOut(auth),

    subscribe(uid, cb, onSync) {
      let data: UserData = emptyData();
      const pending = new Map<string, number>();
      const emitSync = () =>
        onSync({ online: navigator.onLine, pending: [...pending.values()].reduce((a, b) => a + b, 0) });
      const toMap = <T,>(snap: QuerySnapshot<DocumentData>, name: string) => {
        pending.set(name, snap.docs.filter((d) => d.metadata.hasPendingWrites).length);
        emitSync();
        return Object.fromEntries(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id } as T]));
      };
      const unsubs = [
        onSnapshot(userDoc(uid), { includeMetadataChanges: true }, (s) => {
          pending.set('user', s.metadata.hasPendingWrites ? 1 : 0);
          data = { ...data, settings: { ...defaultSettings(), ...(s.data()?.settings ?? {}) } };
          cb(data);
          emitSync();
        }),
        onSnapshot(sub(uid, 'logs'), { includeMetadataChanges: true }, (s) => {
          data = { ...data, logs: toMap(s, 'logs') };
          cb(data);
        }),
        onSnapshot(sub(uid, 'tests'), { includeMetadataChanges: true }, (s) => {
          data = { ...data, tests: toMap(s, 'tests') };
          cb(data);
        }),
        onSnapshot(sub(uid, 'body'), { includeMetadataChanges: true }, (s) => {
          data = { ...data, body: toMap(s, 'body') };
          cb(data);
        }),
        onSnapshot(sub(uid, 'goals'), { includeMetadataChanges: true }, (s) => {
          data = { ...data, goals: toMap(s, 'goals') };
          cb(data);
        }),
      ];
      window.addEventListener('online', emitSync);
      window.addEventListener('offline', emitSync);
      return () => {
        unsubs.forEach((u) => u());
        window.removeEventListener('online', emitSync);
        window.removeEventListener('offline', emitSync);
      };
    },

    // No se espera la promesa del servidor: sin conexión quedaría colgada. La caché local ya tiene el cambio.
    async saveSet(uid, ref, itemKey, index, set) {
      const id = sessionId(ref.mesoId, ref.week, ref.slotId);
      const head = { id, mesoId: ref.mesoId, week: ref.week, slotId: ref.slotId, dayId: ref.dayId, updatedAt: new Date().toISOString() };
      void setDoc(
        doc(sub(uid, 'logs'), id),
        {
          ...head,
          ...(ref.isNew ? { date: ref.date } : {}),
          entries: { [itemKey]: { sets: { [String(index)]: set ? clean(set) : deleteField() } } },
        },
        { merge: true },
      );
    },
    async saveTest(uid, test) {
      void setDoc(doc(sub(uid, 'tests'), test.id), clean(test), { merge: true });
    },
    async saveBody(uid, entry) {
      void setDoc(doc(sub(uid, 'body'), entry.date), clean(entry), { merge: true });
    },
    async saveGoal(uid, key, target) {
      const ref = doc(sub(uid, 'goals'), key);
      if (target === null) void deleteDoc(ref);
      else void setDoc(ref, { key, target }, { merge: true });
    },
    async saveSettings(uid, patch) {
      void setDoc(userDoc(uid), { settings: clean(patch) }, { merge: true });
    },
    async importData(uid, imp) {
      const ops: [string, string, object][] = [
        ...imp.logs.map((l) => ['logs', l.id, l] as [string, string, object]),
        ...imp.tests.map((t) => ['tests', t.id, t] as [string, string, object]),
        ...imp.body.map((b) => ['body', b.date, b] as [string, string, object]),
      ];
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        for (const [col, id, d] of ops.slice(i, i + 400)) batch.set(doc(sub(uid, col), id), d, { merge: true });
        await batch.commit();
      }
    },
  };
}
