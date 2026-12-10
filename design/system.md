# FinanceOS · sistema de diseño

Origen de los valores: el brief de diseño del proyecto, `financesOs-Design.md` (§4 color, §5 tipografía, §6 layout, §9–§12 componentes, interacción y accesibilidad).
Estado: **implementado** (T11). `app/globals.css` es la fuente de los tokens y `src/components/ui` los consume sobre HeroUI v3; este documento refleja los valores que el código aplica. Los tokens con valor distinto por tema se escriben «claro / oscuro».

## Color · tema oscuro

| Token | Valor | Uso |
| --- | --- | --- |
| `--app` | `#0B0F14` | Fondo de aplicación |
| `--sidebar` | `#101720` | Navegación lateral y barra inferior |
| `--surface-1` | `#151D27` | Superficie primaria de paneles |
| `--surface-2` | `#1B2633` | Superficie secundaria, estados hover y activo |
| `--surface-3` | `#202C39` | Superficie elevada, menús |
| `--input-bg` | `#111A24` | Fondo de campos y selectores |
| `--text-1` | `#F1F5F9` | Texto primario |
| `--text-2` | `#94A3B8` | Texto secundario |
| `--text-3` | `#64748B` | Texto atenuado, metadatos |
| `--border` | `#293646` | Bordes de 1 px |
| `--border-strong` | `#3A4A5E` | Borde en hover y separadores enfatizados |

## Color · tema claro

| Token | Valor | Uso |
| --- | --- | --- |
| `--app` | `#F5F7FA` | Fondo de aplicación |
| `--sidebar` | `#FFFFFF` | Navegación lateral y barra inferior |
| `--surface-1` | `#FFFFFF` | Superficie primaria de paneles |
| `--surface-2` | `#F1F5F9` | Superficie secundaria, estados hover y activo |
| `--surface-3` | `#FFFFFF` | Superficie elevada, menús |
| `--input-bg` | `#F8FAFC` | Fondo de campos y selectores |
| `--text-1` | `#0F172A` | Texto primario |
| `--text-2` | `#475569` | Texto secundario |
| `--text-3` | `#5F6E82` | Texto atenuado, metadatos |
| `--border` | `#E2E8F0` | Bordes de 1 px |
| `--border-strong` | `#CBD5E1` | Borde en hover y separadores enfatizados |

## Color · acento y semántica

| Token | Valor | Uso |
| --- | --- | --- |
| `--accent` | `#10B981` | Acción primaria, avance positivo, elemento activo |
| `--accent-hover` | `#059669` | Hover de acción primaria |
| `--accent-active` | `#047857` | Estado presionado |
| `--accent-subtle` | `#D1FAE5` / `#0E3A2E` | Fondo tenue de acento (claro / oscuro) |
| `--accent-on` | `#04231B` | Texto sobre acento, en ambos temas |
| `--success` | `#047857` / `#10B981` | Estado positivo |
| `--warning` | `#92400E` / `#F59E0B` | Umbral de presupuesto, pendiente |
| `--danger` | `#B91C1C` / `#EF4444` | Error, excedido, acción destructiva |
| `--info` | `#1D4ED8` / `#3B82F6` | Información, programado |
| `--neutral` | `#64748B` | Neutro |

`--accent-on` es oscuro porque el blanco sobre el esmeralda `#10B981` da 2,54:1 y no llega a AA; el verde tinta da 6,56:1.

El texto de estado del tema claro usa los pasos 700/800 de cada familia: los valores saturados daban 2,15–3,76:1 sobre blanco y el badge de estado era ilegible a tamaño micro. El tema oscuro conserva los saturados, que sobre `--surface-1` dan 4,51–7,91:1.

Series de datos: `--chart-1` `#10B981` (ingresos), `--chart-2` `#3B82F6` (gastos), `--chart-3` `#A78BFA` (deuda), `--chart-4` `#F59E0B` (ahorro/alerta), `--chart-5` `#64748B` (neutro), `--chart-6` `#22D3EE` (patrimonio). En tema claro las series se oscurecen para conservar contraste: `#059669`, `#2563EB`, `#7C3AED`, `#B45309`, `#64748B`, `#0891B2`.

## Tipografía

| Rol | Tamaño / línea | Peso | Uso |
| --- | --- | --- | --- |
| `display` | `40 / 44` | 600 | Cifra ancla del panel |
| `page` | `26 / 32` | 600 | Título de página |
| `section` | `19 / 26` | 600 | Encabezado de sección |
| `card` | `15 / 22` | 600 | Encabezado de tarjeta |
| `body` | `14 / 22` | 400 | Texto de cuerpo |
| `small` | `13 / 20` | 400 | Texto secundario |
| `micro` | `12 / 16` | 400 | Metadatos y etiquetas |
| `money-lg` | `34 / 37` | 600 | Importe principal |
| `money-md` | `24 / 29` | 600 | Importe secundario |

Familia: Inter (fallback de sistema hasta que se cargue la fuente). Todos los importes usan `font-variant-numeric: tabular-nums` y formato `es-CO`: `$4.250.000`, signo menos `−` (U+2212), sin decimales en COP.

## Espacio

| Token | Valor | Uso |
| --- | --- | --- |
| `--s-1` | `4px` | Separación mínima |
| `--s-2` | `8px` | Dentro de controles |
| `--s-3` | `12px` | Entre elementos emparentados |
| `--s-4` | `16px` | Padding de filas |
| `--s-5` | `24px` | Gaps de layout |
| `--s-6` | `32px` | Padding de página |
| `--s-7` | `40px` | Separación entre secciones |
| `--s-8` | `48px` | Bloques destacados |

## Radio y elevación

| Token | Valor | Uso |
| --- | --- | --- |
| `--radius-card` | `12px` | Paneles y tarjetas de contenido |
| `--radius-input` | `8px` | Botones, campos, filas activas |
| `--radius-pill` | `999px` | Badges y chips de estado |
| `--shadow-pop` | `0 20px 44px -20px rgba(0,0,0,.75)` | Solo menús y diálogos; ninguna superficie de contenido lleva sombra |

Layout: sidebar expandida `248px`, colapsada `76px`; topbar `64px`; padding principal `28–32px`.

## Componentes y reglas

- **AppShell**: sidebar + topbar + contenido; la sidebar activa se marca con `--surface-2` y una barra de `2px` en `--accent`.
- **FinancialMetricCard**: etiqueta `micro` en `--text-3`, importe `money-lg` o `money-md`, delta con texto además del color.
- **Franja de cifras**: alternativa a las tarjetas KPI; celdas separadas por borde izquierdo de 1 px, cifras alineadas a la derecha, sin sombra.
- **BalanceDisplay**: importe tabular; positivo en `--success`, negativo en `--text-1` (nunca rojo: un gasto no es un error).
- **TransactionRow**: icono de 26 px, descripción `13px`, cuenta `11px` en `--text-3`, monto tabular; badges solo para estado real.
- **BudgetProgress**: barra de `5px`; `--accent` por debajo del 90 %, `--warning` desde 90 %, `--danger` al exceder, siempre con texto de porcentaje o badge.
- **Tablas**: encabezado `11.5px` en `--text-3`, separadores de 1 px, sin filas alternas ni sombras.
- **Botones**: primario `--accent` con `--accent-on`; secundario `--surface-2` con borde; fantasma sin fondo; destructivo con borde `--danger`. Alturas 32–36 px; estados hover, focus, active, disabled y loading definidos.
- **Campos**: fondo `--input-bg`, borde `--border`, foco con anillo `3px` al 22 % de `--accent`, error con `--danger` más texto explicativo.
- **ChartPanel**: sin sombras ni rejilla densa; una o dos series; relleno de área al 10 %; leyenda con texto, no solo color.
- **Estados**: vacío, carga (skeleton sin animación de barrido), error con causa y acción, éxito con toast.

## Interacción y accesibilidad

- Transiciones de `150–250ms` con `cubic-bezier(.2,.6,.2,1)`; `prefers-reduced-motion` desactiva toda animación.
- Foco visible con contorno de `2px` en `--accent` y offset `2px`, en todos los elementos interactivos.
- Estado nunca comunicado solo por color: siempre texto, icono con nombre accesible o forma.
- Objetivo WCAG 2.2 AA: 4.5:1 en texto normal, 3:1 en texto grande y en límites de controles.
- Gráficas con `role="img"` y descripción con las cifras relevantes; alternativa tabular donde el dato se use para decidir.

### Contraste medido

| Par | Antes | Después |
| --- | --- | --- |
| `--success` sobre `--surface-1` claro | 2,54:1 | 5,48:1 |
| `--warning` sobre `--surface-1` claro | 2,15:1 | 7,09:1 |
| `--danger` sobre `--surface-1` claro | 3,76:1 | 6,47:1 |
| `--info` sobre `--surface-1` claro | 3,68:1 | 6,70:1 |
| Texto de badge sobre su tinte al 12 % (success / warning / danger / info) | 2,27 / 1,96 / 3,23 / 3,20:1 | 4,63 / 5,88 / 5,29 / 5,57:1 |
| `--text-3` sobre `--surface-1` claro | 2,56:1 | 5,20:1 |
| `--text-3` sobre `--app` claro | 2,39:1 | 4,84:1 |
| `--accent-on` sobre `--accent` | 6,56:1 | 6,56:1 |

Los cuatro pares de estado del tema oscuro sobre `--surface-1` quedan en 6,69 / 7,91 / 4,51 / 4,62:1 y no cambian.

## Montaje de puerto

1. cd /home/alex_buelvas/Projects/Github/finance-os/design
2. python3 -m http.server 8080 --bind 127.0.0.1
3. Abrir en navegador: <http://127.0.0.1/financeos/> ...ruta del archivo html
4. Abrir puerto con ggenetle-shell => /gentle:design open financeos
