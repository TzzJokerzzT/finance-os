# FinanceOS — diseño de la aplicación (artboards)

Artefacto de diseño, no de producto. Deriva de `financesOs-Design.md` y de los módulos de `financesOS.md`. Destino de los artboards: `design/<slug>/`; nunca se toca código de producto en esta tarea.

## Specs

**S1 · Contrato visual.** Todo artboard es un HTML autocontenido (CSS y JS en línea, SVG en línea, sin URLs externas, sin fuentes remotas; familia `ui-sans-serif, -apple-system, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif`). Usa exclusivamente los tokens de `design/system.md` y replica el shell de `design/financeos/02-dashboard.html`: sidebar de 248 px con marca y navegación, topbar de 64 px, contenido con padding 28 px, radio 12 en paneles y 8 en controles. Ninguna superficie de contenido lleva sombra.

**S2 · Prohibiciones.** Nada de gradientes, glassmorphism, tarjetas anidadas, sombras suaves repetidas, etiquetas en mayúsculas espaciadas, emojis, iconos decorativos, controles que no hacen nada, lorem ipsum ni datos inventados en producción.

**S3 · Cifras y formato.** Importes en COP con `es-CO`: `$4.250.000`, entero sin decimales; signo menos `−` (U+2212); delta positivo con `+`. Todo valor monetario lleva `font-variant-numeric: tabular-nums`.

**S4 · Estados obligatorios.** En cada pantalla debe existir al menos un caso de: estado vacío con acción, estado de error con causa y salida, y estado de carga (skeleton). Los estados de dinero nunca se comunican solo con color: llevan texto, badge o icono con nombre accesible.

**S5 · Accesibilidad.** Landmarks semánticos (`header`, `nav`, `main`), `aria-label` en botones de solo icono, foco visible con `outline: 2px solid var(--accent)` y offset 2 px, contraste AA, `prefers-reduced-motion` desactiva transiciones, tablas con `th scope="col"`.

**S6 · Interacción real.** Lo que parece interactivo funciona: toggle de tema (persistido en `localStorage` como `financeos-theme`), filtros y selectores que cambian contenido visible, diálogos abiertos por su botón y cerrados con Escape o clic en el fondo. Nada de maniquíes.

**S7 · Pantallas requeridas (brief §8).** Cuentas: tarjetas de cuenta, tipo, institución, saldos, historial, diálogo de alta, formulario de edición, estado vacío. Movimientos: tabla, filtros, búsqueda, rango de fechas, categoría, cuenta, tipo, paginación, panel de detalle, diálogo de alta, distinción clara de ingreso/gasto/transferencia/ajuste. Presupuestos: resumen mensual, presupuestos por categoría, progreso, gastado vs asignado, estados de alerta, formulario, comparación histórica. Deudas: deuda total, tarjetas resumen, detalle, capital vs interés, historial de pagos, tabla de amortización, próximos pagos, diálogo de pago, simulador de abono extra. Metas: tarjetas, monto objetivo, acumulado, progreso, fecha objetivo, aporte mensual sugerido, diálogo de alta, historial de aportes. Analítica: selector de periodo, ingresos y gastos, flujo de caja, distribución por categoría, tendencias mensuales, comparaciones anuales, evolución del patrimonio, evolución de deuda, desempeño de ahorro; gráficas con leyenda, tooltip, ejes y descripción accesible. Consultas: historial de chat, preguntas sugeridas, compositor, estado de carga, respuestas estructuradas, gráficas embebidas, tarjetas de resumen, contexto de periodo; debe distinguirse visualmente el resultado calculado de la explicación generada. Reportes: selector de reporte, filtros de fecha, cuenta y categoría, selector de formato, previsualización, descarga e historial de exportaciones. Ajustes: perfil, moneda, zona horaria, tema, notificaciones, seguridad y preferencias del workspace.

**S8 · Librería de componentes (brief §9).** Un tablero que muestre con estados reales: AppShell, Sidebar, Topbar, MobileNavigation, PageContainer, PageHeader; FinancialMetricCard, BalanceDisplay, AccountCard, TransactionRow, TransactionTable, CategoryBadge, BudgetProgress, DebtSummaryCard, AmortizationTable, SavingsGoalCard, FinancialAlert; CashFlowChart, IncomeExpenseChart, CategoryDonutChart, NetWorthChart, SavingsProgressChart, MonthlyComparisonChart; TransactionForm, AccountForm, BudgetForm, DebtForm, SavingsGoalForm, RecurringRuleForm; DataTable, DateRangePicker, SearchInput, FilterPopover, ConfirmationDialog, EmptyState, LoadingSkeleton, ErrorState, Toast, DropdownMenu. Cada componente indica su nombre y sus estados.

## Datos compartidos (usar exactamente estos)

- Usuaria: **Alejandra Ríos**, workspace **Finanzas personales**, moneda base **COP**, zona **America/Bogota**. Hoy es **28 de noviembre de 2026**.
- Patrimonio neto `$48.250.000` (+2,4 % vs 31 de octubre). Disponible `$12.480.000`. Ingresos del mes `$9.310.000`. Gastos del mes `$6.870.000`. Flujo neto `+$2.440.000`. Deuda pendiente `$8.900.000`. Ahorro acumulado `$14.600.000`.
- Cuentas: Bancolombia · Ahorros 4821 `$8.940.000`; Davivienda · Ahorros `$2.180.000`; Nequi · Billetera `$620.000`; Efectivo `$740.000`; Visa Bogotá · 7712 `−$2.410.000` deuda con cupo `$6.000.000`; Fondo viaje `$8.400.000`.
- Presupuestos de noviembre: Vivienda `$1.850.000 / $2.000.000` (93 %, alerta), Alimentación `$1.240.000 / $1.600.000` (78 %), Transporte `$380.000 / $500.000` (76 %), Ocio `$410.000 / $350.000` (117 %, excedido), Obligaciones `$886.000 / $900.000` (98 %, alerta).
- Deudas: Crédito libre inversión · Bancolombia, capital inicial `$18.000.000`, saldo `$6.490.000`, tasa 19,4 % efectiva anual, cuota `$684.000`, cuota 18 de 36, próximo pago 10 dic 2026. Visa Bogotá · cuota 1 de 12 de `$412.900`, saldo `$2.410.000`, próximo pago 5 dic 2026.
- Metas: Viaje a Japón `$8.400.000 / $14.000.000` (60 %), fecha jul 2027, aporte sugerido `$1.100.000/mes`. Fondo de emergencia `$6.200.000 / $18.000.000` (34 %), fecha dic 2027, aporte sugerido `$980.000/mes`.
- Movimientos recientes: Nómina noviembre `+$7.450.000` (Salario, Bancolombia); Arriendo apartamento `−$1.850.000` (Vivienda); Éxito Chapinero `−$213.400` (Alimentación, Visa); Aporte meta Viaje a Japón `−$1.200.000` (Transferencia, Davivienda → Fondo viaje); Uber aeropuerto `−$18.900` (Transporte, Nequi, por confirmar); Enel energía `−$186.300` (Servicios, Davivienda); Rappi `−$64.700` (Alimentación, Visa); Gimnasio Bodytech `−$149.000` (Ocio, Visa).
- Categorías: Salario, Freelance, Vivienda, Alimentación, Transporte, Servicios, Salud, Ocio, Obligaciones financieras, Educación, Compras.
- Preguntas sugeridas para Consultas: «¿Cuánto gasté el mes pasado?», «¿Cuál es mi categoría de mayor gasto?», «¿Cuánto ahorré este año?», «¿Puedo permitirme un gasto de $1.500.000?», «¿Cuánto debo en total?».

## Tasks

- **T1** · `04-cuentas.html` — pantalla de Cuentas (S7) con detalle de cuenta y diálogo de alta en el mismo tablero.
- **T2** · `05-movimientos.html` — pantalla de Movimientos (S7) con tabla filtrable, panel de detalle y diálogo de alta.
- **T3** · `06-presupuestos.html` — Presupuestos (S7) con comparación histórica y formulario.
- **T4** · `07-deudas.html` — Deudas y créditos (S7) con amortización, pago y simulador.
- **T5** · `08-metas.html` — Metas de ahorro (S7) con aportes.
- **T6** · `09-analitica.html` — Analítica (S7) con todas las gráficas.
- **T7** · `10-consultas.html` — Consultas en lenguaje natural (S7).
- **T8** · `11-reportes.html` — Reportes y exportaciones (S7).
- **T9** · `12-ajustes.html` — Ajustes (S7).
- **T10** · `13-components.html` — librería de componentes (S8).
- **T11** · Implementar `01-design-system.html` en el stack real: tokens de `design/system.md` en `app/globals.css`, componentes sobre HeroUI v3 en `src/components/ui`, ruta `/design-system`. **Hecho** (verificado el 2026-12-02: `tsc` 0, `biome` sin errores nuevos, contraste AA medido, 0 frames claros en el primer pintado, `/` y `/design-system` en 200).
- **T12** · Pantallas de autenticación: artboards `14-login.html` y `15-register.html` más su implementación en `app/login`, `app/register`, `src/view/login-view.tsx`, `src/view/register-view.tsx` y `src/features/auth/{login,register}/`, con el shell de dos columnas y validación propia (sin dependencias nuevas). **Hecho** (`tsc` 0, `bun test src/features/auth` 24 pass, `/login`, `/register`, `/` y `/design-system` en 200, capturas a 1440 y 390 en ambos temas).

Cada task entrega un archivo, 1440 px de ancho (móvil solo si la task lo pide), alto según contenido, y deja el manifest `design/financeos/design.json` fuera de su alcance: lo actualiza el padre.

## Log

**L1** (usuario, verbatim): «Usa las skill de diseño para que cree un diseño elegante y no un diseño ia @.././financesOs-Design.md ahora conectate al mcp de openpencil y crea todo el system design y diseño del proyecto»

**L2** (usuario, verbatim): «Ya tengo abierto openpencil»

**L3** (usuario, verbatim): «Continua»

**L4** (decisión del padre): OpenPencil responde `OpenPencil app is not connected` a toda operación, así que el diseño se entrega como artboards HTML en `design/financeos/` y se replicará en OpenPencil (variables, componentes, páginas) cuando el puente esté disponible.

**L5** (ejecución): `design/financeos/` contiene los 13 tableros de T1–T10 más `01-design-system.html`, `02-dashboard.html` y `03-dashboard-mobile.html`: sistema de diseño, panel escritorio, panel móvil, Cuentas, Movimientos, Presupuestos, Deudas, Metas, Analítica, Consultas, Reportes, Ajustes y la librería de 39 componentes. Tokens en `design/system.md`.

**L6** (OpenPencil sincronizado): el usuario reportó que la reconstrucción nativa estaba desfasada. Se extrajo la geometría real de los 13 artboards con Chrome headless (getBoundingClientRect + SVG paths) y se generaron 13 páginas en OpenPencil: en el origen queda la **captura real de cada artboard** como capa de referencia pixel-exacta, y a su lado el **vector nativo** editable (aprox. 3.000 nodos) como wireframe. Límite del MCP: `delete_node`, `node_move`, `node_resize` y `page_bounds` están en el inventario pero la app responde `Unknown tool`, así que los intentos anteriores quedan aparcados fuera del lienzo.

**L7** (implementación en código, pausada): el handoff de `01-design-system.html` quedó en `in_progress`; la prioridad pasó a sincronizar OpenPencil. Pendiente: tokens de `design/system.md` en `app/globals.css` y componentes base en `src/components/ui`.

**L8** (usuario, verbatim): «Implementa el system design del proyecto y apoyate en el mcp de heroui para la construcción del mismo» — retoma T11; HeroUI MCP es fuente de verdad para la API de componentes.

**L9** (cierre de T11): implementado en `app/globals.css` (tokens completo en oscuro/claro/sistema + `@theme`/`@theme inline` + puente a HeroUI v3), `app/layout.tsx` (Inter, `lang="es"`, script de tema bloqueante), `src/lib/theme/`, `src/components/ui/` y `app/design-system/page.tsx`. API de HeroUI consultada por el MCP (`list_components`, `get_theme_variables`, docs de Button/TextField/ProgressBar/Spinner/Surface). La verificación independiente encontró dos blockers reales, ambos corregidos: `--color-info` sin mapear en `@theme inline` (badge «Programado» sin color) y destello de ~95 ms por usar `next/script beforeInteractive` en lugar de un `<script>` en línea bloqueante. Ajustes de accesibilidad derivados del spec: `--accent-on` claro a `#04231B` (el blanco da 2,54:1) y semántica clara a pasos 700/800 (`#047857`/`#92400E`/`#B91C1C`/`#1D4ED8`), `--text-3` claro a `#5F6E82`; `design/system.md` actualizado con la tabla de contraste medida. **Pendiente declarado**: los 13 artboards HTML de `design/financeos/` siguen con los valores anteriores de semántica y `--text-3` en tema claro, y la colección de variables de OpenPencil no refleja estos pasos.

**L13** (cierre de T12 y reconciliación canvas↔app): el escritor de código se autoalineó al canvas al verlo aparecer (copy, placeholders, «Mínimo 10 caracteres», medidor débil/aceptable/fuerte, «Acepta los términos para continuar»). De las cuatro divergencias que reportó el escritor de diseño: ancho editorial corregido a `46ch`/`22ch`/`38ch`, motivo de deshabilitado implementado, tamaños del pie alineados a 14 px (`text-body`) por el padre, y **queda declarado** que la casilla de términos no lleva enlace porque no existe página legal ni ruta `/terminos`: no se crea un enlace roto. También se alineó `--accent-on` a `#04231B` en los 16 artboards. Huecos AA pendientes, ambos de tokens míos en `design/system.md`: `--text-3` oscuro (3,57:1 sobre `--surface-1`) y el relleno `--accent` claro contra `--app` (2,36:1 como límite de control).

**L11** (artboards alineados): los 13 artboards de `design/financeos/` más `design/system.html` actualizados en su **bloque de tema claro** a la semántica AA del código (`--success #047857`, `--warning #92400E`, `--danger #B91C1C`, `--info #1D4ED8`, `--text-3 #5F6E82`). Verificado por script comparando bloque oscuro contra claro en los 14 archivos: 14/14 correctos, oscuro intacto (`#10B981`, `#EF4444`, `#64748B`). El canvas y el código ya no se contradicen.

**L12** (usuario, verbatim): «Falto por implementar el diseño del login y register» — el brief §8 no incluía pantallas de acceso, así que no existía artboard: se diseñan e implementan en el mismo movimiento. Hallazgo previo: `app/register/page.tsx` ya existía como esqueleto de 5 líneas con un formulario de prueba de 14 líneas, y `login` no existía; se respeta la convención `app/<ruta>` → `src/view/<ruta>-view` → `src/features/auth/<feature>/`. Decisión: T12 sin dependencias nuevas (no hay `zod` ni `react-hook-form` instalados), validación propia pura en `utils/`, y **sin fingir autenticación** — el envío válido muestra el aviso «La autenticación se conecta en E1-H1.»

**L10** (revisión nativa no accionable): `gentle-ai review status` responde `clean`, pero el assess nativo falla con «untracked files require an explicit declaration» y el repositorio **no tiene commits propios** (`master` sin commits), así que no existe baseline contra el que calcular el candidato. La revisión nativa queda pendiente de que exista el primer commit; esta entrega la cubrió el verificador independiente, que es lo que el plan de assess exige (`writerSelfVerification` + `independentVerifier`).

**L6b** (verificación): los cinco escritores verificaron aritmética y geometría contra los datos compartidos (los gastos por categoría cuadran con los cinco presupuestos; polilíneas dentro de 0,05 px de los datos; dona cerrada en la circunferencia exacta) y ejercitaron las interacciones en Chromium headless. Hallazgo de coherencia: el patrimonio con `+2,4 %` y el flujo del mes no cierran solos, así que la Analítica declara un ajuste por valoración de inversiones en vez de ocultarlo.
