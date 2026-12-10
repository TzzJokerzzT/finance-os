import type { ReactNode } from "react";

import { classes } from "./classes";

/**
 * Superficie de contenido: fondo `--surface-1`, borde de 1 px, radio 12 y sin
 * sombra. La separación entre paneles la da el borde, no la elevación.
 */
export function Panel({
	children,
	className,
	as: Component = "div",
}: {
	children: ReactNode;
	className?: string;
	as?: "div" | "section" | "article";
}) {
	return (
		<Component
			className={classes(
				"rounded-card border border-border bg-surface-1 p-s-5",
				className,
			)}
		>
			{children}
		</Component>
	);
}

/** Etiqueta de panel: `micro` en `--text-3`. */
export function PanelLabel({
	children,
	className,
	id,
}: {
	children: ReactNode;
	className?: string;
	id?: string;
}) {
	return (
		<p id={id} className={classes("mb-s-3 text-micro text-text-3", className)}>
			{children}
		</p>
	);
}
