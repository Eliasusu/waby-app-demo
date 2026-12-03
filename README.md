# Waby · rutinas (demo)

Demo web de Waby: tu rutina de calistenia por bloques, anotada serie por serie, con el diseño de Lastre. PWA instalable que funciona sin conexión, con Firebase (Hosting + Firestore + Auth con Google).

- Qué hace y cómo se comporta: [SPEC.md](SPEC.md)
- Glosario y modelo de dominio: [CONTEXT.md](CONTEXT.md) · decisiones en [docs/adr](docs/adr)

## Stack

React 19 + TypeScript + Vite · Zod · Firebase 11 (Firestore con caché offline) · vite-plugin-pwa · Vitest · GitHub Actions → Firebase Hosting.

```
src/
  domain/      TS puro: rutina (JSON + Zod), calendario, PR, Prilepin, progreso, importación. Con tests.
    programs/  la rutina como dato (calistenia-elias.json)
  data/        puerto Store: Firestore (producción) o localStorage (modo local)
  app/         App, contexto, splash y login
  screens/     Entrenar, Bloques, Metas, Config y las hojas de carga
  ui/          estilos de Lastre, componentes, cronómetro
tests/         reglas de Firestore contra el emulador
```

`src/domain` no puede importar React ni Firebase (regla de ESLint): está pensado para moverse tal cual a un paquete compartido con la app mobile.

## Desarrollo

```bash
pnpm install
pnpm dev:local     # sin Firebase: todo en localStorage, sin login
pnpm dev           # con Firebase (necesita .env)
pnpm check         # tipos + lint + tests del dominio
pnpm test:rules    # reglas de Firestore en el emulador (necesita Java)
```

## Primer deploy (desde tu máquina)

1. **Consola de Firebase → proyecto `waby-app`:**
   - Authentication → Comenzar → Sign-in method → habilitar **Google**.
   - Firestore Database → Crear base → modo producción → región `southamerica-east1`.
   - Configuración del proyecto → Tus apps → **Web** (`</>`) → registrar "Waby web" (sin Hosting, ya está configurado acá).
2. **Lista de acceso:** Firestore → Iniciar colección `config` → documento `acceso` → campo `emails` de tipo **array** con `eliasrenepalamidessi@gmail.com`.
3. **Variables:** `cp .env.example .env` y completá `VITE_FIREBASE_API_KEY` y `VITE_FIREBASE_APP_ID` con lo que muestra la consola (revisá también el `storageBucket`). Dejá `VITE_FIREBASE_AUTH_DOMAIN=waby-app.web.app`: con el dominio del hosting el login anda en Safari y en la app instalada.
4. **Deploy:**
   ```bash
   pnpm install
   pnpm check
   pnpm exec firebase login
   pnpm deploy:firebase   # build + hosting + reglas de Firestore
   ```
5. Entrá a **https://waby-app.web.app**, logueate y en **Config → Importar la rutina vieja** elegí `import/artifact-rutina-2026-12-03.json` (no va al repo: está en `.gitignore`).
6. En el celu: abrí la URL → menú del navegador → **Agregar a pantalla de inicio** (Android lo ofrece solo como "Instalar app").

## Repo y CI/CD

Repo: `Eliasusu/waby-app-demo` (privado, ya creado y subido).

1. **Variables del repo:** las seis `VITE_FIREBASE_*` del `.env`. No son secretas (van en el JS público), pero así no quedan en el código:
   ```bash
   gh variable set -f <(grep -E '^VITE_FIREBASE_' .env)
   gh variable list   # tienen que aparecer las seis
   ```
2. **Cuenta de servicio** para que Actions deploye:
   ```bash
   pnpm exec firebase init hosting:github
   ```
   Elegí el repo; crea la cuenta de servicio y el secret `FIREBASE_SERVICE_ACCOUNT_WABY_APP`. Cuando pregunte si querés crear workflows, decí **que no** (ya están en `.github/workflows`).
3. **Permiso para las reglas:** Google Cloud → IAM (proyecto `waby-app`) → editá la cuenta de servicio que creó el paso 2 (`github-action-…@waby-app.iam.gserviceaccount.com`) → sumale el rol **Firebase Rules Admin**.
4. **Probar:** `gh workflow run deploy.yml && gh run watch`.

Qué corre:
- **push a `main`** → tipos + lint + tests → build → producción.
- **PR** → lo mismo, pero buildeado en **modo local** (como `pnpm dev:local`: localStorage, sin login) → canal de preview con URL propia, comentada en el PR (dura 7 días). Cada preview arranca vacío: para tener datos, importá la rutina desde Config.
- **cambios en `firestore.rules`** → tests de reglas en el emulador → deploy de las reglas.
- **Índices:** no se despliegan desde CI (hoy no hay ninguno). Si algún día hacen falta: `pnpm exec firebase deploy --only firestore:indexes`.

## Cambiar la rutina

Editá `src/domain/programs/calistenia-elias.json`. El esquema está en `src/domain/program.ts` y `pnpm test` valida que cargue. Las prescripciones pueden ser un texto fijo, un array por semana o `{ "base": …, "deload": … }`.
