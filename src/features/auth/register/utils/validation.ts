import type { InferInput } from "valibot";

import type { registerSchema } from "./register-schema";
import { PASSWORD_MIN_LENGTH } from "./register-schema";

/**
 * Fuerza de la contraseña · función pura, sin React y sin estado.
 *
 * Las reglas viven en `register-schema.ts`; aquí solo se mide qué tan lejos está
 * la contraseña escrita. El medidor es textual (débil / aceptable / fuerte) y
 * nunca comunica el estado solo con color.
 */

export type RegisterValues = InferInput<typeof registerSchema>;

export type PasswordStrength = "weak" | "fair" | "strong";

/** Nivel para pintar los tres tramos del medidor. */
export const PASSWORD_STRENGTH_LEVEL: Record<PasswordStrength, number> = {
	weak: 1,
	fair: 2,
	strong: 3,
};

/** Etiqueta visible del medidor: el estado nunca depende solo del color. */
export const PASSWORD_STRENGTH_LABEL: Record<PasswordStrength, string> = {
	weak: "débil",
	fair: "aceptable",
	strong: "fuerte",
};

const CHARACTER_CLASSES = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];

/**
 * Fuerza textual de la contraseña. `null` mientras no hay nada escrito: un
 * campo vacío no es «débil», simplemente aún no se ha evaluado.
 */
export function passwordStrength(value: string): PasswordStrength | null {
	if (!value) {
		return null;
	}

	if (value.length < PASSWORD_MIN_LENGTH) {
		return "weak";
	}

	const variety = CHARACTER_CLASSES.filter((pattern) =>
		pattern.test(value),
	).length;

	if (value.length >= 12 && variety >= 3) {
		return "strong";
	}

	return variety >= 2 ? "fair" : "weak";
}
