import { classes } from "./classes";

/**
 * Muestra de token para la documentación: el color se referencia por variable,
 * nunca por valor literal, y el hexadecimal queda visible como metadato.
 */
export function Swatch({
	token,
	value,
	className,
}: {
	/** Nombre del token, por ejemplo `--surface-1`. */
	token: string;
	/** Valor del token en el tema documentado. */
	value: string;
	className?: string;
}) {
	return (
		<div
			className={classes(
				"overflow-hidden rounded-input border border-border",
				className,
			)}
		>
			<div
				className="h-14 border-b border-border"
				style={{ backgroundColor: `var(${token})` }}
			/>
			<div className="bg-surface-1 px-s-2 py-s-2">
				<div className="text-micro text-text-1">{token}</div>
				<div className="num text-micro text-text-2">{value}</div>
			</div>
		</div>
	);
}
