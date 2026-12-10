/**
 * Validación de acceso · funciones puras, sin React y sin dependencias.
 *
 * Vive fuera del componente para poder probarse sola y para que el formulario
 * solo decida *cuándo* validar, no *cómo*. Los mensajes son específicos y
 * accionables: dicen qué falta y cómo corregirlo.
 */

export const PASSWORD_MIN_LENGTH = 10;

/** Orden de recorrido del formulario; el foco va al primer campo con error. */
export const LOGIN_FIELDS = ["email", "password"] as const;

export type LoginField = (typeof LOGIN_FIELDS)[number];

export type LoginErrors = Partial<Record<LoginField, string>>;

export interface LoginValues {
	email: string;
	password: string;
}

/**
 * Forma del correo: texto, una arroba, dominio con punto y extensión de dos
 * letras o más. La validación real de la dirección la hace el servidor cuando
 * la autenticación exista (E1-H1); aquí solo se ataja el error de tecleo.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

export function validateEmail(value: string): string | undefined {
	const email = value.trim();

	if (!email) {
		return "Escribe tu correo.";
	}

	if (!EMAIL_PATTERN.test(email)) {
		return "Escribe un correo con formato válido, por ejemplo nombre@dominio.co.";
	}

	return undefined;
}

export function validatePassword(value: string): string | undefined {
	if (!value) {
		return "Escribe tu contraseña.";
	}

	if (value.length < PASSWORD_MIN_LENGTH) {
		return `La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
	}

	return undefined;
}

/** Devuelve solo los campos inválidos: sin errores, el objeto queda vacío. */
export function validateLogin(values: LoginValues): LoginErrors {
	const errors: LoginErrors = {};

	const email = validateEmail(values.email);
	if (email) {
		errors.email = email;
	}

	const password = validatePassword(values.password);
	if (password) {
		errors.password = password;
	}

	return errors;
}

/** Primer campo con error en el orden del formulario, para mover el foco. */
export function firstInvalidField(errors: LoginErrors): LoginField | undefined {
	return LOGIN_FIELDS.find((field) => Boolean(errors[field]));
}
