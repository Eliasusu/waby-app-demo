/**
 * Dominio de Waby (rutinas). TS puro: no importa React ni Firebase (lo controla ESLint),
 * así se puede mover tal cual a un paquete compartido con la app mobile.
 */
import programJson from './programs/calistenia-elias.json';
import { loadProgram, type Program } from './program';

export * from './dates';
export * from './program';
export * from './logs';
export * from './calendar';
export * from './records';
export * from './holdTimer';
export * from './setEntry';
export * from './progress';
export * from './format';
export * from './legacy';

export const PROGRAMS: Record<string, Program> = {
  'calistenia-elias': loadProgram(programJson),
};

export const DEFAULT_PROGRAM_ID = 'calistenia-elias';
