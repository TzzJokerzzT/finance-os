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

### Por qué el typecheck ejecuta `next typegen`

`LayoutProps`, `PageProps` y `RouteContext` no son tipos de React ni de TypeScript: Next los genera como globales dentro de `.next/types`, un directorio que está en `.gitignore`. En un checkout limpio ese directorio no existe, así que `tsc --noEmit` a secas falla con `Cannot find name 'LayoutProps'` aunque en tu máquina pase. `next typegen` los genera sin compilar la aplicación, de modo que local y CI comprueban lo mismo. Como efecto secundario, también valida que los `href` de `Link` apunten a rutas existentes.

## Pruebas

- **Vitest 5** con entorno `jsdom`, **React Testing Library** para componentes y hooks, y **MSW 3** para el tráfico HTTP.
- Configuración única en `vitest.config.mts`; el arnés compartido vive en `src/test/` (`setup.ts`, `render.tsx`, `msw/server.ts`).
- Los archivos de prueba se colocan junto al módulo que cubren: `foo.ts` → `foo.test.ts`, `bar.tsx` → `bar.test.tsx`.
- Estado actual: **17 archivos, 88 pruebas**.

```bash
bun run test                                        # toda la suite
bunx vitest run src/services/http                   # una carpeta
bunx vitest run src/components/ui/money.test.tsx    # un archivo
```

Dos garantías del arnés que conviene no romper:

1. **Ninguna prueba habla con la red real.** El servidor de MSW se inicia con `onUnhandledFrame: "error"`, así que una petición sin handler falla en vez de escaparse; `src/test/msw/isolation.test.ts` vigila justamente eso. Ese nombre es el correcto en MSW 3 (la versión 2 lo llamaba `onUnhandledRequest`, que ya no existe y no compila).
2. **El origen del documento importa.** El XHR de jsdom aplica CORS y descarta la petición antes de que MSW la vea, por eso los archivos que hablan con la API fijan el origen con un docblock `// @vitest-environment-options {"url": "https://api.financeos.invalid/..."}` y apuntan `NEXT_PUBLIC_API_URL` al mismo host ficticio.

### El login está fuera de este alcance

`src/features/auth/login/**` corresponde a otro equipo. La configuración del runner excluye esa ruta de forma explícita y su archivo de pruebas sigue escrito para `bun:test`: **no se migra ni se le añaden pruebas aquí**.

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
| `src/features/` | Cada funcionalidad con sus componentes, hooks, servicios y utilidades (`auth/register`, `auth/login`). |
| `src/components/` | Componentes compartidos: `ui/` (sistema de diseño) y `auth/`. |
| `src/services/` | Cliente HTTP compartido. |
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

Crea `.env.local` en la raíz con la URL base de la API. El cliente HTTP compartido la lee de `NEXT_PUBLIC_API_URL` y falla con un mensaje explícito si falta, en lugar de pedir una ruta relativa al dominio de la página.

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Es una variable pública (`NEXT_PUBLIC_`): viaja al navegador y nunca debe contener secretos. El repositorio ignora `.env*`, así que esta es la referencia versionada de la variable y no hay un `.env.example` que copiar.

## Recursos

- [Documentación de Next.js 16](https://nextjs.org/docs)
- [Vitest](https://vitest.dev) · [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) · [MSW](https://mswjs.io)
- [Biome](https://biomejs.dev)
