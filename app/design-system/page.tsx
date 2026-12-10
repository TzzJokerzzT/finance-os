import type { ReactNode } from "react";
import type { Metadata } from "next";

import {
	Badge,
	BrandLockup,
	BrandMark,
	BudgetProgress,
	Button,
	Money,
	moneyScaleRows,
	Panel,
	PanelLabel,
	Swatch,
	TextField,
	ThemeSwitch,
	TypeScale,
} from "@/src/components/ui";

export const metadata: Metadata = {
	title: "Sistema de diseño",
};

type TokenSample = {
	token: string;
	value: string;
};

const darkSurfaces: readonly TokenSample[] = [
	{ token: "--app", value: "#0B0F14" },
	{ token: "--sidebar", value: "#101720" },
	{ token: "--surface-1", value: "#151D27" },
	{ token: "--surface-2", value: "#1B2633" },
	{ token: "--surface-3", value: "#202C39" },
	{ token: "--input-bg", value: "#111A24" },
	{ token: "--border", value: "#293646" },
	{ token: "--border-strong", value: "#3A4A5E" },
	{ token: "--text-1", value: "#F1F5F9" },
	{ token: "--text-2", value: "#94A3B8" },
	{ token: "--text-3", value: "#64748B" },
];

const lightSurfaces: readonly TokenSample[] = [
	{ token: "--app", value: "#F5F7FA" },
	{ token: "--sidebar", value: "#FFFFFF" },
	{ token: "--surface-1", value: "#FFFFFF" },
	{ token: "--surface-2", value: "#F1F5F9" },
	{ token: "--surface-3", value: "#FFFFFF" },
	{ token: "--input-bg", value: "#F8FAFC" },
	{ token: "--border", value: "#E2E8F0" },
	{ token: "--border-strong", value: "#CBD5E1" },
	{ token: "--text-1", value: "#0F172A" },
	{ token: "--text-2", value: "#475569" },
	{ token: "--text-3", value: "#5F6E82" },
];

const semanticTokens: readonly TokenSample[] = [
	{ token: "--accent", value: "#10B981" },
	{ token: "--accent-hover", value: "#059669" },
	{ token: "--accent-active", value: "#047857" },
	{ token: "--accent-subtle", value: "#0E3A2E / #D1FAE5" },
	{ token: "--accent-on", value: "#04231B · AA" },
	{ token: "--success", value: "#10B981 / #047857" },
	{ token: "--warning", value: "#F59E0B / #92400E" },
	{ token: "--danger", value: "#EF4444 / #B91C1C" },
	{ token: "--info", value: "#3B82F6 / #1D4ED8" },
	{ token: "--neutral", value: "#64748B" },
];

const chartSeries: readonly {
	token: string;
	label: string;
	value: string;
}[] = [
	{
		token: "--chart-1",
		label: "Ingresos / positivo",
		value: "#10B981 / #059669",
	},
	{
		token: "--chart-2",
		label: "Gastos / comparativo",
		value: "#3B82F6 / #2563EB",
	},
	{ token: "--chart-3", label: "Deuda", value: "#A78BFA / #7C3AED" },
	{ token: "--chart-4", label: "Ahorro / alerta", value: "#F59E0B / #B45309" },
	{ token: "--chart-5", label: "Neutro", value: "#64748B / #64748B" },
	{ token: "--chart-6", label: "Patrimonio", value: "#22D3EE / #0891B2" },
];

const spaceScale: readonly { token: string; px: number }[] = [
	{ token: "--s-1", px: 4 },
	{ token: "--s-2", px: 8 },
	{ token: "--s-3", px: 12 },
	{ token: "--s-4", px: 16 },
	{ token: "--s-5", px: 24 },
	{ token: "--s-6", px: 32 },
	{ token: "--s-7", px: 40 },
	{ token: "--s-8", px: 48 },
];

const MARK_SIZES = [72, 40, 24, 16] as const;

const movements: readonly {
	description: string;
	category: string;
	amount: number;
	showSign?: boolean;
}[] = [
	{
		description: "Arriendo apartamento",
		category: "Vivienda",
		amount: -1_850_000,
	},
	{
		description: "Nómina noviembre",
		category: "Salario",
		amount: 7_450_000,
		showSign: true,
	},
	{
		description: "Éxito Chapinero",
		category: "Alimentación",
		amount: -213_400,
	},
	{ description: "Uber aeropuerto", category: "Transporte", amount: -18_900 },
];

function Section({
	id,
	title,
	lede,
	children,
}: {
	id: string;
	title: string;
	lede: string;
	children: ReactNode;
}) {
	return (
		<section
			aria-labelledby={`${id}-title`}
			className="mt-s-6 border-t border-border pt-s-6"
		>
			<h2 id={`${id}-title`} className="text-section">
				{title}
			</h2>
			<p className="mt-s-1 mb-s-5 max-w-[76ch] text-small text-text-2">
				{lede}
			</p>
			{children}
		</section>
	);
}

export default function DesignSystemPage() {
	return (
		<main className="mx-auto w-full max-w-[1440px] px-s-6 pt-s-8 pb-24">
			<header className="flex flex-wrap items-end justify-between gap-s-5 pb-s-5">
				<div>
					<BrandLockup size={32} />
					<h1 className="mt-s-5 mb-1.5 text-money-lg">Sistema de diseño</h1>
					<p className="max-w-[62ch] text-body text-text-2">
						Tokens semánticos, escala tipográfica y componentes base. Todo valor
						de esta página es una variable CSS: el tema cambia por token, no por
						selector.
					</p>
				</div>
				<ThemeSwitch />
			</header>

			<Section
				id="marca"
				title="Marca"
				lede="Dos pesos de una misma barra: saldo y progreso. Sin símbolo de moneda, legible a 16 px."
			>
				<Panel>
					<div className="flex flex-wrap items-end gap-s-6">
						{MARK_SIZES.map((size) => (
							<div key={size} className="grid justify-items-center gap-s-2">
								<BrandMark size={size} />
								<span className="num text-micro text-text-3">{size}</span>
							</div>
						))}
						<div className="grid gap-s-2">
							<BrandLockup size={32} />
							<span className="text-micro text-text-3">Lockup horizontal</span>
						</div>
					</div>
				</Panel>
			</Section>

			<Section
				id="color"
				title="Color"
				lede="Superficies nombradas por profundidad, no por color. El acento esmeralda aparece solo en acción primaria, avance positivo y selección activa."
			>
				<div className="grid gap-s-5 md:grid-cols-2">
					<div
						data-theme="dark"
						className="rounded-card border border-border bg-app p-s-5"
					>
						<PanelLabel>Superficies · tema oscuro</PanelLabel>
						<div
							className="grid gap-s-3"
							style={{
								gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))",
							}}
						>
							{darkSurfaces.map((sample) => (
								<Swatch
									key={sample.token}
									token={sample.token}
									value={sample.value}
								/>
							))}
						</div>
					</div>

					<div
						data-theme="light"
						className="rounded-card border border-border bg-app p-s-5"
					>
						<PanelLabel>Superficies · tema claro</PanelLabel>
						<div
							className="grid gap-s-3"
							style={{
								gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))",
							}}
						>
							{lightSurfaces.map((sample) => (
								<Swatch
									key={sample.token}
									token={sample.token}
									value={sample.value}
								/>
							))}
						</div>
					</div>
				</div>

				<Panel className="mt-s-5">
					<div className="grid gap-s-5 md:grid-cols-2">
						<div>
							<PanelLabel>Acento y semántica</PanelLabel>
							<div
								className="grid gap-s-3"
								style={{
									gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))",
								}}
							>
								{semanticTokens.map((sample) => (
									<Swatch
										key={sample.token}
										token={sample.token}
										value={sample.value}
									/>
								))}
							</div>
						</div>

						<div>
							<PanelLabel>Series de datos · oscuro / claro</PanelLabel>
							<div className="grid gap-s-2">
								{chartSeries.map((series) => (
									<div
										key={series.token}
										className="flex items-center gap-s-2 text-small"
									>
										<span
											aria-hidden="true"
											className="size-2.5 shrink-0 rounded-[3px]"
											style={{ backgroundColor: `var(${series.token})` }}
										/>
										<span className="text-text-1">{series.label}</span>
										<span className="num ml-auto text-micro text-text-2">
											{series.value}
										</span>
									</div>
								))}
							</div>
							<p className="mt-s-4 border-t border-border pt-s-4 text-micro text-text-2">
								En tema claro las series se oscurecen para conservar contraste;
								la leyenda siempre lleva nombre y valor, no solo color.
							</p>
						</div>
					</div>
				</Panel>
			</Section>

			<Section
				id="tipografia"
				title="Tipografía"
				lede="Inter con cifras tabulares en todos los importes; el ancho fijo permite comparar columnas de dinero sin que los dígitos salten."
			>
				<div className="grid gap-s-5 md:grid-cols-2">
					<Panel>
						<TypeScale />
					</Panel>

					<Panel>
						<PanelLabel>Importes</PanelLabel>
						<div className="text-text-1">
							<Money value={48_250_000} className="text-money-lg" />
						</div>
						<p className="mb-s-5 text-micro text-text-3">
							Patrimonio neto · 34 px
						</p>
						<Money value={9_310_000} className="text-money-md" />
						<p className="mb-s-5 text-micro text-text-3">
							Ingreso del mes · 24 px
						</p>
						<div className="flex flex-wrap gap-s-5">
							<div>
								<Money value={-6_870_000} className="text-card" />
								<div className="text-micro text-text-3">Gasto</div>
							</div>
							<div>
								<Money
									value={2_440_000}
									showSign
									tone="auto"
									className="text-card"
								/>
								<div className="text-micro text-text-3">Flujo neto</div>
							</div>
							<div>
								<div className="num text-card tabular-nums text-text-1">
									28,4 %
								</div>
								<div className="text-micro text-text-3">Tasa de ahorro</div>
							</div>
						</div>
						<p className="mt-s-5 border-t border-border pt-s-4 text-micro text-text-3">
							Formato es-CO: punto de miles, coma decimal, sin decimales en COP.
							Signo menos con U+2212, no guion.
						</p>
					</Panel>
				</div>

				<div className="mt-s-5">
					<Panel>
						<PanelLabel>Escala de importes</PanelLabel>
						<TypeScale rows={moneyScaleRows} />
					</Panel>
				</div>
			</Section>

			<Section
				id="espacio"
				title="Espacio y radio"
				lede="Escala única de 4 a 48. Radio 12 en superficies de contenido, 8 en controles; nada más redondeado que eso."
			>
				<div className="grid gap-s-5 md:grid-cols-2">
					<Panel>
						<PanelLabel>Escala de espacio</PanelLabel>
						<div className="grid gap-s-1">
							{spaceScale.map((step) => (
								<div key={step.token} className="flex items-center gap-s-4">
									<span className="num w-[92px] shrink-0 text-micro text-text-3">
										{step.token} · {step.px}
									</span>
									<span
										aria-hidden="true"
										className="h-3 shrink-0 rounded-[3px] bg-accent/85"
										style={{ width: step.px }}
									/>
								</div>
							))}
						</div>
					</Panel>

					<Panel>
						<PanelLabel>Radios</PanelLabel>
						<div className="flex flex-wrap gap-s-4">
							{[
								{ radius: "rounded-card", label: "12" },
								{ radius: "rounded-input", label: "8" },
								{ radius: "rounded-pill", label: "pill" },
							].map((item) => (
								<div
									key={item.radius}
									className={`grid h-16 w-[88px] place-items-center border border-border-strong bg-surface-2 text-micro text-text-3 ${item.radius}`}
								>
									{item.label}
								</div>
							))}
						</div>
						<PanelLabel className="mt-s-5">Elevación</PanelLabel>
						<div className="grid h-20 w-full place-items-center rounded-card border border-border bg-surface-3 text-small text-text-2 shadow-pop">
							Solo para menús y diálogos flotantes
						</div>
						<p className="mt-s-4 text-micro text-text-3">
							Las superficies de contenido no llevan sombra: se separan con un
							borde de 1 px.
						</p>
					</Panel>
				</div>
			</Section>

			<Section
				id="componentes"
				title="Componentes"
				lede="Estados reales, no decorativos: cada botón y campo de esta página responde a hover, foco, active, disabled y teclado."
			>
				<div className="grid gap-s-5 md:grid-cols-2">
					<Panel>
						<PanelLabel>Botones</PanelLabel>
						<div className="flex flex-wrap items-center gap-s-3">
							<Button tone="primary">Nuevo movimiento</Button>
							<Button tone="secondary">Exportar</Button>
							<Button tone="ghost">Cancelar</Button>
							<Button tone="danger">Revertir</Button>
						</div>
						<div className="mt-s-4 flex flex-wrap items-center gap-s-3">
							<Button tone="primary" isLoading>
								Guardando
							</Button>
							<Button tone="secondary" isDisabled>
								Requiere cuenta
							</Button>
							<span className="text-micro text-text-3">
								Cargando, deshabilitado
							</span>
						</div>
					</Panel>

					<Panel>
						<PanelLabel>Campos</PanelLabel>
						<div className="grid gap-s-4 sm:grid-cols-2">
							<TextField
								name="monto"
								label="Monto"
								inputMode="decimal"
								defaultValue="1.240.000"
								hint="COP · sin decimales"
							/>
							<TextField
								name="cuenta"
								label="Cuenta"
								placeholder="Selecciona una cuenta"
								error="Elige la cuenta de origen para continuar"
							/>
							<TextField
								name="fecha"
								label="Fecha"
								defaultValue="28 nov 2026"
								isDisabled
								disabledReason="Solo lectura: el movimiento ya está conciliado"
							/>
							<TextField
								name="nota"
								label="Nota"
								placeholder="Opcional"
								hint="Máximo 120 caracteres"
								isRequired
							/>
						</div>
					</Panel>
				</div>

				<div className="mt-s-5 grid gap-s-5 md:grid-cols-2">
					<Panel>
						<PanelLabel>Estados y categorías</PanelLabel>
						<div className="flex flex-wrap gap-s-3">
							<Badge tone="success" showDot>
								Conciliado
							</Badge>
							<Badge tone="warning" showDot>
								Por confirmar
							</Badge>
							<Badge tone="danger" showDot>
								Excedido
							</Badge>
							<Badge tone="info" showDot>
								Programado
							</Badge>
							<Badge>Vivienda</Badge>
							<Badge>Alimentación</Badge>
						</div>

						<PanelLabel className="mt-s-5">Progreso de presupuesto</PanelLabel>
						<div className="grid gap-s-3">
							<BudgetProgress
								label="Vivienda"
								spent={1_850_000}
								budget={2_000_000}
							/>
							<BudgetProgress
								label="Alimentación"
								spent={1_240_000}
								budget={1_600_000}
							/>
							<BudgetProgress label="Ocio" spent={410_000} budget={350_000} />
						</div>
					</Panel>

					<Panel>
						<PanelLabel>Patrón de tabla</PanelLabel>
						<table className="w-full border-collapse">
							<caption className="pb-s-2 text-left text-micro text-text-3">
								Movimientos recientes
							</caption>
							<thead>
								<tr>
									<th
										scope="col"
										className="border-b border-border pb-s-2 text-left text-micro font-medium text-text-3"
									>
										Descripción
									</th>
									<th
										scope="col"
										className="border-b border-border pb-s-2 text-left text-micro font-medium text-text-3"
									>
										Categoría
									</th>
									<th
										scope="col"
										className="border-b border-border pb-s-2 text-right text-micro font-medium text-text-3"
									>
										Monto
									</th>
								</tr>
							</thead>
							<tbody>
								{movements.map((movement) => (
									<tr key={movement.description}>
										<td className="border-b border-border py-s-3 text-small text-text-1">
											{movement.description}
										</td>
										<td className="border-b border-border py-s-3">
											<Badge>{movement.category}</Badge>
										</td>
										<td className="border-b border-border py-s-3 text-right">
											<Money
												value={movement.amount}
												showSign={movement.showSign}
												tone="auto"
												className="text-small"
											/>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</Panel>
				</div>

				<Panel className="mt-s-5">
					<div className="grid gap-s-5 md:grid-cols-3">
						<div>
							<PanelLabel>Carga</PanelLabel>
							<div className="grid gap-s-2" aria-hidden="true">
								<div className="h-3 w-2/5 rounded-[3px] bg-surface-2" />
								<div className="h-3 w-4/5 rounded-[3px] bg-surface-2" />
								<div className="h-3 w-3/5 rounded-[3px] bg-surface-2" />
							</div>
							<p className="mt-s-3 text-micro text-text-2">
								Cargando el historial. El esqueleto no barre ni mueve el layout.
							</p>
						</div>

						<div>
							<PanelLabel>Vacío</PanelLabel>
							<p className="text-small text-text-1">
								Todavía no hay movimientos en noviembre.
							</p>
							<p className="mt-s-1 text-micro text-text-2">
								Al registrar el primero aparece el detalle por categoría.
							</p>
							<Button tone="secondary" className="mt-s-3">
								Registrar movimiento
							</Button>
						</div>

						<div>
							<PanelLabel>Error</PanelLabel>
							<p className="text-small text-text-1">
								No se pudo cargar el historial.
							</p>
							<p className="mt-s-1 text-micro text-text-2">
								El servidor respondió 503. Los movimientos guardados no
								cambiaron.
							</p>
							<Button tone="secondary" className="mt-s-3">
								Reintentar
							</Button>
						</div>
					</div>
				</Panel>
			</Section>

			<Section
				id="reglas"
				title="Reglas de composición"
				lede="Lo que mantiene las pantallas lejos del tablero genérico de tarjetas idénticas."
			>
				<div className="grid gap-s-4 md:grid-cols-2">
					<Panel>
						<h3 className="mb-s-2 text-small font-semibold text-success">Sí</h3>
						<ul className="list-disc pl-[18px] text-micro leading-6 text-text-2">
							<li>
								Una cifra ancla por pantalla; el resto en una franja de valores
								alineados a la derecha.
							</li>
							<li>
								Separar con reglas de 1 px y jerarquía tipográfica antes que con
								tarjetas.
							</li>
							<li>
								El acento solo en acción primaria, avance positivo y elemento
								activo.
							</li>
							<li>
								Cifras tabulares y misma alineación en toda columna monetaria.
							</li>
							<li>Estado siempre con texto además de color.</li>
						</ul>
					</Panel>

					<Panel>
						<h3 className="mb-s-2 text-small font-semibold text-danger">No</h3>
						<ul className="list-disc pl-[18px] text-micro leading-6 text-text-2">
							<li>Seis tarjetas KPI idénticas con la misma sombra suave.</li>
							<li>Gradientes, glassmorphism o brillos de fondo.</li>
							<li>Radios distintos para elementos del mismo nivel.</li>
							<li>Etiquetas en mayúsculas espaciadas como decoración.</li>
							<li>Gráficas con rejilla densa, ejes innecesarios o sombras.</li>
						</ul>
					</Panel>
				</div>
			</Section>
		</main>
	);
}
