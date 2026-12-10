# Registro conectado a la API

Conectar el formulario de registro a la API real con axios + TanStack Query, respetando la estructura de slice de la feature (`components/`, `hooks/`, `services/`, `store/`, `utils/`).

## Specs

- **S1.** El cuerpo que se envía a la API tiene exactamente tres claves, con estos nombres: `displayName`, `email`, `password`. Ejemplo literal del usuario:
  ```
  {
    "displayName": "Ana Pérez",
    "email": "ana@dominio.com",
    "password": "Abcdefghij1!"
  }
  ```
  `confirmPassword` y `acceptedTerms` son solo del cliente y nunca se envían.
- **S2.** La petición es `POST /api/v1/auth/register` contra la URL base `process.env.NEXT_PUBLIC_API_URL`.
- **S3.** Con respuesta de éxito, el formulario navega a `/login` con `router.replace("/login")`.
- **S4.** Los errores de campo que devuelva el backend se pintan en su campo; cualquier otro error se muestra en el aviso en línea.
- **S5.** Las reglas y los mensajes de validación no cambian: `registerSchema` (valibot) sigue siendo la única fuente.
- **S6.** La arquitectura de slice se respeta: la llamada HTTP vive en `services/`, la mutación de TanStack en `hooks/`, los mapeos puros en `utils/`, y el cliente axios compartido en `src/services/http/client.ts`.
- **S7.** Se elimina la latencia simulada (`VALIDATING_MS`, `LOADING_MS`) y el copy `"La autenticación se conecta en E1-H1."`, porque el formulario ya llama a la API de verdad.

## Tasks

- T1 · Cliente HTTP compartido y `QueryClientProvider` → `src/services/http/client.ts`, `app/providers.tsx`, `app/layout.tsx`, `.env.example`
- T2 · Slice de registro: mapeo de payload, mapeo de errores del backend, servicio y hook de mutación → `src/features/auth/register/{utils,services,hooks}` con tests de bun para los dos mapeos puros
- T3 · Cablear el formulario a la mutación y quitar los estados simulados → `src/features/auth/register/components/register-form.tsx`, `src/features/auth/register/utils/constants.ts`
- T4 · Verificación completa (`bun test`, `bunx tsc --noEmit`, `bunx biome check`, `bunx next build`)

## Log

- **L1** (petición original; el correo y la contraseña se sustituyen por valores sintéticos, ver L7): «Necesito que implementes axios, tanstack query para el formulario de registro usando la arquitectura que tiene slice este es el body para el registro {\n  "displayName": "Ana Pérez",\n  "email": "ana@dominio.com",\n  "password": "Abcdefghij1!"\n}»
- **L2** (decisión del humano): «NEXT_PUBLIC_API_URL + POST/api/v1/auth/register».
- **L3** (decisión del humano): «Redirigir a /login».
- **L4** (decisión del humano): «Errores de campo del backend + aviso general».
- **L5** (estado del repo): no existe todavía ningún cliente axios, ningún `QueryClientProvider`, ni `.env`. `src/features/auth/register/{hooks,services}` están vacíos y definen el lugar de cada pieza.
- **L6** (decisiones técnicas del padre): los mapeos `utils/register-payload.ts` y `utils/register-api-errors.ts` son funciones puras y se prueban con `bun test`; la mutación pinta errores de campo con `setError` de react-hook-form; `criteriaMode: "all"` del formulario se conserva.
- **L7** (privacidad): el correo y la contraseña reales que aparecían en L1 y en el fixture de `register-payload.test.ts` se sustituyeron por valores sintéticos, tras el hallazgo consultivo R1-001 de la review nativa. El requisito no cambia: el cuerpo sigue teniendo exactamente `displayName`, `email` y `password`.
