import { z } from 'zod';
import { mondayOf } from './dates';
import { sessionId, testId, type AssessmentLog, type BodyEntry, type SetLog, type TrainingLog } from './logs';
import { allItems, type Program } from './program';

/**
 * Importación única desde el artifact "Rutina de calistenia" (bloque base).
 * Sus sesiones se identificaban por fecha y día (A, B, S); acá pasan a bloque_semana_slot.
 */
const LegacySchema = z.object({
  logs: z.record(
    z.object({
      date: z.string(),
      day: z.string(),
      week: z.number(),
      phase: z.string().optional(),
      savedAt: z.string().optional(),
      entries: z.record(z.object({ kg: z.number().optional(), sets: z.array(z.number().nullable()) })),
    }),
  ),
  body: z.array(z.record(z.union([z.string(), z.number()]))),
  tests: z.array(z.record(z.union([z.string(), z.number()]))),
});

export interface ImportResult {
  logs: TrainingLog[];
  body: BodyEntry[];
  tests: AssessmentLog[];
}

export function convertLegacy(program: Program, json: unknown): ImportResult {
  const data = LegacySchema.parse(json);
  const base = program.mesocycles[0];
  const items = allItems(program);

  // Por semana y día, en orden de fecha: el primer A es el slot del lunes, el segundo el del jueves.
  const byWeekDay = new Map<string, typeof data.logs[string][]>();
  for (const l of Object.values(data.logs)) {
    if (l.phase && l.phase !== 'b0') continue;
    const k = `${l.week}|${l.day}`;
    byWeekDay.set(k, [...(byWeekDay.get(k) ?? []), l].sort((a, b) => a.date.localeCompare(b.date)));
  }

  const logs: TrainingLog[] = [];
  for (const group of byWeekDay.values()) {
    group.forEach((l, i) => {
      const slots = base.slots.filter((s) => s.day === l.day);
      const slot = slots[Math.min(i, slots.length - 1)];
      if (!slot || l.week < 1) return;
      const at = l.savedAt ?? `${l.date}T08:00:00.000Z`;
      const entries: TrainingLog['entries'] = {};
      for (const [key, e] of Object.entries(l.entries)) {
        const item = items.get(key);
        const sets: Record<string, SetLog> = {};
        e.sets.forEach((v, idx) => {
          if (v === null || v === undefined) return;
          const kg = e.kg ?? (item?.loaded ? item.exercise?.defaultKg : undefined);
          sets[String(idx)] = kg !== undefined ? { v, kg, at } : { v, at };
        });
        if (Object.keys(sets).length) entries[key] = { sets };
      }
      logs.push({
        id: sessionId(base.id, l.week, slot.id),
        mesoId: base.id,
        week: l.week,
        slotId: slot.id,
        dayId: l.day,
        date: l.date,
        entries,
        updatedAt: at,
      });
    });
  }

  const keys = new Set(program.assessments.map((a) => a.key));
  const tests: AssessmentLog[] = data.tests.map((t) => {
    const date = String(t.date);
    const values: Record<string, number> = {};
    for (const [k, v] of Object.entries(t)) if (keys.has(k) && typeof v === 'number') values[k] = v;
    return { id: testId(mondayOf(date)), date, ...(t.label ? { label: String(t.label) } : {}), values };
  });

  const body: BodyEntry[] = data.body.map((b) => {
    const e: BodyEntry = { date: String(b.date) };
    for (const k of ['peso', 'brazo', 'pecho', 'muslo', 'cintura'] as const) if (typeof b[k] === 'number') e[k] = b[k] as number;
    return e;
  });

  return { logs: logs.sort((a, b) => a.date.localeCompare(b.date)), body, tests };
}
