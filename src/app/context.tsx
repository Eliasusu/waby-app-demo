import { createContext, useContext } from 'react';
import type { AppUser, Store, SyncState } from '../data';
import type { FlatSet, GuideSection, IsoDate, Program, Schedule, TestMark, UserData } from '../domain';

export type Tab = 'entrenar' | 'bloques' | 'metas' | 'config';

/** Qué sesión mirar en Entrenar: una fecha de referencia y, opcional, un slot puntual de esa semana. */
export interface Focus {
  date: IsoDate;
  slotId?: string;
  /** Semana del plan puntual (si el slot se eligió desde Bloques). */
  mesoId?: string;
  week?: number;
}

export interface InfoContent {
  title: string;
  text?: string[];
  sections?: GuideSection[];
  terms?: [string, string, string][];
  glossary?: boolean;
}

export interface AppCtx {
  store: Store;
  user: AppUser;
  data: UserData;
  sync: SyncState;
  program: Program;
  schedule: Schedule;
  today: IsoDate;
  flat: FlatSet[];
  /** Marcas de los tests de ejercicios de tiempo. */
  marks: TestMark[];
  prs: Set<string>;
  tab: Tab;
  go: (tab: Tab, focus?: Focus) => void;
  focus: Focus | null;
  setFocus: (f: Focus | null) => void;
  info: (c: InfoContent) => void;
  toast: (msg: string) => void;
}

export const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fuera del provider');
  return c;
}
