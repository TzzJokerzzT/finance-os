# Finance OS

Base de una aplicación de finanzas personales construida con Next.js 16 (App Router), React 19, TypeScript, HeroUI y Tailwind CSS 4. El gestor de paquetes del repositorio es **Bun** (`bun.lock` es la fuente de verdad de las dependencias).

## Requisitos

- **Node.js 20.9 o superior** (mínimo que exige Next.js 16).
- **Bun 1.4.5** — declarado en `packageManager`. El CI usa exactamente esa versión.

## Puesta en marcha

```bash
bun install
```

Crea `.env.local` con la URL base de la API (ver [Variables de entorno](#variables-de-entorno)) y arranca el servidor de desarrollo:

```bash
bun run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Funcionalidades y rutas

### Acceso y sesión

- `/login` y `/register`: inicio de sesión y registro contra `/api/v1/auth/login` y `/api/v1/auth/register`. La sesión vive en la cookie HttpOnly `fos_session` que emite el backend; el rewrite same-origin de Next (`/api/v1/*` → `API_ORIGIN`) la mantiene first-party.
- `src/services/auth/session-service.ts` y `src/hooks/use-user.ts` / `use-logout.ts`: sesión actual (`GET /api/v1/auth/me`) y cierre (`POST /api/v1/auth/logout`).
- Aviso de inactividad: `useIdleSession` + `SessionIdleDialog` avisan 2 minutos antes de cumplir 30 minutos sin actividad, renuevan la sesión con la actividad real (usando `expiresAt` e `idleTimeoutSeconds` del backend) y cierran sesión si expira.

### Shell de la aplicación

- `AppShell` (`src/components/layout/`): sidebar con las 10 secciones de `/dashboard`, header con búsqueda, periodo, notificaciones, cambio de tema y menú de cuenta; drawer en pantallas pequeñas.
- `RouteGuard` protege `/dashboard/**`: preloader mientras comprueba la sesión, redirección a `/login` ante 401 y panel de error con reintento sin cancelar la petición en curso.
- 404 global (`/not-found`) y 404 anidada dentro del layout protegido.

### Cuentas · `/dashboard/cuentas`

- Listado paginado en tarjetas con saldo calculado, tipo y estado; alta y edición con validación y estado vacío. Consume `/api/v1/accounts`.

### Movimientos · `/dashboard/movimientos`

- Historial con búsqueda, filtros (tipo, cuenta, categoría, desde, hasta), orden por fecha o monto y paginación por cursor; los filtros y el orden se reflejan en la URL. Estados de carga, error con reintento y vacío con limpieza de filtros.
- Alta en diálogo con pestañas: **ingreso**, **gasto** (selector jerárquico de categorías y sugerencias de categorías frecuentes), **transferencia** (cuentas activas, sin cuentas iguales y aviso de sobregiro configurable) y **ajuste de saldo** (saldo actual, saldo objetivo, motivo y previsualización del impacto).
- Borradores: panel con lista, edición y publicación con confirmación explícita.
- Detalle con cuentas y categorías resueltas en cliente; reversión con motivo y confirmación (clave de idempotencia estable entre reintentos); marca «Revertida» en detalle e historial.
- **Adjuntos del movimiento** en el detalle: listado con tamaño legible, tipo, autor y fecha; descarga por URL prefirmada; eliminación con confirmación; subida en dos pasos (`upload-intent` → `PUT` a URL prefirmada → `confirm`). Validación en cliente antes de subir (tipos JPEG/PNG/WebP/PDF, 10 MB, máximo 5 adjuntos, nombre y firma mágica real, rechazo de ejecutables, comprimidos y marcado activo) en espejo de la validación del backend; los movimientos revertidos y los tipos no permitidos quedan en solo lectura.

### Categorías · `/dashboard/movimientos/categorias`

- Árbol por tipo (Ingresos/Gastos), alta de categoría y subcategoría, activación/desactivación y bloqueo visible de duplicados entre hermanas.

### Presupuestos · `/dashboard/presupuestos`

- Listado editable por categoría y periodo: selector de periodo (últimos 6 meses), resumen (asignado, gastado, disponible, en alerta y excedido), alta y edición en diálogo (categoría de gasto, nombre, monto, periodo mensual o personalizado, arrastre de saldo y umbrales de alerta) y archivado.
- Progreso por categoría con barras accesibles (`role="progressbar"` con valores ARIA) y estado textual (en curso, alerta, excedido), sin depender solo del color; comparación presupuesto vs real (asignado, gastado, diferencia).
- Distinción visual entre **límite base**, **arrastre** y **total disponible**; centro de alertas de presupuesto (umbrales 70/90/100 %) con enlace al presupuesto y marcado de leídas.

### Deudas y créditos · `/dashboard/deudas`

- Resumen de obligaciones (deuda total, cuota mensual comprometida, obligaciones activas y próximo vencimiento), búsqueda y listado en tarjetas ordenado por vencimiento (acreedor, capital pendiente, tasa, próxima cuota y avance del plan), con alta y edición en diálogo (tipo, capital, tasa anual, método de interés, cuota, frecuencia, número de cuotas, fechas) y acciones Ver detalle, Editar, Cancelar y Reactivar.
- Detalle de deuda con **registro de pagos desglosados** (capital, interés, seguro y comisiones con total derivado, validación de suma, previsualización del saldo nuevo y clave de idempotencia persistida por deuda) e historial de pagos.
- **Tabla de amortización** con cuotas (capital, interés, pago total y saldo), cuota actual destacada, fecha estimada de pago y paginación; **simulador de abono extra** (solo lectura) con advertencia, ahorro en intereses y nueva fecha de finalización.

### Metas de ahorro · `/dashboard/metas`

- Resumen de ahorro acumulado y conteo de metas (en curso, cumplidas, pausadas); búsqueda y tarjetas de meta con **anillo de progreso accesible** (`role="progressbar"` + porcentaje visible), monto restante, fecha objetivo, aporte mensual sugerido, cuenta asociada y estado visible (en curso, cumplida, pausada, cancelada).
- Alta y edición en diálogo (nombre, monto objetivo, fecha objetivo, cuenta asociada, prioridad, descripción; en edición también estado) sobre HeroUI.
- **Aportes a meta** vinculados a movimientos reales: diálogo "Registrar aporte" (meta, cuenta origen con saldo, monto, fecha, notas, clave de idempotencia estable), diálogo de retiro (monto acotado al acumulado, cuenta destino opcional) y panel "Historial de aportes" con origen del dinero, referencia al movimiento y montos con signo.

### Panel · `/dashboard`

- Dashboard con **KPIs por moneda** servidos por `/api/v1/analytics/overview` (patrimonio neto, saldo disponible, ingresos, gastos, flujo neto, deuda total y ahorro acumulado; los valores no se calculan en el cliente), **transacciones recientes** y **centro de alertas** (severidad, tipo, estado leído/no leído, marcar una o todas como leídas).
- Estados de carga, error con reintento y vacío con el mensaje de `emptyState`; filtro de **periodo global** en el header (hoy, esta semana, este mes, mes anterior, trimestre actual, año actual y rango personalizado) reflejado en la URL y compartido entre Panel, Analítica y Reportes.

### Analítica · `/dashboard/analitica`

- Seis visualizaciones con **Recharts** a partir de datos ya agregados por el backend: flujo mensual (ingresos vs gastos), distribución por categoría con alternador Gasto/Ingreso, evolución del patrimonio con granularidad, progreso de ahorro (metas y línea de tiempo), comparación de periodos con deltas absolutos y porcentuales por moneda y por categoría, e **insights de gasto inusual** (media, umbral, desviación, severidad y configuración visible).
- Cada gráfica incluye **descripción textual y alternativa tabular** accesible, sin depender solo del color, con estados de carga, error con reintento y vacío por sección.

### Reportes · `/dashboard/reportes`

- Catálogo de los 8 reportes del backend (transacciones, ingresos y gastos, saldos, resumen financiero, deudas, amortizaciones, metas de ahorro y anual consolidado) con los filtros permitidos por cada tipo (`allowedFilters`), compartiendo el periodo global cuando el reporte lo admite.
- **Vista previa** con título, filtros aplicados, totales por moneda y filas de muestra; si se supera el límite muestra el mensaje y deshabilita la exportación. Exportación a **Excel (XLSX)** y **PDF** que abre la URL prefirmada del backend en una pestaña nueva, y sección del **reporte anual consolidado** por año y formato.

### Datos y servicios

- Cada feature vive en `src/features/<feature>/{components,hooks,services,utils}` con TanStack Query (clave propia e invalidación tras mutar), valibot + React Hook Form en los formularios y mapeo de errores del backend a mensajes en español.
- `src/features/auth/login/**` sigue perteneciendo a otro equipo (ver más abajo).

## Scripts

| Comando | Qué hace |
| --- | --- |
| `bun run dev` | Servidor de desarrollo con recarga en caliente. |
| `bun run build` | Build de producción. |
| `bun run start` | Sirve el build de producción. |
| `bun run test` | Suite completa de pruebas, una sola pasada (es lo que corre el CI). |
| `bun run test:watch` | La misma suite en modo vigilancia mientras trabajas. |
| `bun run typecheck` | `next typegen` y después `tsc --noEmit`. |
| `bun run lint` | Biome: formato, lint y orden de imports. Debe terminar en 0 errores. |
| `bun run format` | Biome reescribe el formato de todo el repositorio. |
| `bun run commitlint --edit <archivo>` | Valida un mensaje de commit suelto con la convención del repositorio. |
| `bun run verify` | Las cuatro comprobaciones del `pre-push` seguidas: `lint`, `typecheck`, `test` y `build`. |

### Por qué el typecheck ejecuta `next typegen`

`LayoutProps`, `PageProps` y `RouteContext` no son tipos de React ni de TypeScript: Next los genera como globales dentro de `.next/types`, un directorio que está en `.gitignore`. En un checkout limpio ese directorio no existe, así que `tsc --noEmit` a secas falla con `Cannot find name 'LayoutProps'` aunque en tu máquina pase. `next typegen` los genera sin compilar la aplicación, de modo que local y CI comprueban lo mismo. Como efecto secundario, también valida que los `href` de `Link` apunten a rutas existentes.

## Pruebas

- **Vitest 5** con entorno `jsdom`, **React Testing Library** para componentes y hooks, y **MSW 3** para el tráfico HTTP.
- Configuración única en `vitest.config.mts`; el arnés compartido vive en `src/test/` (`setup.ts`, `render.tsx`, `msw/server.ts`).
- Los archivos de prueba se colocan junto al módulo que cubren: `foo.ts` → `foo.test.ts`, `bar.tsx` → `bar.test.tsx`.
- Estado actual: **154 archivos, 959 pruebas**.

```bash
bun run test                                        # toda la suite
bunx vitest run src/services/http                   # una carpeta
bunx vitest run src/components/ui/money.test.tsx    # un archivo
```

Dos garantías del arnés que conviene no romper:

1. **Ninguna prueba habla con la red real.** El servidor de MSW se inicia con `onUnhandledFrame: "error"`, así que una petición sin handler falla en vez de escaparse; `src/test/msw/isolation.test.ts` vigila justamente eso. Ese nombre es el correcto en MSW 3 (la versión 2 lo llamaba `onUnhandledRequest`, que ya no existe y no compila).
2. **El origen del documento importa.** El XHR de jsdom aplica CORS y descarta la petición antes de que MSW la vea, por eso los archivos que hablan con la API fijan el origen con un docblock `// @vitest-environment-options {"url": "https://api.financeos.invalid/..."}` y apuntan `NEXT_PUBLIC_API_URL` al mismo host ficticio.

El `afterEach` de `src/test/setup.ts` desconecta las regiones `[data-live-announcer]` de react-aria antes de que jsdom se cierre: la librería crea su región `aria-live` con un `setTimeout` de 100 ms en el primer anuncio y, si un archivo termina antes, el timeout se disparaba con `document` ya inexistente. Los archivos con entorno `node` (como `commitlint.test.ts`) no tienen DOM y el setup lo omite.

### El login está fuera de este alcance

`src/features/auth/login/**` corresponde a otro equipo. La configuración del runner excluye esa ruta de forma explícita y su archivo de pruebas sigue escrito para `bun:test`: **no se migra ni se le añaden pruebas aquí**.

## Git hooks y mensajes de commit

Husky entra con `bun install`: el script `prepare` que Bun ejecuta solo deja `core.hooksPath` apuntando a `.husky/_`. En un clon recién hecho no hay nada más que hacer; si `git config core.hooksPath` no devuelve `.husky/_`, ejecuta `bun run prepare`.

| Hook | Qué corre |
| --- | --- |
| `commit-msg` | `commitlint` valida el mensaje contra Conventional Commits. |
| `pre-commit` | `lint`, `typecheck` y `test` (`sh scripts/verify.sh commit`). |
| `pre-push` | Lo anterior más `build` (`sh scripts/verify.sh push`). |

Los pasos están enumerados en un solo lugar, `scripts/verify.sh`, para que `pre-push` no pueda quedarse por debajo de `pre-commit` cuando alguien añada una comprobación. Los hooks **no** sustituyen al CI: `git commit --no-verify` los salta, así que `.github/workflows/ci.yml` repite los pasos y sigue siendo la autoridad.

El primer commit en un checkout limpio es más lento porque `next typegen` y `tsc` parten de cero; el `build` del `pre-push` es el paso caro, y es intencional: atrapa lo que compila en pruebas y falla al empaquetar.

### Formato del mensaje

`tipo(alcance opcional): asunto`, con los tipos de Conventional Commits: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style` y `test`.

```text
feat(auth): agregar recuperación de contraseña
fix: corregir la moneda del resumen
docs: documentar los hooks
```

Las reglas viven en `commitlint.config.mjs`: se hereda `@commitlint/config-conventional` y se añaden dos restricciones (asunto sin punto final, cabecera de 72 caracteres como máximo). Los mensajes de merge y de revert los ignora `commitlint` por defecto, así que no hay que reformatearlos.

## Integración continua

`.github/workflows/ci.yml` se ejecuta en cada `pull_request` y en cada push a `production`:

1. `bun install --frozen-lockfile` con Bun 1.4.5.
2. `bun run lint`
3. `bun run typecheck`
4. `bun run test`
5. `bun run build`

Un PR cancela su ejecución anterior cuando llega un commit nuevo. Un push a `production` **no** se cancela, para que cada commit quede verificado en vez de quedar tapado por el siguiente.

El pipeline solo verifica: no publica artefactos ni despliega. Ojo con eso si algún día se añade un despliegue, porque `NEXT_PUBLIC_API_URL` se inlinea en tiempo de build y el CI no la define.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `app/` | Rutas del App Router, layout raíz, providers y estilos globales. |
| `src/features/` | Cada funcionalidad con sus componentes, hooks, servicios y utilidades (`accounts`, `movements`, `budgets`, `debts`, `goals`, `auth/register`, `auth/login`). |
| `src/components/` | Componentes compartidos: `ui/` (sistema de diseño), `layout/` (shell, sidebar, header, `RouteGuard`, aviso de inactividad) y `auth/`. |
| `src/services/` | Cliente HTTP y servicios compartidos entre features (sesión: `auth/session-service`). |
| `src/hooks/` | Hooks compartidos entre features (sesión actual, cierre de sesión, aviso de inactividad y precarga del panel). |
| `src/lib/` | Proveedores transversales (tema). |
| `src/view/` | Vistas que componen cada pantalla. |
| `src/test/` | Arnés de pruebas: setup, render con providers y servidor MSW. |
| `design/` | Artboards de referencia y `system.md` del sistema de diseño. |
| `odd/tasks/` | Especificaciones y bitácoras de cada funcionalidad; se leen antes de implementar. |

## Convenciones

- **Formato y lint**: Biome con tabs, ancho de línea 80 y orden de imports por grupos. `bun run lint` debe terminar en 0 errores; los warnings y avisos no bloquean pero se revisan.
- **`package.json` y `tsconfig.json` quedan fuera del formateador** (ver `biome.json`): los reescriben Bun y Next con su propia indentación, y exigirles tabs convertiría el CI en un fallo intermitente.
- **Alias de importación**: solo `@/*` resuelve, tanto en la aplicación como en las pruebas; se usa en su forma larga (`@/src/services/http/client`). Los alias `@/features`, `@/services`, `@/utils`… declarados en `tsconfig.json` no llevan `/*` en la clave y por eso no resuelven.
- **Idioma**: comentarios, mensajes de interfaz y nombres de pruebas en español, siguiendo lo que ya hace el código.

## Variables de entorno

Crea `.env.local` en la raíz con dos variables:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3000
API_ORIGIN=https://finance-os-backend-tw2s-develop.vercel.app
```

- `NEXT_PUBLIC_API_URL` es el origen desde el que el navegador llama a la API. El cliente HTTP compartido la lee y falla con un mensaje explícito si falta. En desarrollo apunta a la propia app (`http://localhost:3000`), no al backend.
- `API_ORIGIN` es el origen real del backend, solo para el servidor de Next: `next.config.ts` reenvía `/api/v1/*` a `API_ORIGIN`, de modo que la cookie HttpOnly de sesión (`SameSite=Lax`) sea first-party. Sin esta variable el rewrite no se declara y el build compila igual.
- En despliegue, `NEXT_PUBLIC_API_URL` es el dominio de la app y `API_ORIGIN` el del backend.

`NEXT_PUBLIC_API_URL` es pública (`NEXT_PUBLIC_`): viaja al navegador y nunca debe contener secretos. El repositorio ignora `.env*`, así que esta es la referencia versionada de las variables y no hay un `.env.example` que copiar.

## Recursos

- [Documentación de Next.js 16](https://nextjs.org/docs)
- [Vitest](https://vitest.dev) · [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) · [MSW](https://mswjs.io)
- [Biome](https://biomejs.dev)
