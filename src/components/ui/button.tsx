"use client";

import type { ReactNode } from "react";
import {
	Button as HeroButton,
	type ButtonProps as HeroButtonProps,
	Spinner,
} from "@heroui/react";

import { classes } from "./classes";

export type ButtonTone = "primary" | "secondary" | "ghost" | "danger";

const variantByTone = {
	primary: "primary",
	secondary: "secondary",
	ghost: "ghost",
	danger: "ghost",
} as const;

const toneClass: Record<ButtonTone, string> = {
	primary: "rounded-input",
	secondary: "rounded-input border border-border",
	ghost: "rounded-input",
	danger: "rounded-input border border-danger text-danger hover:bg-danger/12",
};

export interface ButtonProps
	extends Omit<HeroButtonProps, "variant" | "children" | "className"> {
	className?: string;
	tone?: ButtonTone;
	/** Estado de carga: muestra el spinner y conserva la etiqueta accesible. */
	isLoading?: boolean;
	children?: ReactNode;
}

/**
 * Botón del sistema sobre HeroUI v3. Altura 36 px en escritorio, radio 8, foco
 * visible de 2 px en --accent (S5) y anillo propio de HeroUI desactivado para
 * no duplicar el indicador.
 * @param {string} tone - "primary" | "secondary" | "ghost" | "danger"
 * @param isLoading - boolean
 * @param children - Contenido del botón.
 * @param className - Clases adicionales para el botón.
 * @param isDisabled - boolean.
 * @param props - Props adicionales para el botón de HeroUI.
 */
export function Button({
	tone = "primary",
	isLoading = false,
	children,
	className,
	isDisabled,
	...props
}: ButtonProps) {
	return (
		<HeroButton
			{...props}
			variant={variantByTone[tone]}
			isDisabled={isDisabled}
			isPending={isLoading}
			className={classes(
				"h-9 px-s-4 text-small font-medium focus-visible:ring-0 data-[pending=true]:opacity-100",
				toneClass[tone],
				className,
			)}
		>
			{({ isPending }) => (
				<>
					{isPending ? (
						<Spinner size="sm" color="current" aria-hidden="true" />
					) : null}
					{children}
				</>
			)}
		</HeroButton>
	);
}
