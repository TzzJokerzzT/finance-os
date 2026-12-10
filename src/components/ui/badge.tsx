import type { ReactNode } from "react";

import { classes } from "./classes";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const toneClass: Record<BadgeTone, string> = {
	success: "border-success/34 bg-success/12 text-success",
	warning: "border-warning/34 bg-warning/12 text-warning",
	danger: "border-danger/34 bg-danger/12 text-danger",
	info: "border-info/34 bg-info/12 text-info",
	neutral: "border-border bg-surface-2 text-text-2",
};

/**
 * Etiqueta de estado o de categoría. El tono nunca comunica solo: el texto
 * visible dice qué pasa y el punto es decorativo.
 */
export function Badge({
	tone = "neutral",
	showDot = false,
	children,
	className,
}: {
	tone?: BadgeTone;
	showDot?: boolean;
	children: ReactNode;
	className?: string;
}) {
	return (
		<span
			className={classes(
				"inline-flex items-center gap-s-1 rounded-pill border px-s-2 py-[3px] text-micro font-medium",
				toneClass[tone],
				className,
			)}
		>
			{showDot ? (
				<span
					aria-hidden="true"
					className="size-1.5 shrink-0 rounded-pill bg-current"
				/>
			) : null}
			{children}
		</span>
	);
}
