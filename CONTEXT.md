# CONTEXT — Waby rutinas

Glosario del dominio. El código usa los nombres en inglés y la UI los de la primera columna. Donde coincide con Waby se usa el mismo nombre; lo nuevo está marcado.

| UI | En el código | Definición |
|---|---|---|
| **Rutina** | `Program` | (nuevo) Los bloques en orden, sus ejercicios, la guía y el glosario. Es un JSON validado con Zod (`src/domain/programs/`). No tiene fechas: el calendario sale de la fecha de inicio del usuario. |
| **Ejercicio** | `Exercise` | Movimiento con `metricType` (`REPS` o `TIME`, igual que Waby), `load` (nuevo: `BODYWEIGHT`, `ADDED` lastre/mochila, `EXTERNAL` barra) y `perSide` (nuevo: reps por pierna). |
| **Bloque** | `Mesocycle` | Grupo de semanas con su semana de descarga (`deloadWeek`, nuevo) y sus días plantilla. |
| **Día de la rutina** | `TrainingDay` | (nuevo) Plantilla de una sesión: "Día A", "Lunes", "Sábado". En Waby, `Training` es un día con fecha; acá la fecha la pone el calendario. |
| **Slot** | `Slot` | (nuevo) Lugar de un día en la semana: el Día A va en dos slots (lunes y jueves). Define el orden de la semana. |
| **Ítem** | `TrainingItem` | Un ejercicio dentro de un día, con su prescripción por semana. Tipos: `sets`, `emom` (una sola fila de reps totales) e `info` (entrada en calor). |
| **Prescripción** | `presc` / `sets` | Lo que toca en la semana N: fijo, un array por semana o `{ base, deload }`. En descarga, sin aclarar, la mitad de series (mínimo 2). |
| **Sesión** | `TrainingLog` | (nuevo) Lo que hiciste en un slot de una semana, con su fecha real. ID `bloque_sSemana_slot`. Waby solo tiene `completed` en el plan. |
| **Serie** | `SetLog` | (nuevo) Reps o segundos (`v`), kg opcionales y hora. |
| **Test** | `AssessmentLog` | (nuevo) Una serie al máximo por ejercicio testeado, en la semana de descarga. Un documento por semana. |
| **Ejercicio testeado** | `Assessment` | (nuevo) Qué se testea (dominadas, HSPU, dips, flexiones, handstand, front lever, tuck planche, L-sit) y qué ejercicios lo alimentan. |
| **Meta** | `Goal` | Objetivo sobre un ejercicio testeado. A diferencia de Waby (ADR-0004 de allá), no pertenece a un mesociclo: es tuya hasta que la cambies. |
| **Medición** | `BodyEntry` | (nuevo) Peso diario y medidas cada 4 semanas. |
| **PR** | `isPR` (derivado) | Serie que ninguna anterior del mismo ejercicio iguala o supera. No se guarda. |
| **Pausa** | `settings.pauses` | (nuevo) Semana que no cuenta: corre todo el plan una semana. |

## Términos que no se usan

- **Fase**: el artifact viejo llamaba así a los bloques (`b0`, `fz`, `rs`).
- **Completado**: no hay un flag; una sesión está hecha si tiene al menos una serie anotada.

Decisiones: [docs/adr](docs/adr).
