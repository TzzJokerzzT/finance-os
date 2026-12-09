// `bun test` es el único ejecutor disponible sin instalar dependencias.
// @types/bun no está instalado (la tarea prohíbe añadir dependencias), así que
// la siguiente línea se queda sin tipos.

import * as v from "valibot";

import {
	EMAIL_MAX_LENGTH,
	FULL_NAME_MAX_LENGTH,
	FULL_NAME_MIN_LENGTH,
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	registerSchema,
} from "./register-schema";
// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { describe, expect, test } from "bun:test";

/** Datos de referencia: todo válido. Cada caso cambia un único campo. */
const VALID = {
	fullName: "Alejandra Ríos",
	email: "alejandra@dominio.com",
	password: "Abcdefghij1!",
	confirmPassword: "Abcdefghij1!",
	acceptedTerms: true,
};

/**
 * Primer mensaje de error por campo, con el mismo camino que resuelve
 * `valibotResolver` (`getDotPath` → ruta anidada). Cada campo muestra una sola
 * causa: la primera que valibot emite.
 */
function issues(values: unknown): Record<string, string> {
	const result = v.safeParse(registerSchema, values);

	if (result.success) {
		return {};
	}

	const messages: Record<string, string> = {};

	for (const issue of result.issues) {
		const path = v.getDotPath(issue);
		const field = path?.replace(/^\./, "").split(".")[0];
		if (field && !(field in messages)) {
			messages[field] = issue.message;
		}
	}

	return messages;
}

describe("registerSchema con datos válidos", () => {
	test("no devuelve errores", () => {
		expect(issues(VALID)).toEqual({});
	});

	test("recorta nombre y correo, y conserva la contraseña tal cual", () => {
		const result = v.safeParse(registerSchema, {
			...VALID,
			fullName: "  Alejandra Ríos  ",
			email: "  alejandra@dominio.com  ",
			password: "Abcdefghij1! ",
			confirmPassword: "Abcdefghij1! ",
		});

		if (!result.success) {
			throw new Error(JSON.stringify(result.issues));
		}

		expect(result.output.fullName).toBe("Alejandra Ríos");
		expect(result.output.email).toBe("alejandra@dominio.com");
		expect(result.output.password).toBe("Abcdefghij1! ");
	});
});

describe("registerSchema · nombre completo", () => {
	test("exige el nombre cuando el campo está vacío o solo tiene espacios", () => {
		const message = "Escribe tu nombre completo.";

		expect(issues({ ...VALID, fullName: "" })).toEqual({
			fullName: message,
		});
		expect(issues({ ...VALID, fullName: "   " })).toEqual({
			fullName: message,
		});
	});

	test(`exige al menos ${FULL_NAME_MIN_LENGTH} caracteres`, () => {
		const message = `El nombre completo debe tener al menos ${FULL_NAME_MIN_LENGTH} caracteres.`;

		expect(issues({ ...VALID, fullName: "ab" })).toEqual({
			fullName: message,
		});
		expect(issues({ ...VALID, fullName: "abc" })).toEqual({});
	});

	test(`acepta ${FULL_NAME_MAX_LENGTH} caracteres y rechaza uno más`, () => {
		expect(
			issues({ ...VALID, fullName: "a".repeat(FULL_NAME_MAX_LENGTH) }),
		).toEqual({});
		expect(
			issues({ ...VALID, fullName: "a".repeat(FULL_NAME_MAX_LENGTH + 1) }),
		).toEqual({
			fullName: `El nombre completo no puede superar los ${FULL_NAME_MAX_LENGTH} caracteres.`,
		});
	});
});

describe("registerSchema · correo", () => {
	test("exige el correo cuando el campo está vacío", () => {
		expect(issues({ ...VALID, email: "" })).toEqual({
			email: "Escribe tu correo.",
		});
	});

	test("un correo con solo espacios pide el correo, no el formato", () => {
		expect(issues({ ...VALID, email: "   " })).toEqual({
			email: "Escribe tu correo.",
		});
	});

	test("rechaza las formas incompletas con un ejemplo accionable", () => {
		const message =
			"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.";

		for (const email of [
			"ana",
			"ana@dominio",
			"ana@dominio.",
			"@dominio.com",
		]) {
			expect(issues({ ...VALID, email })).toEqual({ email: message });
		}
	});

	test(`acepta ${EMAIL_MAX_LENGTH} caracteres y rechaza uno más`, () => {
		const suffix = "@dominio.com";
		const local = (length: number) =>
			"a".repeat(length - suffix.length) + suffix;

		expect(issues({ ...VALID, email: local(EMAIL_MAX_LENGTH) })).toEqual({});
		expect(issues({ ...VALID, email: local(EMAIL_MAX_LENGTH + 1) })).toEqual({
			email: `El correo no puede superar los ${EMAIL_MAX_LENGTH} caracteres.`,
		});
	});
});

describe("registerSchema · contraseña", () => {
	test("exige la contraseña cuando el campo está vacío", () => {
		expect(issues({ ...VALID, password: "", confirmPassword: "" })).toEqual({
			password: "Escribe tu contraseña.",
			confirmPassword: "Confirma tu contraseña.",
		});
	});

	test(`exige ${PASSWORD_MIN_LENGTH} caracteres como mínimo`, () => {
		const message = `La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
		const short = "Abcdef1";

		expect(short.length).toBe(PASSWORD_MIN_LENGTH - 1);
		expect(
			issues({ ...VALID, password: short, confirmPassword: short }),
		).toEqual({ password: message });
	});

	test(`acepta exactamente ${PASSWORD_MIN_LENGTH} caracteres`, () => {
		const exact = "Abc1def!";

		expect(exact.length).toBe(PASSWORD_MIN_LENGTH);
		expect(
			issues({ ...VALID, password: exact, confirmPassword: exact }),
		).toEqual({});
	});

	test(`acepta ${PASSWORD_MAX_LENGTH} caracteres y rechaza uno más`, () => {
		const long = `Aa1!${"b".repeat(PASSWORD_MAX_LENGTH - 4)}`;
		const tooLong = `${long}b`;

		expect(long.length).toBe(PASSWORD_MAX_LENGTH);
		expect(issues({ ...VALID, password: long, confirmPassword: long })).toEqual(
			{},
		);
		expect(
			issues({ ...VALID, password: tooLong, confirmPassword: tooLong }),
		).toEqual({
			password: `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`,
		});
	});

	test("exige las cuatro clases de caracteres, una por una", () => {
		const cases = [
			["abcdefghij1!", "La contraseña debe incluir una letra mayúscula."],
			["ABCDEFGHIJ1!", "La contraseña debe incluir una letra minúscula."],
			["Abcdefghij!@", "La contraseña debe incluir un número."],
			["Abcdefghij12", "La contraseña debe incluir un carácter especial."],
		] as const;

		for (const [password, message] of cases) {
			expect(issues({ ...VALID, password, confirmPassword: password })).toEqual(
				{ password: message },
			);
		}
	});

	test("acepta una contraseña que cumple las cuatro clases", () => {
		expect(
			issues({
				...VALID,
				password: "Abcdefghij1!",
				confirmPassword: "Abcdefghij1!",
			}),
		).toEqual({});
	});
});

describe("registerSchema · confirmación de contraseña", () => {
	test("exige la confirmación cuando el campo está vacío", () => {
		expect(issues({ ...VALID, confirmPassword: "" })).toEqual({
			confirmPassword: "Confirma tu contraseña.",
		});
	});

	test("rechaza una confirmación distinta", () => {
		expect(issues({ ...VALID, confirmPassword: "Abcdefghij1?" })).toEqual({
			confirmPassword: "Las contraseñas no coinciden.",
		});
	});
});

describe("registerSchema · términos", () => {
	test("la casilla sin marcar explica qué falta", () => {
		expect(issues({ ...VALID, acceptedTerms: false })).toEqual({
			acceptedTerms: "Debes aceptar los términos y la política de datos.",
		});
	});
});

describe("registerSchema · errores acumulados", () => {
	test("reporta todos los campos inválidos a la vez", () => {
		expect(
			issues({
				fullName: " ",
				email: "ana@",
				password: "corta",
				confirmPassword: "otra",
				acceptedTerms: false,
			}),
		).toEqual({
			fullName: "Escribe tu nombre completo.",
			email:
				"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.",
			password: `La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
			confirmPassword: "Las contraseñas no coinciden.",
			acceptedTerms: "Debes aceptar los términos y la política de datos.",
		});
	});
});
