import { firebaseApp } from './firebase';
import { createFirestoreStore } from './firestoreStore';
import { createLocalStore } from './localStore';
import type { Store } from './store';

export * from './store';

/** Firestore si hay config y no se pidió modo local (VITE_LOCAL=1 o ?local en la URL). */
export function createStore(): Store {
  const forceLocal = import.meta.env.VITE_LOCAL === '1' || new URLSearchParams(location.search).has('local');
  const app = forceLocal ? null : firebaseApp();
  return app ? createFirestoreStore(app) : createLocalStore();
}
