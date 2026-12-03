import {
  DEFAULT_PROGRAM_ID,
  PROGRAMS,
  type AssessmentLog,
  type BodyEntry,
  type ImportResult,
  type IsoDate,
  type SetLog,
  type Settings,
  type UserData,
} from '../domain';

export interface AppUser {
  uid: string;
  email: string;
  name: string;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'denied'; email: string }
  | { status: 'ready'; user: AppUser };

export interface SyncState {
  online: boolean;
  /** Documentos con cambios todavía sin subir. */
  pending: number;
}

export interface SessionRef {
  mesoId: string;
  week: number;
  slotId: string;
  dayId: string;
  /** Fecha real de la sesión; solo se escribe si la sesión es nueva. */
  date: IsoDate;
  isNew: boolean;
}

/** Puerto de persistencia: Firestore en producción, localStorage en modo local. */
export interface Store {
  mode: 'firebase' | 'local';
  onAuth(cb: (a: AuthState) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  subscribe(uid: string, cb: (data: UserData) => void, onSync: (s: SyncState) => void): () => void;
  saveSet(uid: string, ref: SessionRef, itemKey: string, index: number, set: SetLog | null): Promise<void>;
  saveTest(uid: string, test: AssessmentLog): Promise<void>;
  saveBody(uid: string, entry: BodyEntry): Promise<void>;
  saveGoal(uid: string, key: string, target: number | null): Promise<void>;
  saveSettings(uid: string, patch: Partial<Settings>): Promise<void>;
  importData(uid: string, data: ImportResult): Promise<void>;
}

export function defaultSettings(): Settings {
  return {
    programId: DEFAULT_PROGRAM_ID,
    start: PROGRAMS[DEFAULT_PROGRAM_ID].defaultStart,
    pauses: [],
    theme: 'system',
    accent: 'waby',
  };
}

export function emptyData(): UserData {
  return { settings: defaultSettings(), logs: {}, tests: {}, body: {}, goals: {} };
}

/** Quita undefined (Firestore no los acepta). */
export function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
