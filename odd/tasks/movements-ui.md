# Movimientos · UI de la feature de movimientos (Jira E2-H3..H10, subtareas S4)

Feature de la app principal: historial de transacciones con filtros, orden y paginación; registro de ingreso, gasto, transferencia y ajuste de saldo; administración de categorías; borradores y publicación; reversión con motivo. Rama `feat/movements`.

## Specs

- **S1 (Jira KAN-62, E2-H3.S4 · UI de registro de ingreso):** "**Qué:** formulario rápido con cuenta, categoría, monto, fecha y notas; feedback de éxito.
**Criterios:** validación en cliente y servidor; tests de RTL de envío y error.
**Ref:** spec §5.3"
- **S2 (Jira KAN-67, E2-H4.S4 · UI de registro de gasto):** "**Qué:** formulario con selector de categoría jerárquico, monto y fecha.
**Criterios:** sugiere categorías frecuentes; tests de RTL.
**Ref:** spec §5.3"
- **S3 (Jira KAN-72, E2-H5.S4 · UI de transferencia entre cuentas):** "**Qué:** formulario con cuentas filtradas por workspace y validación de saldo disponible.
**Criterios:** advertencia de sobregiro configurable; tests de RTL.
**Ref:** spec §5.3"
- **S4 (Jira KAN-77, E2-H6.S4 · UI de ajuste de saldo con justificación):** "**Qué:** modal con saldo actual, saldo objetivo y motivo.
**Criterios:** muestra previsualización del impacto; tests de RTL.
**Ref:** spec §5.2"
- **S5 (Jira KAN-82, E2-H7.S4 · UI de administración de categorías):** "**Qué:** árbol de categorías con alta de subcategoría y activación/desactivación.
**Criterios:** previene duplicados visibles; tests de RTL.
**Ref:** spec §5.4"
- **S6 (Jira KAN-87, E2-H8.S4 · UI de borradores y publicación):** "**Qué:** lista de borradores con edición y acción de publicar.
**Criterios:** confirmación explícita antes de publicar; tests de RTL.
**Ref:** spec §5.3"
- **S7 (Jira KAN-92, E2-H9.S4 · UI de reversión con motivo):** "**Qué:** acción en el detalle con confirmación y campo de motivo.
**Criterios:** marca visual de revertida en el historial; tests de RTL.
**Ref:** spec §5.3"
- **S8 (Jira KAN-97, E2-H10.S4 · UI de historial con filtros y paginación):** "**Qué:** tabla con filtros, orden, paginación y estados vacío/carga/error.
**Criterios:** filtros reflejados en la URL; tests de RTL.
**Ref:** spec §5.3"
- **S9 (copy del diseño `design/financeos/05-movimientos.html`):** títulos "Movimientos", botón "Nuevo movimiento"; chips de filtros: "Buscar", "Tipo" con "Todos los tipos", "Ingreso", "Gasto", "Transferencia", "Ajuste"; "Cuenta" con "Todas las cuentas"; "Categoría" con "Todas las categorías"; "Desde", "Hasta", "Limpiar filtros"; tabla con columnas "Fecha", "Descripción", "Categoría", "Cuenta", "Estado", "Monto"; vacío "Ningún movimiento coincide" / "Los filtros activos no devuelven resultados en noviembre. Ajusta el rango de fechas o empieza de nuevo."; paginación "Anterior"/"Siguiente"; detalle "Detalle del movimiento"; formulario "Nuevo movimiento" con pestañas "Ingreso", "Gasto", "Transferencia", "Ajuste" y campos "Cuenta", "Cuenta de origen", "Cuenta destino", "Categoría", "Motivo", "Monto", "Fecha", "Nota", botones "Cancelar", "Guardar movimiento"; ayudas: "Un ingreso suma al saldo de la cuenta elegida y se registra en Salario o Freelance.", "Un gasto resta del saldo de la cuenta de origen y consume el presupuesto de la categoría elegida.", "Una transferencia genera un asiento débito en el destino y un crédito en el origen: no cambia los totales de ingreso ni de gasto.", "Un ajuste corrige un descuadre sin tocar ingresos ni gastos. Acepta signo menos (−) para reducciones.", "El monto debe ser distinto de cero y admite separadores de miles; en gasto e ingreso se escribe en positivo. En una transferencia, origen y destino no pueden coincidir."; reversión: título "Revertir movimiento", aviso "Se crea el asiento inverso y el original queda marcado como revertido. No se borra nada del libro.", botones "Cancelar", "Revertir movimiento"; estados "Cargando", "Error", "Reintentar"; estado de fila "Conciliado" y marca "Revertida".
- **S10 (ruta y convenciones):** `/dashboard/movimientos` (`app/dashboard/movimientos/page.tsx`) bajo el layout existente (`RouteGuard` + `AppShell`); el sidebar ya enlaza esa ruta y el header toma el título "Movimientos". Slice vertical en `src/features/movements/` (services, hooks, utils, components); TanStack Query con `queryKey` propia e invalidación tras mutar; valibot + React Hook Form; errores del backend mapeados a mensajes en español; UI con los componentes del sistema ya existentes (`Button`, `Panel`, `Select`, `ComboBox`, `TextField`, `Badge`, `Money`/`formatCop`, `showToast`); pruebas vitest + RTL + MSW junto al código; sin dependencias nuevas. Categorías en `/dashboard/movimientos/categorias`.
- **S11 (API backend, contrato):** prefijo `/api/v1`, cookie de sesión HttpOnly (`fos_session`; el proxy same-origin de Next la hace first-party, igual que en `accounts`). Envoltura éxito `{ status:"success", data, message }`; error `{ status:"error", data:null, message, errors:{ code, fields: Record<string,string[]>|null } }`. `TransactionView`: `id, workspaceId, type, status, accountId, destinationAccountId|null, categoryId|null, amount (int unidades menores), currency, occurredAt (ISO), postedAt|null, description, notes|null, reason|null, installments|null, idempotencyKey|null, reversalOfId|null, replacedById|null, reversedAt|null, tags:string[], journalEntries:[{id,ledgerAccountId,debit,credit,currency}], createdAt, updatedAt`. Tipos: `INCOME|EXPENSE|TRANSFER|ADJUSTMENT|CREDIT_CARD_PURCHASE|CREDIT_CARD_PAYMENT|DEBT_PAYMENT|GOAL_ALLOCATION|REVERSAL`; estados: `DRAFT|POSTED`.
  - `GET /api/v1/transactions` query `from?, to? (ISO), type?, accountId?, categoryId?, status?, search? (1-120), sortBy? occurredAt|amount (def occurredAt), sortDir? asc|desc (def desc), limit? 1-100 (def 20), cursor?` → `200 data:{ items: Transaction[], nextCursor: string|null }`.
  - `GET /api/v1/transactions/:id` → `200 data: Transaction`; desconocido → 404 `TRANSACTION_NOT_FOUND`.
  - `POST /api/v1/transactions` cuerpo `{ type: INCOME|EXPENSE|TRANSFER, status?: DRAFT|POSTED (def POSTED), accountId, destinationAccountId?, categoryId?, amount (entero positivo unidades menores), occurredAt (ISO), description (1-240), notes?, tags?: string[], idempotencyKey? }` → `201 data: Transaction`. Errores: 400 `SAME_ACCOUNT_TRANSFER`, `CATEGORY_TYPE_MISMATCH`, `CURRENCY_MISMATCH`, `INVALID_ACCOUNT_CONFIG`, `INVALID_MONEY_AMOUNT`, `VALIDATION_ERROR`; 403 `ACCOUNT_FORBIDDEN`; 404 `CATEGORY_NOT_FOUND`; 409 `ACCOUNT_INACTIVE`, `CATEGORY_INACTIVE`.
  - `PATCH /api/v1/transactions/:id` (solo borradores) cuerpo parcial `{ accountId?, destinationAccountId?, categoryId?, amount?, occurredAt?, description?, notes?, tags? }` → `200 data: Transaction`; 409 `TRANSACTION_IMMUTABLE`.
  - `DELETE /api/v1/transactions/:id` descartar borrador → `204` sin cuerpo; 409 `TRANSACTION_IMMUTABLE`.
  - `POST /api/v1/transactions/:id/publish` sin cuerpo → `200 data: Transaction`; 409 `INVALID_TRANSACTION_TRANSITION`.
  - `POST /api/v1/transactions/:id/reverse` cuerpo `{ reason (2-240), idempotencyKey? }` → `200 data:{ reversal: Transaction, replacement: Transaction|null }`; 409 `TRANSACTION_ALREADY_REVERSED`, `INVALID_TRANSACTION_TRANSITION`.
  - `POST /api/v1/accounts/:id/adjust` cuerpo `{ targetBalance (int, puede ser negativo/cero), reason (2-240), occurredAt?, idempotencyKey? }` → `200 data: Transaction` (tipo `ADJUSTMENT`); 400 `ZERO_ADJUSTMENT_DELTA`.
  - `GET /api/v1/categories` query `type? INCOME|EXPENSE, includeInactive? 'true'|'false'` → `200 data:{ items: Category[], tree: CategoryTreeNode[] }`; `Category = { id, workspaceId, parentId|null, ledgerAccountId, name, type: INCOME|EXPENSE, isSystem, isActive, createdAt, updatedAt }`; `CategoryTreeNode = Category & { children: CategoryTreeNode[] }`.
  - `POST /api/v1/categories` cuerpo `{ name (2-80), type: INCOME|EXPENSE, parentId?: uuid|null }` → `201 data: Category`; 409 `CATEGORY_NAME_TAKEN`; 400 `CATEGORY_TYPE_MISMATCH`; 404 padre inexistente.
  - `PATCH /api/v1/categories/:id` cuerpo parcial `{ name?, parentId?, isActive? }` → `200 data: Category`; 404 `CATEGORY_NOT_FOUND`; 400 `CATEGORY_CYCLE_DETECTED`, `CATEGORY_TYPE_MISMATCH`; 409 `CATEGORY_NAME_TAKEN`.
  - Nota: las transacciones solo traen IDs de cuenta y categoría; las etiquetas legibles se resuelven en cliente con `useAccounts` y `useCategories`.
- **S12 (contratos internos del slice `src/features/movements/`):**
  - `utils/types.ts`: `TransactionType`, `TransactionStatus`, `Transaction`, `TransactionListParams`, `TransactionListData = { items; nextCursor }`, `CreateTransactionPayload`, `UpdateDraftPayload`, `ReverseTransactionPayload`, `ReverseTransactionData = { reversal; replacement }`, `AdjustBalancePayload`, `Category`, `CategoryTreeNode`, `CategoryListParams`, `CategoryListData`, `CreateCategoryPayload`, `UpdateCategoryPayload`, `TransactionApiError = { fieldErrors: Record<string,string>; message?: string }`.
  - `utils/constants.ts`: mapas de etiquetas (`TRANSACTION_TYPE_LABELS`, `TRANSACTION_STATUS_LABELS`), opciones (`TRANSACTION_TYPE_OPTIONS`, `TRANSACTION_STATUS_OPTIONS`), `FIELD_ALIASES` y valores por defecto de formulario.
  - `services/transaction-service.ts`: `TRANSACTIONS_ENDPOINT="/api/v1/transactions"`, `listTransactions`, `getTransaction`, `createTransaction`, `updateDraftTransaction`, `discardDraftTransaction`, `publishTransaction`, `reverseTransaction`, `adjustAccountBalance` (usa `httpClient` de `@/src/services/http/client` y devuelve `data.data`). `services/category-service.ts`: `CATEGORIES_ENDPOINT="/api/v1/categories"`, `listCategories`, `createCategory`, `updateCategory`.
  - `hooks/`: `TRANSACTIONS_QUERY_KEY=["transactions"]`, `transactionsListQueryKey(params)`, `transactionDetailQueryKey(id)`, `useTransactions(params)`, `useTransaction(id)`, `useCreateTransaction()`, `useUpdateDraftTransaction()`, `useDiscardDraftTransaction()`, `usePublishTransaction()`, `useReverseTransaction()`, `useAdjustBalance()`; `CATEGORIES_QUERY_KEY=["categories"]`, `categoriesListQueryKey(params)`, `useCategories(params)`, `useCreateCategory()`, `useUpdateCategory()`. Las mutaciones invalidan `TRANSACTIONS_QUERY_KEY`, `ACCOUNTS_QUERY_KEY` y `CATEGORIES_QUERY_KEY` según corresponda; `utils/transaction-api-errors.ts` expone `toTransactionApiError(error)`.
  - Componentes exportados (props mínimas, sin contexto implícito): `MovementFormDialog({ open, onOpenChange, defaultType?, draft?, onSaved? })` en `components/movement-form-dialog.tsx`; `MovementDetailDialog({ transactionId, open, onOpenChange, onChanged? })` en `components/movement-detail-dialog.tsx`; `DraftsPanel({ onEdit, onChanged? })` en `components/drafts-panel.tsx`; `MovementsTable`, `MovementsFilters`, `MovementsEmptyState` en `components/`; `CategoryTree` y `CategoryForm` en `components/`; vistas `src/view/movements-view.tsx` y `src/view/categories-view.tsx` (export default, client). `src/components/layout/nav-items.ts` no cambia.

## Tasks

- T1 · S10, S11, S12 · Data layer de movimientos y categorías (`src/features/movements/{services,hooks,utils}`) con pruebas MSW · commit `a8dca29`
- T2 · S7, S8, S9, S12 · Vista `/dashboard/movimientos`: historial con filtros en URL, orden, paginación por cursor, estados vacío/carga/error · commit `bb81190`
- T3 · S1, S2, S3, S4, S9, S12 · Formularios de alta en diálogo: ingreso, gasto (selector jerárquico y frecuentes), transferencia (saldo disponible y aviso de sobregiro), ajuste de saldo (saldo actual, objetivo, motivo y previsualización) · commit `6ed9ac5`
- T4 · S6, S9, S12 · Borradores: panel con lista, edición y publicación con confirmación explícita · commit `7133f86`
- T5 · S7, S9, S12 · Detalle y reversión con motivo y confirmación; marca "Revertida" en el historial · commit `a679e88`
- T6 · S5, S9, S12 · Administración de categorías (`/dashboard/movimientos/categorias`): árbol, alta de subcategoría, activación/desactivación, duplicados · commit `68c1e96`
- T7 · S1-S12 · Verificación completa (lint, typecheck, test, build), commits por tarea y sincronización Jira

## File ownership (para escritores paralelos)

- T1: `src/features/movements/{services,hooks,utils}/**`
- T3: `src/features/movements/components/movement-form*`
- T4: `src/features/movements/components/drafts-panel*`
- T5: `src/features/movements/components/movement-detail*`, `src/features/movements/components/reverse-movement*`
- T6: `src/features/movements/components/category-*`, `src/view/categories-view.tsx`, `app/dashboard/movimientos/categorias/page.tsx`
- T2: `src/features/movements/components/movements-*`, `src/view/movements-view.tsx`, `app/dashboard/movimientos/page.tsx`

## Log

- L1 (petición original): "Consulta el mcp de jira e implementa todo lo relacionado con el frontend para la feature de movimientos"
- L2 (evidencia Jira): subtareas UI en To Do bajo E2 (epic KAN-4): KAN-62 (H3 ingreso), KAN-67 (H4 gasto), KAN-72 (H5 transferencia), KAN-77 (H6 ajuste), KAN-82 (H7 categorías), KAN-87 (H8 borradores/publicación), KAN-92 (H9 reversión), KAN-97 (H10 historial). Backend correspondiente (S1/S2/S3) en Done. KAN-107 (H12 tarjeta de crédito) queda fuera: es UI de tarjeta/cuenta, no de movimientos.
- L3 (T1 completada): data layer en `src/features/movements/{utils,services,hooks}` — 19 archivos / 133 pruebas; lint 0 errores, typecheck limpio. Commit `a8dca29`.
- L4 (T2-T6 completadas): componentes y vistas de movimientos — `MovementFormDialog` (ingreso/gasto/transferencia/ajuste, 11 pruebas), `DraftsPanel` (7), `MovementDetailDialog` + `ReverseMovementDialog` (11), administración de categorías (8) y vista `/dashboard/movimientos` con filtros en URL, orden, paginación por cursor y estados (14). Commits `6ed9ac5`, `7133f86`, `a679e88`, `68c1e96`, `bb81190`. El commit de T5 falló primero por un error no controlado de `react-aria` (su región aria-live se crea con un `setTimeout(100 ms)` que puede dispararse con jsdom ya cerrado); se corrigió en `src/test/setup.ts` (commit `38a14ed`) y se confirmó con dos corridas completas verdes.
- L5 (T7): verificación completa en verde — `bun run verify` (lint 0 errores, typecheck limpio, 420 pruebas en 66 archivos, build con `/dashboard/movimientos` y `/dashboard/movimientos/categorias` prerenderizadas). Subtareas Jira KAN-62, KAN-67, KAN-72, KAN-77, KAN-82, KAN-87, KAN-92 y KAN-97 comentadas y movidas a Done.
- L6 (revisión nativa, RDD activo): el candidato completo de la rama (65 archivos / ~11k líneas) no cabe en el presupuesto de lentes (`lens_context_budget_exceeded`, linaje `review-29c4d3fa1e0f9b39`, sin autoridad creada); el humano eligió revisar por work-unit con `committedOnly` sobre `HEAD~1`.
  - T3 (`6ed9ac5` → `0cad54f`, linaje `review-1ae4d5e850f83974`, lentes risk/resilience/reliability): 3 hallazgos severos corregidos y validados — R1-001/R3-001 (la fecha del borrador de ajuste no se enviaba en el PATCH) y R4-001 (el diálogo se cerraba con Escape/fondo durante la mutación); aprobado y ratificado. Corrección llevada a la rama como `a0be3b5`. Advertencias no bloqueantes: R3-002 (cambiar INCOME/EXPENSE conserva categoryId), R4-002 (fallos de carga del catálogo se degradan a lista vacía), R4-003 (error de campo `type` sin control visible).
  - T1 (`a8dca29` → `aad0a8d`, linaje `review-e4d48e66abf2d58a`, lentes risk/resilience/reliability): hallazgo R3-001 corregido y validado — `toUpdateDraftPayload` ahora envía `notes: null` y `tags: []` para poder limpiar notas y etiquetas; aprobado y ratificado. Corrección llevada a la rama como `c128717`. Advertencia no bloqueante: R4-001 (el alta no genera `idempotencyKey`).
  - Pendientes de revisión nativa: `38a14ed` (fix del arnés de test), `7133f86` (T4 borradores), `a679e88` (T5 detalle/reversión), `68c1e96` (T6 categorías), `bb81190` (T2 historial), `f83c355` (docs) y los commits de fix `a0be3b5`/`c128717`.
