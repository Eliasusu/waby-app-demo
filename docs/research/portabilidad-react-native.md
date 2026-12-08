# ¿El repo sirve de base para una app React Native?

Fecha: 3/12/2026. Revisado sobre `feature/bloquar-gestos-browser`, sin commits propios respecto de `main` (`git log main..HEAD` vacío). Las rutas son relativas a la raíz.

## Veredicto: parcialmente

- **Lógica de dominio: sí, en buena medida.** `src/domain` es TS portable y compila sin la lib DOM.
- **"Toda la lógica de negocio": no.** Quedan reglas, la máquina de estados del cronómetro y los view-models dentro de componentes.
- **UX/UI en TS: no.** Los tokens están en CSS, los textos hardcodeados en JSX y no hay una capa de presentación separada.

## Qué quedó registrado

El requisito escrito cubre **solo el dominio**:

| Fuente | Qué promete |
|---|---|
| `SPEC.md:7` | La app mobile "es otro proyecto, y esta valida el modelo de dominio que después se lleva allá" |
| `README.md:23` | `src/domain` no importa React ni Firebase y está "pensado para moverse tal cual a un paquete compartido con la app mobile" |
| `docs/adr/0001-modelo-de-dominio.md:16` | Lo mismo, como decisión aceptada |
| `eslint.config.js:18-32`, `src/domain/index.ts:1-4` | La regla y su comentario |

- `git grep -niE 'react native|react-native|\bexpo\b' -- . ':!pnpm-lock.yaml'` (antes de agregar esta nota): sin resultados.
- No encontré en los archivos versionados ningún requisito sobre aislar la UX/UI en TS. `git log --all` tampoco lo menciona en sus mensajes.
- No hay `CLAUDE.md` ni `AGENTS.md` en el repo.
- Las líneas citadas sobre la app mobile están en archivos que entraron en el primer commit (`777f2b1`).

Si pediste también UX/UI, ese pedido no quedó en el SPEC (que se declara fuente de verdad, `SPEC.md:3`) ni en un ADR. No revisé el historial de conversaciones fuera del repo.

## 1. Estructura real

Líneas totales (`wc -l`), sin tests ni JSON:

| Capa | Archivos | Líneas |
|---|---|---|
| `src/domain` | 9 `.ts` | 918 |
| `src/data` | puerto + 2 adaptadores + config | 369 |
| `src/app` | `App.tsx`, `context.tsx` | 281 |
| `src/screens` | 4 pantallas + `sheets.tsx` | 1398 |
| `src/ui` (TS/TSX) | componentes, cronómetro, barra, logo | 593 |
| `src/ui/styles.css` | | 285 |
| `src/main.tsx`, `src/vite-env.d.ts` | | 26 |
| **Total** | | **3870** |

Aparte: `domain.test.ts` (206), la rutina `calistenia-elias.json` (332) y el fixture (286).

No hay workspace ni paquete separado (no existe `pnpm-workspace.yaml`; `package.json` es único).

## 2. Pureza del dominio

**Está limpio.**

- Los únicos imports externos del código no-test son `zod` (`program.ts:1`, `legacy.ts:1`); el resto es relativo, más el JSON de la rutina (`index.ts:5`).
- Un `grep` de `window`, `document`, `localStorage`, `navigator`, `location`, `history`, `import.meta`, `URL`, `Blob`, `fetch`, timers y `crypto` sobre `src/domain` no encontró usos.
- `tsc` 5.8.3 con un tsconfig temporal fuera del repo (`lib: ["ES2022"]`, `types: []`, `strict`, incluyendo `src/domain/**/*.ts` sin tests): **exit 0**.

**A verificar en dispositivo:**

- `format.ts:6` y `format.ts:10` usan `toLocaleString('es-AR', …)`. Hermes lo soporta en Android e iOS, con limitaciones de `Intl` en Android viejos ([Hermes, IntlAPIs](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md)). La coma decimal es requisito (`SPEC.md:12`).
- `localeCompare` (por ejemplo `records.ts:48`, `progress.ts:43`) figura como soportado en el mismo documento.

**La protección es más débil de lo que parece.**

- La regla solo restringe imports de `react*`, `firebase*` y `../*` (`eslint.config.js:21-31`).
- Probé con `eslint --stdin --stdin-filename src/domain/probe.ts`: rechaza esos tres, pero deja pasar `window`, `document`, `localStorage`, `import.meta.env` y un paquete arbitrario.
- `tsconfig.app.json:5` incluye la lib DOM para todo `src`, así que `pnpm typecheck` tampoco lo detectaría.

Hoy el dominio es puro, pero ningún chequeo garantiza que lo siga siendo.

## 3. Lógica atrapada en la UI

| Qué | Dónde | Problema para RN |
|---|---|---|
| Reps sugeridas parseando el texto de la prescripción con regex | `src/screens/Train.tsx:43-47` | Regla de negocio sin tests |
| Valores iniciales de una serie (actual, anterior, última vez, default) | `Train.tsx:321-330` | Regla central de carga |
| Armado de la serie, detección de PR al guardar y referencia de sesión (`isNew`) | `Train.tsx:293-319` | Caso de uso completo dentro de un componente |
| View-model de Entrenar: sesión elegida, fecha a registrar, encabezado, título | `Train.tsx:51-74` | Estado de pantalla |
| Filas de series, serie extra, etiqueta de tipo de carga | `Train.tsx:276-291`, `:380` | Derivaciones |
| Etiqueta de slot según si el nombre empieza con "Día" | `Train.tsx:37-41` | Regla basada en texto; `Blocks.tsx:6` la importa desde otra pantalla |
| Mensajes según la sugerencia del día | `Train.tsx:212-235` | Mezcla decisión, copy y JSX |
| Máquina de estados del hold: cuenta de 3 s, corrida, parada, igualar/superar marca, geometría del anillo | `src/ui/Timer.tsx:32-112` | La pieza más delicada; sin tests |
| Mejor marca + franja de Prilepin | `src/screens/sheets.tsx:89-97` | Hook sin DOM metido en un archivo de UI |
| Pasos de lastre/barra, límites, redondeo, defaults (70 kg, 30 cm, 10) | `sheets.tsx:60`, `:75-81`, `:118`, `:129`, `:142`, `:186`, `:248` | Validaciones |
| Última medida; valores y armado del test | `sheets.tsx:152-154`, `:208-211`, `:222-223` | Consultas y comandos |
| Meta sugerida (último × 1,25), cards y KPIs | `src/screens/Goals.tsx:29-34`, `:223` | View-model |
| Matemática del gráfico (escala y coordenadas) | `src/ui/components.tsx:219-236` | Portable si se separa del SVG |
| Redondeo y clamp de steppers | `components.tsx:76`, `:98`, `:140` | |
| Texto de estado de sincronización | `src/ui/StatusBar.tsx:7-14` | |
| Cambio de día al volver a la app, duración de splash y toast, derivación de PRs | `src/app/App.tsx:117`, `:132`, `:142`, `:152-163` | En RN cambia el evento de ciclo de vida |
| Fechas de cada bloque y pausas intercaladas | `src/screens/Blocks.tsx:46-48`, `:69`, `:93` | Derivaciones de calendario |
| Importación (parseo y resumen) y armado del export | `src/screens/Settings.tsx:25`, `:33-47` | |

**Duplicaciones y divergencias:**

- `App.tsx:155-159` reimplementa `prIndex` (`src/domain/records.ts:69-74`), que no usa nadie.
- `Train.tsx:302-314` arma un `FlatSet` a mano, repitiendo `flatten` (`records.ts:32-44`).
- **Hay dos definiciones de PR.** El dominio excluye descarga y EMOM y exige una serie previa (`records.ts:52-65`). El cronómetro muestra "¡Nuevo PR!" con solo superar `best` (`Timer.tsx:97`, `:105-111`), que además incluye los tests (`sheets.tsx:95`) y no mira si es descarga.
- Sin usos fuera de su definición: `diffDays` (`dates.ts:25`), `unitOf` (`format.ts:26`), `fmtLoggedKg` (`sheets.tsx:277`).
- `Train.tsx:365` obtiene los kg partiendo por `' × '` el string que devuelve `fmtSet`.

## 4. UX/UI

| Aspecto | Estado | Fuente |
|---|---|---|
| Tokens de color, tipografía, tema claro/oscuro, acentos | **Solo CSS** | `src/ui/styles.css:2-36` |
| Colores repetidos a mano | Cuatro lugares además del CSS | `Settings.tsx:7-13`, `App.tsx:41`, `index.html:25`, `vite.config.ts:23-24` |
| Tipos `Theme` y `Accent` | En TS | `src/domain/logs.ts:49-50` |
| Aplicación del tema | DOM + `localStorage` | `App.tsx:23-39`, `index.html:18-30` |
| Textos de pantallas | Hardcodeados en JSX; no hay módulo de copy | p. ej. `App.tsx:64-99`, `Train.tsx:136`, `Goals.tsx:48-51`, `:363-385` (tabla "Cómo leerlo") |
| Textos en TS/JSON portable | Guía, glosario y prescripciones; etiquetas de semana y formatos | `src/domain/programs/calistenia-elias.json`, `program.ts:212-216`, `format.ts` |
| Navegación | Tipos `Tab` y `Focus` en TS; el mecanismo es hash + `history` | `context.tsx:5-14`; `App.tsx:18-21`, `:130-150` (no hay librería de router, `package.json:21-26`) |
| Estado de pantallas y hojas | `useState` dentro de cada componente | `Train.tsx:53-54`, `Goals.tsx:23-28`, `App.tsx:105-113` |
| Layout y estilos | CSS global, `className` y estilos inline | `styles.css` |
| Animaciones | `@keyframes` y transiciones CSS, anillo incluido | `styles.css:93-94`, `:146-147`, `:189-198`, `:272` |
| Gestos y drag and drop | No hay librerías ni drag and drop; solo clicks, teclado y propiedades CSS | `components.tsx:52-56`, `Timer.tsx:146-152`, `styles.css:42`, `:159` |
| SVG | Logo, íconos como JSX, gráfico y anillo | `components.tsx:5-34`, `:238-262`, `Timer.tsx:157-162` |
| Controles HTML | `details`, inputs de fecha y archivo, tablas | `Blocks.tsx:51`, `sheets.tsx:108`, `Settings.tsx:109`, `:157`, `Goals.tsx:301-357` |
| APIs de dispositivo | Vibración y Wake Lock web | `components.tsx:346-368` |
| PWA | Service worker y manifest | `main.tsx:3-8`, `vite.config.ts:11-44` |

En React Native se estiliza con objetos JavaScript ([Style](https://reactnative.dev/docs/style)) y los componentes base son `View`, `Text`, etc., no elementos DOM ([Core Components](https://reactnative.dev/docs/intro-react-native-components)). Por eso el JSX y `styles.css` se rehacen.

Equivalentes disponibles: [react-native-svg](https://docs.expo.dev/versions/latest/sdk/svg/) para los gráficos (reusa la geometría, no el JSX), [expo-keep-awake](https://docs.expo.dev/versions/latest/sdk/keep-awake/) para la pantalla encendida y [Vibration](https://reactnative.dev/docs/vibration), que en iOS tiene duración fija: los patrones de `Timer.tsx:64-87` no se van a sentir igual.

## 5. Persistencia y backend

### El puerto existe y está bien encaminado

- `Store` (`src/data/store.ts:42-54`): auth y suscripción por callbacks, escrituras con `Promise`. Las pantallas lo reciben por contexto y no importan Firebase.
- `tsc` sin DOM sobre `store.ts`: **exit 0**.

### Los adaptadores no son portables tal cual

El mismo `tsc` sobre `src/data/index.ts` y lo que arrastra falla:

| Archivo | Dependencia web |
|---|---|
| `data/index.ts:10` | `import.meta.env`, `URLSearchParams`, `location` |
| `data/firebase.ts:5` | `import.meta.env`; en Expo las variables se leen como `process.env.EXPO_PUBLIC_*` ([docs](https://docs.expo.dev/guides/environment-variables/)) |
| `data/firestoreStore.ts:82`, `:112-117` | `navigator.onLine`, eventos de `window` |
| `data/localStore.ts:13`, `:25`, `:32`, `:49`, `:54` | `localStorage` |

### Firebase en React Native

- **Versión:** la guía de Expo dice "Expo SDK only supports `firebase@12.0.0` and above" ([Using Firebase](https://docs.expo.dev/guides/using-firebase/)). El repo usa `^11.10.0` (`package.json:22`; instalada 11.10.0).
- **Offline:** con el JS SDK, Firestore en React Native funciona "except persistence" ([entornos soportados](https://firebase.google.com/docs/web/environments-js-sdk)). La caché persistente de `firestoreStore.ts:40-42` y la promesa de offline (`SPEC.md:65`) **no se trasladan**. Además, `firestoreStore.ts:121-133` no espera al servidor porque confía en esa caché. **Es el mayor riesgo del traspaso.**
- La alternativa es React Native Firebase, que envuelve los SDK nativos y no corre en Expo Go ([Using Firebase](https://docs.expo.dev/guides/using-firebase/)). Infiero que implica escribir otro adaptador, porque su API la provee otra librería.
- **Login:** popup y redirect no están soportados en React Native ([mismo cuadro](https://firebase.google.com/docs/web/environments-js-sdk)), así que `firestoreStore.ts:64-75` se reescribe. Las librerías de Google Sign-In que lista Expo requieren development build ([Google authentication](https://docs.expo.dev/guides/google-authentication/)).
- **Sesión:** con el JS SDK se usa `initializeAuth` con `getReactNativePersistence(AsyncStorage)` ([guía](https://github.com/expo/fyi/blob/main/firebase-js-auth-setup.md)), en lugar de `getAuth` (`firestoreStore.ts:39`).

### Sincrónico a asíncrono

- AsyncStorage es asíncrono ([docs](https://react-native-async-storage.github.io/latest/)).
- `createLocalStore` lee en forma sincrónica al construirse (`localStore.ts:23`, `:25`) y `createStore()` se llama a nivel de módulo (`App.tsx:11`). El puerto aguanta el cambio, porque `onAuth` y `subscribe` son callbacks, pero el adaptador necesita una fase de hidratación.
- El tema se lee sincrónico antes de pintar (`index.html:21`).
- Las reglas de merge viven dentro de cada adaptador (`localStore.ts:63-97`), así que un adaptador nuevo las tiene que reimplementar.

### Bug encontrado: quitar una meta (modo Firebase)

Inferido leyendo el código. **No lo reproduje contra Firestore.**

1. En la hoja de la meta, tocar el número la deja sin valor y "Guardar" llama a `saveGoal(…, null)` (`components.tsx:157`, `Goals.tsx:197`, `:219-225`).
2. El adaptador Firestore hace `setDoc` con `merge` y `target: deleteField()` (`firestoreStore.ts:141-143`). Eso borra el campo, no el documento ([`deleteField`](https://firebase.google.com/docs/reference/js/firestore_.md)).
3. La suscripción devuelve `{ id, key }` sin `target` (`firestoreStore.ts:86`).
4. `c.goal` sigue siendo verdadero, y `GoalTile` llama a `num(c.goal.target)` (`Goals.tsx:165-171`), que hace `undefined.toLocaleString` (`format.ts:6`). En `node` eso tira `TypeError`.
5. No hay ningún error boundary en `src` (grep sin resultados), y por defecto React saca la UI ante un error de render ([docs](https://react.dev/reference/react/Component)).

El adaptador local sí borra la meta entera (`localStore.ts:82`): los dos no cumplen el mismo contrato, y los previews (modo local) no lo mostrarían.

## 6. Chequeos objetivos

| Chequeo | Resultado |
|---|---|
| `tsc -p tsconfig.app.json --noEmit --incremental false` | exit 0 |
| `eslint .` | exit 0 |
| `vitest run --no-cache` | 16/16 tests, todos en `src/domain/domain.test.ts` |
| `tsc` sin DOM: dominio | exit 0 |
| `tsc` sin DOM: `data/store.ts` | exit 0 |
| `tsc` sin DOM: `store.ts` + `localStore.ts` | 5 errores (`localStorage`) |
| `tsc` sin DOM: `data/index.ts` + `app/context.tsx` | 14 errores, todos en `src/data` |

- Sin tests de adaptadores, pantallas ni cronómetro.
- No corrí `pnpm test:rules` (levanta el emulador, necesita Java) ni `pnpm build` (escribe `dist/`).
- No probé nada en Metro, Hermes, Expo ni un dispositivo. Que compile sin DOM no demuestra que corra en RN.

## 7. Cuánto se reutiliza

**Método:** clasifiqué cada archivo entero sobre las 3870 líneas de la sección 1 (con comentarios y blancos; sin tests ni JSON). La asignación es criterio mío a partir de la lectura y los `tsc`.

| Categoría | Qué incluye | Líneas | % |
|---|---|---|---|
| **Tal cual** | `src/domain/*.ts` (918), `data/store.ts` (73), `ui/logoPath.ts` (2) | 993 | **~26 %** |
| **Se adapta** | `firestoreStore.ts`, `localStore.ts`, `firebase.ts`, `data/index.ts`, `app/context.tsx` | 344 | **~9 %** |
| **Se reescribe** | `screens`, `Timer.tsx`, `StatusBar.tsx`, `components.tsx`, `App.tsx`, `main.tsx`, `vite-env.d.ts`, `styles.css` | 2533 | **~65 %** |

- Medido en caracteres da casi igual: ~25 / 9 / 67 %.
- La rutina en JSON y los tests del dominio también se reutilizan y no están en el porcentaje.
- "Se adapta" es optimista para `firestoreStore.ts` si vas a React Native Firebase.
- Dentro de lo que se reescribe estimo **unas 300 líneas** de lógica rescatable (los rangos de la sección 3, contados a ojo). Extraerlas llevaría lo reutilizable a cerca de un tercio. El JSX y el CSS se rehacen igual.
- Las líneas no miden esfuerzo: offline y login pesan mucho más que su tamaño.

## Qué cambiar, en orden

1. **Arreglar el borrado de metas** (`firestoreStore.ts:141-143`). Afecta a la app de hoy. Primero reproducirlo en el emulador.
2. **Decidir el alcance y escribirlo en un ADR:** ¿solo dominio, o también presentación (tokens, copy, view-models)? Hoy lo escrito es solo dominio.
3. **Hacer verificable la frontera:** un tsconfig sin lib DOM para la capa portable dentro de `pnpm check`, más `no-restricted-globals` y restricción de `import.meta` en ESLint.
4. **Sacar la lógica de la UI, con tests:** cronómetro como reducer puro; caso de uso "guardar serie" con una sola definición de PR; reps y defaults; view-models de Entrenar, Bloques y Metas.
5. **Pasar tokens y textos a TS** y generar desde ahí las variables CSS (si el punto 2 incluye UX/UI).
6. **Limpiar la persistencia:** merges como funciones puras compartidas, tests de contrato para ambos adaptadores, config y conectividad inyectadas.
7. **Resolver offline y auth en RN antes de arrancar la app mobile** (JS SDK 12 con solución propia de persistencia, o React Native Firebase).
8. **Recién con la app mobile en marcha:** mover lo portable a un paquete de workspace pnpm; Expo soporta monorepos así ([docs](https://docs.expo.dev/guides/monorepos/)).
