import { CHARACTER_CLASSES } from "./constants";
import { PASSWORD_MIN_LENGTH } from "./register-schema";
import type { PasswordStrength } from "./types";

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
