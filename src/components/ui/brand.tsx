import { classes } from "./classes";

export type BrandSize = 16 | 24 | 32 | 40 | 72;

const MARK_VIEWBOX = "0 0 32 32";

/**
 * Marca FinanceOS: rectángulo esmeralda con dos barras de distinto peso
 * (saldo y progreso). Sin símbolo de moneda para que siga legible a 16 px.
 * Sin `label` es decorativa; con `label` se anuncia como imagen.
 */
export function BrandMark({
	size = 24,
	label,
	className,
}: {
	size?: BrandSize;
	label?: string;
	className?: string;
}) {
	const decorative = !label;

	return (
		<svg
			width={size}
			height={size}
			viewBox={MARK_VIEWBOX}
			className={classes("shrink-0", className)}
			role={decorative ? "presentation" : "img"}
			aria-label={label}
			aria-hidden={decorative ? true : undefined}
			focusable="false"
		>
			<rect width="32" height="32" rx="9" fill="var(--accent)" />
			<rect
				x="8.5"
				y="9"
				width="5"
				height="14"
				rx="1.6"
				fill="var(--accent-on)"
			/>
			<rect
				x="18"
				y="9"
				width="5"
				height="8.5"
				rx="1.6"
				fill="var(--accent-on)"
				opacity="0.55"
			/>
		</svg>
	);
}

/** Lockup horizontal: marca 32 px + wordmark con «OS» atenuado. */
export function BrandLockup({
	size = 32,
	className,
	wordmarkClassName,
}: {
	size?: BrandSize;
	className?: string;
	wordmarkClassName?: string;
}) {
	return (
		<span className={classes("inline-flex items-center gap-s-3", className)}>
			<BrandMark size={size} />
			<span
				className={classes(
					"font-semibold tracking-[-0.021em] text-text-1",
					size >= 32 ? "text-section" : "text-card",
					wordmarkClassName,
				)}
			>
				Finance<span className="font-medium text-text-2">OS</span>
			</span>
		</span>
	);
}
