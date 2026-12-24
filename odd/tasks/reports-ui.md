# Reportes y exportaciones (E5 completa)

Frontend de la épica E5 · Reportes y exportaciones en `finance-os` (backend ya implementado). Comparte el filtro global de periodo con analítica (`src/features/analytics/period`).

## Specs

- **S1 (endpoints, permiso `reports:export`):** todos bajo `/api/v1/reports`:
  - `GET /reports/catalog` → `{limits{maxRows,maxRangeDays,retentionDays,presignedUrlTtlSeconds}, reports: ReportCatalogEntry[]}`.
  - `POST /reports/preview` con `{reportType, filters?}` → `ReportPreviewView {reportType, title, period{from,to,fromLocalDate,toLocalDate,label}|null, asOf, year, appliedFilters[], rowCount, maxRows, exceedsLimit, limitMessage, totalsByCurrency[], sections[{key,title,rowCount,columns,sampleRows(< =10)}]}`.
  - `POST /reports/export` con `{reportType, format: 'XLSX'|'PDF', filters?}` (201) → `ReportExportCreatedView`: `id, reportType, format, status, filename, contentType, sizeBytes, rowCount, filters, summary, periodFrom, periodTo, year, regeneratedFromId, createdBy{id,displayName,email}|null, expiresAt, createdAt, canDownload, canRegenerate, downloadUrl, downloadUrlExpiresAt`. La respuesta es JSON con URL prefirmada, no binaria.
  - `POST /reports/annual/export` con `{year: 1970..2200, format, currency?}` (201) → mismo `ReportExportCreatedView` (delega en `ANNUAL_CONSOLIDATED`).
  - `GET /reports/exports?reportType&format&status&limit&offset` → `{total, limit, offset, items: ReportExportItemView[]}`; `GET /reports/exports/:id/download` → `{exportId, filename, contentType, sizeBytes, downloadUrl, downloadUrlExpiresAt}`; `POST /reports/exports/:id/regenerate` (201).
- **S2 (catálogo de 8 tipos, todos en XLSX y PDF):** `TRANSACTIONS` (filtros: preset,from,to,currency,accountIds,categoryIds,transactionTypes; requiere periodo), `INCOME_EXPENSES` (preset,from,to,currency,accountIds,categoryIds; periodo), `BALANCES` (asOf,currency,accountIds,includeInactive; sin periodo), `FINANCIAL_SUMMARY` (preset,from,to,currency; periodo), `DEBTS` (from,to,currency,debtId,debtStatus; sin periodo obligatorio), `DEBT_AMORTIZATION` (debtId,currency,debtStatus), `SAVINGS_GOALS` (from,to,currency,goalStatus), `ANNUAL_CONSOLIDATED` (year,currency; requiere año). Los filtros ofrecidos se derivan de la entrada del catálogo (`allowedFilters`) y de los límites que devuelve `GET /reports/catalog`.
- **S3 (filtros del catálogo, KAN-213/216):** la UI permite elegir el tipo de reporte y filtrar por fechas (periodo global o rango `CUSTOM`), cuentas, categorías, tipos de transacción, moneda, y los filtros específicos del tipo (`asOf`, `includeInactive`, `debtId`, `debtStatus`, `goalStatus`, `year`). Solo se envían los filtros admitidos por el reporte seleccionado.
- **S4 (vista previa antes de exportar):** al seleccionar tipo y filtros, la UI llama `POST /reports/preview` y muestra título, periodo/fecha/año, filtros aplicados, totales por moneda y secciones con filas de muestra; si `exceedsLimit` es verdadero muestra `limitMessage` y deshabilita la exportación. La vista previa y el archivo usan el mismo dataset del servidor (los filtros aplicados se reflejan en el archivo generado).
- **S5 (descarga XLSX y PDF, KAN-203/207/208/212):** botones «Exportar Excel» y «Exportar PDF» que llaman `POST /reports/export` y abren `downloadUrl` en una pestaña nueva solo si es `http(s)` (`window.open(..., "_blank", "noopener,noreferrer")`); muestran el nombre de archivo, formato y tamaño, y errores en español sin cerrar la vista. Nunca se usa una URL distinta de la devuelta por el backend.
- **S6 (reporte anual consolidado, KAN-218/222):** sección propia para elegir el año calendario (numérico, no futuro) y el formato (XLSX/PDF) usando `POST /reports/annual/export`; el nombre del archivo identifica el año; los totales coinciden con el resto de reportes porque el backend reutiliza el mismo dataset.
- **S7 (errores):** `REPORT_NOT_FOUND` 404, `REPORT_EXPORT_NOT_FOUND` 404, `REPORT_EXPORT_EXPIRED` 410, `REPORT_INVALID_FILTERS` 422, `REPORT_RANGE_LIMIT_EXCEEDED` 422, `REPORT_ROW_LIMIT_EXCEEDED` 422, `REPORT_FUTURE_YEAR_NOT_ALLOWED` 422, `OBJECT_STORAGE_NOT_CONFIGURED` 503, `VALIDATION_ERROR` 400, más 401/403/429; mensajes en español por código con fallback propio.
- **S8 (ruta y convenciones):** ruta `app/dashboard/reportes/page.tsx` con vista `src/view/reports-view.tsx`; capa de datos en `src/features/reports/{utils,services,hooks,components}`; filtro de periodo compartido (`src/features/analytics/period`); HeroUI para todos los controles (consultar MCP `heroui-react` antes de crear componentes); TanStack Query con claves propias; pruebas vitest + RTL + MSW colocadas; textos en español y artefactos técnicos en inglés; sin dependencias nuevas.

## Tasks

- T1 · S1, S2, S3, S7 · Capa de datos de reportes: tipos, catálogo y filtros, reglas de error, servicios y hooks con pruebas MSW · commit `04bce76`
- T2 · S2, S3, S4, S5, S7, S8 · Vista `/dashboard/reportes`: catálogo con filtros, vista previa con totales y secciones, exportación Excel/PDF con descarga por URL prefirmada y estados · commit `95e6bb0`
- T3 · S6 · Sección del reporte anual consolidado: selección de año y formato, descarga y estados · commit `95e6bb0`
- T4 · S1–S8 · Verificación completa, Jira, README y Engram · commit pendiente

## Log

- L1 (petición original): "Vamos con la siguiente feature con son las Analiticas, revisa el jira e implementa todas las tareas y subtareas, comenta y cierra jira para todas aquellas que esten relacionadas al frontend"
- L2 (decisión del humano): alcance = E4 sin la UI del asistente + E5 completa; instalar Recharts.
- L3 (evidencia Jira): épica E5 (KAN-7): historias KAN-203 (H1), KAN-208 (H2), KAN-213 (H3), KAN-218 (H4); subtareas frontend pendientes: KAN-207 (UI descarga Excel), KAN-212 (UI descarga PDF), KAN-216 (UI catálogo con filtros), KAN-222 (UI selección de año y descarga). Todo el backend en Done.
- L4 (evidencia backend): `reports.controller.ts` expone catálogo, preview, export, annual/export, exports (listar, download, regenerate); la exportación devuelve URL prefirmada en JSON; límites por entorno (50000 filas, 366 días, 90 días de retención, 600 s de URL). Diseño de referencia en `design/financeos/11-reportes.html` y `design.json`.
- L5 (implementación y verificación): T1 `04bce76`; T2+T3 `95e6bb0`. `bun run verify` en verde: lint, typecheck, 154 archivos / 959 pruebas, build con `/dashboard/reportes` prerenderizada. Jira: subtareas KAN-207, KAN-212, KAN-216 y KAN-222 en Done; historias KAN-203, KAN-208, KAN-213 y KAN-218 en Done. Cobertura S1–S8 sin huecos.
