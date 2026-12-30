import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  getAuth: () => ({}),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  deleteDoc: fs.deleteDoc,
  deleteField: () => '__deleteField__',
  doc: (parent: { path?: string }, id?: string) => ({ path: `${parent.path ?? 'root'}/${id ?? ''}` }),
  getDoc: vi.fn(),
  initializeFirestore: () => ({}),
  onSnapshot: vi.fn(),
  persistentLocalCache: () => ({}),
  persistentMultipleTabManager: () => ({}),
  setDoc: fs.setDoc,
  writeBatch: vi.fn(),
}));

import type { FirebaseApp } from 'firebase/app';
import { createFirestoreStore } from './firestoreStore';

describe('firestoreStore.saveGoal', () => {
  beforeEach(() => {
    fs.deleteDoc.mockReset();
    fs.setDoc.mockReset();
  });

  it('quitar la meta borra el documento, igual que el adaptador local', async () => {
    const store = createFirestoreStore({} as FirebaseApp);
    await store.saveGoal('u1', 'pullups', null);
    expect(fs.deleteDoc).toHaveBeenCalledTimes(1);
    expect(fs.deleteDoc.mock.calls[0][0].path).toBe('users/u1/goals/pullups');
    expect(fs.setDoc).not.toHaveBeenCalled();
  });

  it('guardar una meta escribe {key, target} con merge', async () => {
    const store = createFirestoreStore({} as FirebaseApp);
    await store.saveGoal('u1', 'pullups', 12);
    expect(fs.setDoc).toHaveBeenCalledWith(expect.anything(), { key: 'pullups', target: 12 }, { merge: true });
    expect(fs.deleteDoc).not.toHaveBeenCalled();
  });
});
