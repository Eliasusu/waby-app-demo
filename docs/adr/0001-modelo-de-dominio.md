# ADR-0001 — Modelo de dominio: plantilla por semana + registro por serie

- Estado: aceptada (3/12/2026)

## Contexto

Waby 1.0 modela lo planificado: un `Training` con fecha y sus `TrainingItem` con series, reps y peso. "Completado" significa que se hizo tal cual. Para entrenar de verdad hacen falta dos cosas que ese modelo no tiene: registrar lo que salió **serie por serie** y una rutina que **cambia semana a semana** sin crear un entrenamiento por fecha.

## Decisión

- La rutina (`Program`) es un JSON validado con Zod: bloques (`Mesocycle`), días plantilla (`TrainingDay`), slots en la semana y prescripciones por semana (`string | string[] | { base, deload }`).
- Lo hecho es otra entidad: `TrainingLog` (una por slot y semana) con `SetLog` por serie.
- El calendario se deriva de la fecha de inicio del usuario y sus pausas. Nada del plan guarda fechas.
- Los PR, la "última vez", los promedios y el progreso hacia las metas se derivan; no se guardan.
- Los nombres siguen a Waby donde coinciden (`Exercise`, `metricType`, `Mesocycle`, `Goal`) para que la comparación sea directa.
- El dominio vive en `src/domain/` sin React ni Firebase (lo controla ESLint), para poder moverlo a un paquete compartido con la app mobile.

## Consecuencias

- Cambiar la rutina es editar el JSON y redeployar. No hay editor todavía (llega con el MVP de testers).
- El modelo sirve de propuesta para Waby 2.0: separar plan de registro y sumar tipo de carga, tests y medidas.
