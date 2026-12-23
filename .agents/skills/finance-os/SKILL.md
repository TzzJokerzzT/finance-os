---
name: finance-os
description: Directrices obligatorias de desarrollo del proyecto finance-os (frontend Next.js 16 + HeroUI v3 + TanStack Query + valibot/RHF + vitest/RTL/MSW). Activar antes de implementar, revisar, probar o documentar cualquier cambio en este repositorio: consulta el MCP de HeroUI antes de crear o modificar componentes, aplica la arquitectura por feature, el flujo ODD con revisión nativa por unidad de trabajo y las reglas de pruebas, commits y verificación.
---

# finance-os — directrices de desarrollo

Aplica estas reglas a cualquier tarea en este repositorio (`finance-os`).

## Stack

- Next.js 16 (App Router), React 19, TypeScript estricto, Bun.
- UI: **HeroUI v3** + Tailwind v4; wrappers en `src/components/ui/*`; primitivas `@heroui/react`.
- Datos: TanStack Query + axios; formularios: valibot + React Hook Form (`valibotResolver`).
- Pruebas: vitest + Testing Library + MSW (`src/test/setup.ts`, `src/test/render.tsx`).
- Calidad: Biome (lint/format), husky + commitlint, `sh scripts/verify.sh push`.

## Reglas imprescindibles

### 1. HeroUI: consulta siempre el MCP antes de escribir componentes

Antes de crear o modificar cualquier componente de interfaz, consulta el **MCP de HeroUI** para obtener la API, props y código exactos en lugar de confiar en la memoria del modelo:

- Herramientas (protocolo MCP `heroui-react`; en codemode: `tools.mcp__heroui_react__<tool>(args)`):
  - `list_components` — catálogo de componentes disponibles.
  - `get_component_docs` — documentación y props de un componente (usar primero).
  - `get_component_source_code` — código fuente real del componente.
  - `get_component_source_styles` — estilos y variables del tema.
  - `get_theme_variables` — tokens/variables del tema.
  - `get_docs` — guías generales (instalación, composición, patrones).
- Flujo mínimo: `list_components` → `get_component_docs(<componente>)` → `get_component_source_code` si hay duda de estructura → implementar. Si la documentación del MCP contradice una suposición, gana el MCP.
- Para librerías distintas de HeroUI usa Context7 (`resolve-library-id` + `query-docs`) antes de decidir la API.
- Para código Next.js lee primero la guía correspondiente en `node_modules/next/dist/docs/` (esta versión tiene cambios de API respecto a versiones anteriores).

### 2. Componentes y UI

- Nunca construyas a mano diálogos, modales, selects, inputs, checkboxes, tabs o toasts: usa los wrappers de `src/components/ui/*` y/o las primitivas de `@heroui/react`.
- Formato de dinero con `formatCop` (COP entero, sin decimales); avisos con `showToast`.
- La interfaz y sus textos van en **español**; identificadores, código, comentarios y nombres de archivo en **inglés**.
- Diseño visual: cualquier pedido de diseño, mockup o pantalla nueva sigue la skill `gentle-design` (y `gentle-ui-design` para calidad de UX); los diseños viven en `design/<slug>/`.
- Sin dependencias nuevas salvo autorización explícita.

### 3. Arquitectura por feature

Cada módulo vive en `src/features/<feature>/`:

- `utils/`: `types.ts`, `constants.ts`, `schema` valibot, `*-payload.ts` (mapeo formulario → contrato), `*-api-errors.ts` (traducción de errores a mensajes en español), `test-fixtures.ts`.
- `services/`: llamadas axios tipadas y endpoints exportados.
- `hooks/`: TanStack Query con `queryKey` propia e invalidación tras mutar.
- `components/`: componentes y pruebas colocados (`*.test.tsx`).
- La vista de página vive en `src/view/<feature>-view.tsx`; la ruta en `app/**/page.tsx` es un cascarón mínimo que monta la vista.

### 4. Contrato, datos y errores

- Verifica primero el backend en `../finance-os-backend`: endpoints, campos, permisos y reglas. Si falta un servicio, repórtalo antes de implementar.
- Enums y códigos de error se copian literalmente del contrato (p. ej. `SAVINGS_GOAL_NOT_FOUND`, `GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED`).
- Errores del backend se mapean por campo (`setError`) y aviso general; mensajes en español y claros.
- Fechas `date-only` se envían como ISO UTC; cuando el contrato lo exige, fecha fin de día (`23:59:59.999Z`). Usa los helpers de `src/features/accounts/utils/account-schema.ts` (`parseIntegerInput`, `parseDateOnly`) en vez de reinventar parseo.
- Montos en COP: enteros, sin decimales.
- Peticiones de modificación parcial (PATCH) envían solo lo que cambia; campos no editables no se pintan como editables.

### 5. Idempotencia en operaciones monetarias

- Toda mutación de dinero (pagos, reversos, aportes, retiros) envía clave de idempotencia estable por operación.
- La clave pendiente se ata al payload normalizado (misma firma = misma clave; cambio de monto/cuenta/fecha/notas = clave nueva).
- Persiste la clave hasta que la operación tiene éxito, **no expira mientras el resultado siga siendo ambiguo**, y al tener éxito limpia solo la clave del payload enviado, nunca las de otros intentos de la misma entidad.
- Los tests deben probar reintento con misma clave y clave nueva al corregir el payload.

### 6. Pruebas (vitest + RTL + MSW)

- Escritura test-first por defecto cuando el comportamiento es determinista: observa RED, implementa, observa GREEN.
- Una prueba RED por regla pedida; por cada comando/opción existente que tu cambio toque, una prueba que confirme que su comportamiento previo sigue igual.
- Cada prueba verifica todos los efectos observables de la regla: estado visible, payloads HTTP exactos (MSW), errores mostrados, y que un rechazo no altera datos ni contadores.
- Cubre los casos que la propia regla nombra (ejemplos, bordes y errores) y prueba por la interfaz pública, no por detalles internos.
- Datos mutables en estado aislado; nunca leas el historial de git desde una prueba.
- Si cambias un comando, opción o mensaje, actualiza la ayuda y la documentación que lo describe.

### 7. Verificación y commits

- Verificación completa: `bun run verify` o `sh scripts/verify.sh push` (lint Biome, typecheck, vitest, build). En commits el hook corre `scripts/verify.sh commit` (lint, typecheck, test).
- Commits con Conventional Commits; encabezado ≤ 72 caracteres (commitlint). La firma SSH puede fallar de forma transitoria: reintenta el commit.
- Commits por unidad de trabajo revisable (~400 líneas cambiadas); tests y documentación van con el comportamiento.
- No publiques (push/PR/merge) ni hagas operaciones destructivas de git sin decisión explícita del humano.

### 8. Flujo de trabajo ODD

1. Explora el código y los requisitos antes de proponer.
2. Para una feature nueva: verifica el backend, crea el documento `odd/tasks/<feature>-ui.md` con `## Specs` (S#), `## Tasks` (T#) y `## Log` (L#), e implementa tarea por tarea con commits.
3. Actualiza la documentación: `README.md` (secciones, estructura, conteo de pruebas) y el log de la tarea.
4. Sincroniza Jira (comentario + estado Done de subtareas e historias) cuando el proyecto lo requiera.
5. Registra decisiones y hallazgos en Engram (`mem_save`).

### 9. Revisión nativa (RDD)

- La revisión nativa se hace **por unidad de trabajo** (commit o rango acotado con `baseRef` completo y `committedOnly: true`), nunca sobre la rama completa: supera el presupuesto de lentes.
- Sigue solo las transiciones que emite el proveedor; las correcciones se validan con el validador dirigido y el presupuesto de corrección se cuenta en líneas de diff (borrados + agregados), así que declara una cifra realista y compacta el arreglo.
- Un linaje `escalated` o `stop` es terminal: se informa al humano y no se reintenta ni se muta autoridad.

### 10. Alcance y lenguaje

- No implementes lo que el humano marcó como fuera de alcance (p. ej. adjuntos de movimientos solo mapeados): documéntalo y sigue.
- Los artefactos técnicos del repositorio se escriben en inglés (código, commits, tests, identificadores); la conversación, la UI y los mensajes de usuario en español.
