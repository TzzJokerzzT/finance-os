import type { PasswordStrength, RegisterValues } from "./types";

/** Motivo de los campos deshabilitados: se lee junto al estado de carga. */
export const BUSY_REASON =
	"Los campos están deshabilitados mientras se envía el formulario.";

export const DEFAULT_VALUES: RegisterValues = {
	fullName: "",
	email: "",
	password: "",
	confirmPassword: "",
	acceptedTerms: false,
};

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

export const CHARACTER_CLASSES = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];
