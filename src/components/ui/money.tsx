import { classes } from "./classes";

/** Signo menos tipográfico U+2212 exigido por S3. */
const MINUS = "\u2212";

const copFormatter = new Intl.NumberFormat("es-CO", {
	maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat("es-CO", {
	maximumFractionDigits: 0,
});

export type FormatCopOptions = {
	/** Antepone `+` a los valores positivos, como en las variaciones. */
	showSign?: boolean;
};

/**
 * Formato es-CO: `$4.250.000`, `−$1.850.000`, `+$2.440.000`. El símbolo se
 * antepone manualmente y sin espacio, porque `Intl` con `style: "currency"`
 * inserta un espacio duro en es-CO.
 *
 * El cero nunca lleva signo, aunque se pida `showSign`: `$0`, no `+$0`.
 */
export function formatCop(
	value: number,
	options: FormatCopOptions = {},
): string {
	const amount = copFormatter.format(Math.abs(value));
	const sign = value < 0 ? MINUS : value > 0 && options.showSign ? "+" : "";

	return `${sign}$${amount}`;
}

/** `93 %`: espacio normal (U+0020) antes del signo, sin decimales. */
export function formatPercent(value: number): string {
	return `${percentFormatter.format(Math.round(value))} %`;
}

export type MoneyTone = "neutral" | "auto";

/**
 * Importe con cifras tabulares. `auto` sigue la regla de BalanceDisplay:
 * el positivo va en `--success` y el negativo en `--text-1`, nunca en rojo.
 */
export function Money({
	value,
	showSign = false,
	tone = "neutral",
	className,
}: {
	value: number;
	showSign?: boolean;
	tone?: MoneyTone;
	className?: string;
}) {
	const isPositive = value > 0 && showSign;

	return (
		<span
			className={classes(
				"num tabular-nums",
				tone === "auto" && isPositive ? "text-success" : "text-text-1",
				className,
			)}
		>
			{formatCop(value, { showSign })}
		</span>
	);
}
