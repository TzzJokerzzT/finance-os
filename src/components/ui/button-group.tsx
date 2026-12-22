"use client";

import {
	ButtonGroup as HeroButtonGroup,
	type ButtonGroupProps as HeroButtonGroupProps,
} from "@heroui/react";

import type { ButtonTone } from "./button";
import { classes } from "./classes";

export type ButtonGroupOrientation = "horizontal" | "vertical";

const variantByTone: Record<
	ButtonTone,
	NonNullable<HeroButtonGroupProps["variant"]>
> = {
	primary: "primary",
	secondary: "secondary",
	ghost: "ghost",
	danger: "ghost",
};

/**
 * HeroUI da radios de 3xl a los extremos del grupo; el sistema usa 8 px
 * (`rounded-input`), así que se sustituyen por tokens. Los selectores de
 * descendiente (`[&_.button…]`) ganan en la capa de utilidades a la clase
 * `rounded-input` de cada `Button`, y se quita el borde compartido para que no
 * quede un borde doble entre botones.
 */
const orientationClass: Record<ButtonGroupOrientation, string> = {
	horizontal:
		"[&_.button]:rounded-none [&_.button:first-child]:rounded-s-input [&_.button:last-child]:rounded-e-input [&_.button:only-child]:rounded-input [&_.button+.button]:border-l-0",
	vertical:
		"[&_.button]:rounded-none [&_.button:first-child]:rounded-t-input [&_.button:last-child]:rounded-b-input [&_.button:only-child]:rounded-input [&_.button+.button]:border-t-0",
};

export interface ButtonGroupProps
	extends Omit<HeroButtonGroupProps, "variant" | "className"> {
	/** Tono del grupo, con los mismos valores que `Button`. */
	tone?: ButtonTone;
	className?: string;
}

/**
 * Grupo de botones sobre HeroUI v3 (`ButtonGroup`): pega los botones en
 * horizontal o vertical, redondea solo los extremos con `--radius-input` y
 * propaga tono y deshabilitado por contexto a los botones hijos.
 *
 * Uso: `<ButtonGroup aria-label="Acciones"><Button>…</Button>…</ButtonGroup>`,
 * con `<ButtonGroupSeparator />` dentro de un botón para dibujar el divisor.
 */
export function ButtonGroup({
	tone = "primary",
	orientation = "horizontal",
	className,
	...props
}: ButtonGroupProps) {
	return (
		<HeroButtonGroup
			{...props}
			variant={variantByTone[tone]}
			orientation={orientation}
			className={classes(orientationClass[orientation], className)}
		/>
	);
}

/** Divisor decorativo entre botones del grupo (slot `button-group-separator`). */
export function ButtonGroupSeparator({ className }: { className?: string }) {
	return <HeroButtonGroup.Separator className={classes(className)} />;
}
