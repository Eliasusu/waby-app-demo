import { z } from 'zod';

/**
 * Programa (rutina): ejercicios, bloques (Mesocycle), días plantilla (TrainingDay) y
 * prescripciones por semana. Es dato, no código: vive en un JSON validado con estos esquemas.
 */

export const MetricType = z.enum(['REPS', 'TIME']);
export const LoadType = z.enum(['BODYWEIGHT', 'ADDED', 'EXTERNAL']);
export const MovementPattern = z.enum(['PUSH', 'PULL', 'LEGS', 'CORE', 'SKILL']);

export const ExerciseSchema = z.object({
  name: z.string(),
  metricType: MetricType,
  load: LoadType,
  perSide: z.boolean().optional(),
  defaultKg: z.number().optional(),
  pattern: MovementPattern,
});

/** Valor que cambia por semana: fijo, por semana (array) o base + descarga. */
const PerWeek = <T extends z.ZodTypeAny>(t: T) =>
  z.union([t, z.array(t), z.object({ base: t, deload: t.optional() })]);

const ItemFields = {
  key: z.string(),
  tag: z.string().optional(),
  short: z.string().optional(),
  exerciseId: z.string().optional(),
  kind: z.enum(['sets', 'emom', 'info']).optional(),
  loaded: z.boolean().optional(),
  name: z.string(),
  sets: PerWeek(z.number().int().positive()).optional(),
  presc: PerWeek(z.string()),
  note: z.string().optional(),
  guide: z.string().optional(),
};

const TemplateSchema = z.object(ItemFields);
const ItemRefSchema = z.union([
  z.object({ use: z.string(), tag: z.string().optional() }),
  z.object(ItemFields),
]);

const GuideSectionSchema = z.object({
  title: z.string(),
  text: z.array(z.string()).optional(),
  list: z.array(z.string()).optional(),
  steps: z.array(z.string()).optional(),
  table: z.object({ head: z.array(z.string()), rows: z.array(z.array(z.string())) }).optional(),
  warn: z.boolean().optional(),
});

export const ProgramSchema = z.object({
  id: z.string(),
  name: z.string(),
  defaultStart: z.string(),
  exercises: z.record(ExerciseSchema),
  assessments: z.array(
    z.object({ key: z.string(), name: z.string(), exerciseId: z.string(), related: z.array(z.string()) }),
  ),
  templates: z.record(TemplateSchema),
  mesocycles: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      weeks: z.number().int().positive(),
      deloadWeek: z.number().int().positive(),
      weekNotes: z.record(z.string()),
      guide: z.array(z.string()),
      slots: z.array(z.object({ id: z.string(), day: z.string(), weekday: z.number().int().min(1).max(7) })),
      days: z.record(z.object({ name: z.string(), items: z.array(ItemRefSchema) })),
    }),
  ),
  guide: z.record(GuideSectionSchema),
  glossary: z.array(z.tuple([z.string(), z.string(), z.string()])),
});

export type ProgramJson = z.infer<typeof ProgramSchema>;
export type Exercise = z.infer<typeof ExerciseSchema> & { id: string };
export type GuideSection = z.infer<typeof GuideSectionSchema>;
export type Assessment = ProgramJson['assessments'][number];
type PerWeekValue<T> = T | T[] | { base: T; deload?: T };

export interface TrainingItem {
  key: string;
  tag?: string;
  short?: string;
  name: string;
  kind: 'sets' | 'emom' | 'info';
  exercise?: Exercise;
  /** Si se anota peso en kg (lastre, barra o mochila). */
  loaded: boolean;
  sets?: PerWeekValue<number>;
  presc: PerWeekValue<string>;
  note?: string;
  guide?: string;
}

export interface Slot {
  id: string;
  day: string;
  weekday: number;
}

export interface TrainingDay {
  id: string;
  name: string;
  items: TrainingItem[];
}

export interface Mesocycle {
  id: string;
  name: string;
  weeks: number;
  deloadWeek: number;
  weekNotes: Record<string, string>;
  guide: string[];
  slots: Slot[];
  days: Record<string, TrainingDay>;
}

export interface Program {
  id: string;
  name: string;
  defaultStart: string;
  exercises: Record<string, Exercise>;
  assessments: Assessment[];
  mesocycles: Mesocycle[];
  guide: Record<string, GuideSection>;
  glossary: [string, string, string][];
}

/** Valida el JSON y resuelve las referencias (`use`) a plantillas y ejercicios. */
export function loadProgram(json: unknown): Program {
  const p = ProgramSchema.parse(json);
  const exercises: Record<string, Exercise> = Object.fromEntries(
    Object.entries(p.exercises).map(([id, e]) => [id, { ...e, id }]),
  );
  const resolveItem = (raw: z.infer<typeof ItemRefSchema>): TrainingItem => {
    let src: z.infer<typeof TemplateSchema>;
    if ('use' in raw) {
      const t = p.templates[raw.use];
      if (!t) throw new Error(`Plantilla inexistente: ${raw.use}`);
      src = { ...t, ...(raw.tag ? { tag: raw.tag } : {}) };
    } else src = raw;
    const exercise = src.exerciseId ? exercises[src.exerciseId] : undefined;
    if (src.exerciseId && !exercise) throw new Error(`Ejercicio inexistente: ${src.exerciseId}`);
    const kind = src.kind ?? (exercise ? 'sets' : 'info');
    return {
      key: src.key,
      tag: src.tag,
      short: src.short,
      name: src.name,
      kind,
      exercise,
      loaded: exercise ? (src.loaded ?? exercise.load !== 'BODYWEIGHT') : false,
      sets: src.sets,
      presc: src.presc,
      note: src.note,
      guide: src.guide ?? (exercise?.perSide && p.guide.rodilla ? 'rodilla' : undefined),
    };
  };
  const mesocycles: Mesocycle[] = p.mesocycles.map((m) => {
    if (m.deloadWeek > m.weeks) throw new Error(`${m.id}: la descarga está fuera del bloque`);
    for (const s of m.slots) if (!m.days[s.day]) throw new Error(`${m.id}: el día ${s.day} no existe`);
    return {
      ...m,
      days: Object.fromEntries(
        Object.entries(m.days).map(([id, d]) => [id, { id, name: d.name, items: d.items.map(resolveItem) }]),
      ),
    };
  });
  return {
    id: p.id,
    name: p.name,
    defaultStart: p.defaultStart,
    exercises,
    assessments: p.assessments,
    mesocycles,
    guide: p.guide,
    glossary: p.glossary,
  };
}

export const isDeload = (m: Mesocycle, week: number) => week === m.deloadWeek;

function valueForWeek<T>(v: PerWeekValue<T>, m: Mesocycle, week: number, deloadFallback: (base: T) => T): T {
  if (Array.isArray(v)) return v[Math.min(Math.max(week, 1), v.length) - 1];
  if (typeof v === 'object' && v !== null && 'base' in v) {
    if (isDeload(m, week)) return v.deload ?? deloadFallback(v.base);
    return v.base;
  }
  return isDeload(m, week) ? deloadFallback(v as T) : (v as T);
}

/** Cuántas series lleva un ítem esa semana. En descarga, la mitad (mínimo 2) si no se aclara. */
export function setsFor(item: TrainingItem, m: Mesocycle, week: number): number {
  if (item.kind === 'emom') return 1;
  if (item.kind === 'info' || item.sets === undefined) return 0;
  return valueForWeek(item.sets, m, week, (b) => Math.max(2, Math.ceil(b / 2)));
}

export function prescFor(item: TrainingItem, m: Mesocycle, week: number): string {
  return valueForWeek(item.presc, m, week, (b) => b);
}

export function weekNote(m: Mesocycle, week: number): string {
  return m.weekNotes[String(week)] ?? m.weekNotes.default ?? '';
}

export function weekLabel(m: Mesocycle, week: number): string {
  if (week === 1) return 'Semana 1 · calibración';
  if (isDeload(m, week)) return `Semana ${week} · descarga y test`;
  return `Semana ${week}`;
}

/** Todos los ítems del programa, para buscar por key sin importar el bloque. */
export function allItems(p: Program): Map<string, TrainingItem> {
  const map = new Map<string, TrainingItem>();
  for (const m of p.mesocycles) for (const d of Object.values(m.days)) for (const it of d.items) map.set(it.key, it);
  return map;
}

/** Términos del glosario que aparecen en un texto (para el (i) de cada ejercicio). */
export function glossaryFor(p: Program, ...texts: string[]): [string, string, string][] {
  const hay = texts.join(' ').toLowerCase();
  return p.glossary.filter(([term, en]) => {
    const words = [term, ...en.split(',')].flatMap((t) => t.split('/')).map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2);
    return words.some((w) => new RegExp(`(^|[^a-záéíóúñ])${escapeRe(w)}([^a-záéíóúñ]|$)`, 'i').test(hay));
  });
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
