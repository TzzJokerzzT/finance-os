import { classes } from "./classes";

type TypeRole =
	| "display"
	| "page"
	| "section"
	| "card"
	| "body"
	| "small"
	| "micro"
	| "money-lg"
	| "money-md";

const rowClass: Record<TypeRole, string> = {
	display: "text-display",
	page: "text-page",
	section: "text-section",
	card: "text-card",
	body: "text-body",
	small: "text-small text-text-2",
	micro: "text-micro text-text-3",
	"money-lg": "text-money-lg num tabular-nums",
	"money-md": "text-money-md num tabular-nums",
};

const defaultRows: readonly {
	role: TypeRole;
	meta: string;
	sample: string;
	/** Importes ya formateados en es-CO con signo U+2212. */
	isMoney?: boolean;
}[] = [
	{
		role: "display",
		meta: "Display · 40 / 44 · 600",
		sample: "Patrimonio neto",
	},
	{ role: "page", meta: "Página · 26 / 32 · 600", sample: "Movimientos" },
	{
		role: "section",
		meta: "Sección · 19 / 26 · 600",
		sample: "Presupuesto de noviembre",
	},
	{
		role: "card",
		meta: "Tarjeta · 15 / 22 · 600",
		sample: "Crédito de consumo",
	},
	{
		role: "body",
		meta: "Cuerpo · 14 / 22 · 400",
		sample:
			"Los abonos a capital reducen el pasivo y no se registran como gasto.",
	},
	{
		role: "small",
		meta: "Secundario · 13 / 20 · 400",
		sample: "Actualizado hoy a las 08:14 · America/Bogota",
	},
	{
		role: "micro",
		meta: "Micro · 12 / 16 · 400",
		sample: "Banco Davivienda · cuenta de ahorros",
	},
];

/**
 * Escala tipográfica documentada: cada fila muestra el rol, su medida y una
 * muestra real. Los importes usan cifras tabulares.
 */
export function TypeScale({
	rows = defaultRows,
	className,
}: {
	rows?: readonly {
		role: TypeRole;
		meta: string;
		sample: string;
	}[];
	className?: string;
}) {
	return (
		<div className={classes("grid", className)}>
			{rows.map((row) => (
				<div
					key={row.role}
					className="grid grid-cols-[152px_1fr] items-baseline gap-s-4 border-b border-border py-s-2 last:border-b-0"
				>
					<span className="text-micro text-text-3">{row.meta}</span>
					<span className={rowClass[row.role]}>{row.sample}</span>
				</div>
			))}
		</div>
	);
}

/** Filas de importe: `money-lg` y `money-md`, siempre con cifras tabulares. */
export const moneyScaleRows = [
	{ role: "money-lg", meta: "Importe · 34 / 37 · 600", sample: "$48.250.000" },
	{ role: "money-md", meta: "Importe · 24 / 29 · 600", sample: "$9.310.000" },
] as const;

export type { TypeRole };
