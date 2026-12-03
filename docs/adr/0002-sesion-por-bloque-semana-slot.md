# ADR-0002 — Una sesión se identifica por bloque, semana y slot (no por fecha)

- Estado: aceptada (3/12/2026)

## Contexto

En el artifact viejo cada sesión era `fecha_día`. Cuando un lunes no se podía entrenar y el Día A se hacía el martes, quedaba registrado como otra cosa y la semana "se corría".

## Decisión

- ID de sesión: `bloque_sSemana_slot` (`fuerza_s2_Mi`). La fecha real es un dato más.
- Entrenar es secuencial dentro de la semana: propone la primera sesión pendiente aunque su día haya pasado. Si la pendiente es para más adelante, es descanso.
- Una semana que termina con sesiones sin hacer las marca como salteadas; la siguiente arranca normal.
- Para perder una semana entera existe la **pausa**: esa semana no cuenta y todo el plan se corre.

## Consecuencias

- Un lunes hecho el martes sigue siendo el lunes, en Entrenar, en Bloques y para los PR.
- Importar el historial viejo exige mapear `fecha_día` → slot: el primer A de la semana es el del lunes y el segundo el del jueves.
