# Cuentas · UI de listado, creación y edición (Jira KAN-52)

Feature de la app principal: listado de cuentas con saldo calculado y tipo, alta y edición con validación, y estado vacío, usando los servicios de `/api/v1/accounts` del backend.

## Specs

- **S1 (KAN-52):** "**Qué:** página con tarjetas o tabla de cuentas, formulario de alta/edición y estado vacío. **Criterios:** muestra saldo calculado y tipo; tests de RTL para alta y error de validación. **Ref:** spec §5.2"
- **S2 (KAN-48):** "Tipos soportados: ahorro, corriente, efectivo, billetera digital, tarjeta de crédito e inversión. Atributos: nombre, institución, tipo, moneda, saldo inicial, fecha de apertura y estado activo/inactivo. El saldo se deriva de saldo inicial más asientos publicados; no se edita libremente."
- **S3 (API `/api/v1/accounts`, backend KAN-49 Done):**
  - `GET /api/v1/accounts?type&includeInactive&limit&offset` → `200 { status:"success", data:{ items: Account[], pagination:{ total, limit, offset } }, message }`. Errores: 401, 403, 429.
  - `POST /api/v1/accounts` cuerpo `{ name (req), type (req: SAVINGS|CHECKING|CASH|DIGITAL_WALLET|CREDIT_CARD|INVESTMENT), institution?, currency?, initialBalance?, openedAt?, creditLimit?, billingDay?, paymentDueDay? }` → `201 { status:"success", data: Account, message:"Cuenta creada correctamente" }`. Errores: 400, 401, 403, 409 (nombre repetido), 429.
  - `GET /api/v1/accounts/{id}` → `200 { status:"success", data: Account, message }`.
  - `PATCH /api/v1/accounts/{id}` cuerpo parcial `{ name?, institution?, isActive?, creditLimit?, billingDay?, paymentDueDay? }` → `200 { status:"success", data: Account, message }`. Errores: 400, 401, 403, 429.
  - `Account`: `id, workspaceId, ledgerAccountId, name, institution: string|null, type, nature:"ASSET"|"LIABILITY", currency, initialBalance, currentBalance, openedAt, isActive, creditLimit: number|null, availableCredit: number|null, billingDay: number|null, paymentDueDay: number|null, createdAt, updatedAt`. Los importes son enteros en pesos (el backend ya envía `1500000` para `$1.500.000`); se formatean con `formatCop`/`Money`.
- **S4 (copy del diseño `04-cuentas.html`):** títulos "Cuentas", botón "Nueva cuenta"; formulario: "Registra una cuenta para seguir su saldo dentro del workspace.", campos "Nombre de la cuenta", "Institución", "Tipo", "Moneda", "Saldo inicial", "Fecha de apertura"; tipos visibles "Ahorro", "Corriente", "Efectivo", "Billetera digital", "Tarjeta de crédito", "Inversión"; monedas "COP · peso colombiano", "USD · dólar", "EUR · euro"; botones "Cancelar", "Crear cuenta"; nota "Nombre e institución son obligatorios." (en el backend `institution` es opcional: se valida nombre obligatorio y el resto según S3).
- **S5 (ruta):** `/dashboard/cuentas` (`app/dashboard/cuentas/page.tsx`) bajo el layout existente (`RouteGuard` + `AppShell`); el sidebar ya enlaza esa ruta y el header toma el título "Cuentas".
- **S6 (convenciones):** slice vertical en `src/features/accounts/` (services, hooks, utils, components); TanStack Query con `queryKey` propia e invalidación tras crear/editar; valibot + React Hook Form para el formulario; errores del backend mapeados a mensajes en español (como login/registro); UI con los componentes del sistema ya existentes (`Avatar`, `Badge`, `Button`, `Panel`, `Select`, `TextField`, `Money`/`formatCop`, `showToast`); pruebas vitest + RTL + MSW junto al código; sin dependencias nuevas.

## Tasks

- T1 · S3, S6 · Servicios, tipos, validaciones y hooks de cuentas (`src/features/accounts/{services,hooks,utils}`) con pruebas MSW · commit `43225a5`
- T2 · S1, S2, S4, S5, S6 · Vista `/dashboard/cuentas`: tarjetas con saldo y tipo, estado vacío, formulario de alta/edición accesible con validación y pruebas RTL · commit `bdae5e0`
- T3 · S1-S6 · Verificación completa (lint, typecheck, test, build) y commits por tarea · inline

## Log

- L1 (petición original): "Quiero que te conectes al mcp de jira en este proyecto https://alexis-buelvas-madera.atlassian.net/jira/software/projects/KAN/summary e implementes todos las tareas relacionadas con cuentas y implementes los endpoints, aqui encontraras todos los servicios relacionados a cuentas(account) https://finance-os-backend-tw2s-develop.vercel.app/docs"
- L2 (evidencia Jira): KAN-52 es la única subtarea de cuentas en To Do; KAN-48 (historia) In Review, KAN-49/50/51 Done. Endpoints ya disponibles en el swagger del backend; el trabajo frontend es consumirlos e implementar la UI.

- L3 (T1 completada): data layer de cuentas en `src/features/accounts/{services,hooks,utils}` con 67 pruebas (MSW + errores + schema/payload). Commit `43225a5`.
- L4 (T2 completada): página `/dashboard/cuentas` con tarjetas (saldo calculado con `Money`, tipo S4, estado), estado vacío, formulario de alta/edición en página con valibot + RHF, mapeo de errores 409/400 al campo y toast, y 8 pruebas RTL/MSW. En edición se bloquean tipo, moneda, saldo inicial y fecha porque `PATCH /api/v1/accounts/{id}` solo admite nombre, institución, isActive y campos de tarjeta. Commit `bdae5e0`.
- L5 (T3): verificación completa en verde — lint 0 errores, typecheck limpio, `bun run test` 36 archivos/202 pruebas, `bun run build` con `/dashboard/cuentas` prerenderizada. KAN-52 queda implementada en frontend; KAN-49 (endpoints) ya estaba Done en backend.
