# SPEC — Waby (demo web de rutinas)

Resultado de la grilling session del 3/12/2026. Es la fuente de verdad del comportamiento; si el código no coincide, se corrige uno de los dos.

## Qué es

Una web app (PWA) para anotar una rutina de calistenia por bloques, serie por serie, con el diseño de Lastre y el modelo de Waby. Es una **demo de Waby**: la app mobile (Waby × Lastre) es otro proyecto, y esta valida el modelo de dominio que después se lleva allá.

- Usuario: por ahora solo Elias. Los datos ya viven bajo `users/{uid}` para sumar testers en un MVP siguiente, donde cada uno va a poder crear sus rutinas, bloques y metas.
- Idioma: español rioplatense, kg, coma decimal ("+2,5 kg"), semana de lunes a domingo.

## Pantallas (4 pestañas)

### Entrenar
- Abre en **hoy**. Arriba en chico: "Jueves 3 dic · Fuerza · Semana 1". Tocarlo abre una hoja para ir a otro día (cargar algo atrasado).
- Título grande: el día de la rutina ("Día A", "Lunes", "Sábado · skills") con (i): nota de la semana y guía del bloque.
- Chips con las sesiones de la semana: hecha ✓, pendiente, salteada (tachada). Tocar una la abre.
- **Qué toca hoy** (secuencial dentro de la semana):
  - Si hoy ya entrenaste, muestra esa sesión.
  - Si no, la primera sesión pendiente de la semana, aunque su día ya haya pasado ("Es la sesión del lunes que quedó pendiente").
  - Si la pendiente es para más adelante en la semana: "Hoy descansás" + botón "Entrenar igual".
  - Semana completa, semana en pausa, antes y después del plan tienen su mensaje.
- Cada ejercicio: tag (A1, Impar…), nombre, tipo de carga, (i) con nota + glosario automático + aviso de rodilla en los ejercicios a una pierna; prescripción de la semana; "La última vez"; una fila por serie.
- Tocar una serie abre una **hoja con steppers** (lastre ±2,5 kg, barra ±5 kg, reps ±1) precargada con la serie anterior de la sesión o la de la última vez. Cada serie se guarda al instante.
- Ejercicios de tiempo: la serie abre el **cronómetro de hold** (cuenta 3 s, anillo = tu mejor marca, franja gris = Prilepin según el último test, pulso al igualar, segunda vuelta y color al superar). Al parar se puede ajustar y se anota.
- EMOM: una sola fila con las reps totales.
- En la semana de descarga aparece "Cargar test".
- **PR** (etiqueta en la fila y aviso al anotar): una serie que ninguna anterior del mismo ejercicio iguala o supera. Reps: más kg para las mismas reps, o más reps con el mismo peso. Tiempo: más segundos. La primera vez no es PR; descarga y EMOM no cuentan. Se calcula, no se guarda.

### Bloques
- Guía (semana tipo, entrada en calor, sesión, pesos, descarga, discos, rodilla, Prilepin) y Glosario con buscador.
- Cada bloque con sus fechas y (i). Semanas con chips de sesiones (hecha/pendiente/salteada); la actual resaltada; al abrir una semana se ven las prescripciones. Tocar un chip lleva a esa sesión en Entrenar.
- Las pausas aparecen en su lugar.

### Metas
- Tarjeta por ejercicio testeado: último test, cambio contra el anterior, meta opcional con barra de progreso.
- Detalle: meta editable, Prilepin para isométricos, gráfico y tabla de tests, y para dominadas y dips "Lastrados en el camino".
- Cuerpo: peso del día, promedio semanal con cambio y gráfico, medidas. Detalle con tablas y "Cómo leerlo".
- Botón **+**: Pesarme (un stepper ±0,1 kg), Medidas (brazo, pecho, muslo, cintura) o Test (una fila por ejercicio, los de tiempo con "Cronometrar"). Los tests de la misma semana se juntan.

### Config
- Tema (sistema/claro/oscuro) y acento: Waby (rojo `hsl(0 72.2% 50.6%)`, por defecto), Oliva, Océano, Ciruela, Grafito.
- Plan: rutina, fecha de inicio, **Correr el plan 1 semana** (la semana actual no cuenta y todo lo que sigue se corre) y la lista de pausas.
- Datos: exportar todo en JSON e importar el historial del artifact "Rutina de calistenia".
- Cuenta: cerrar sesión.

## Reglas del calendario

- El plan arranca el lunes de `settings.start` (26/10/2026). Los bloques van uno detrás del otro: Base 6 semanas, Fuerza 7, Resistencia 7.
- Las pausas (lunes guardados en `settings.pauses`) no cuentan como semana del plan.
- Una sesión se identifica por `bloque_sSemana_slot` (`fuerza_s2_Mi`), no por fecha. La fecha real se guarda aparte: un lunes hecho el martes sigue siendo el lunes.
- Una semana que ya terminó con sesiones sin hacer las deja como salteadas; la siguiente arranca normal.

## Datos (Firestore)

```
config/acceso                     { emails: [...] }        lo leen solo las reglas
users/{uid}                       { settings }
users/{uid}/logs/{sesión}         { mesoId, week, slotId, dayId, date, entries: { item: { sets: { "0": { v, kg?, at } } } } }
users/{uid}/tests/{wLunes}        { date, label?, values: { dominadas: 12, ... } }
users/{uid}/body/{fecha}          { date, peso?, brazo?, pecho?, muslo?, cintura? }
users/{uid}/goals/{key}           { key, target }
```

- Caché offline persistente: sin señal todo funciona y se sube solo. Arriba se ve "Sin conexión · N pendientes".
- Acceso: login con Google + email en `config/acceso` (reglas). Si no está: "Pedile acceso a Elias".

## Fuera de alcance (por ahora)

- Testers y rutinas propias por usuario (MVP siguiente). Propuesta en [docs/propuestas/version-abierta.md](docs/propuestas/version-abierta.md).
- Pantalla para administrar la lista de acceso (se edita en la consola).
- RPE y switch de calentamiento de Lastre.
