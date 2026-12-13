// `bun test` es el único ejecutor disponible sin instalar dependencias.
// @types/bun no está instalado (la tarea prohíbe añadir dependencias), así que
// la siguiente línea se queda sin tipos.

import { PASSWORD_MIN_LENGTH } from "./types";
import {
	firstInvalidField,
	validateEmail,
	validateLogin,
	validatePassword,
} from "./validation";
// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { describe, expect, test } from "bun:test";

describe("validateEmail", () => {
	test("exige un correo cuando el campo está vacío o solo tiene espacios", () => {
		expect(validateEmail("")).toBe("Escribe tu correo.");
		expect(validateEmail("   ")).toBe("Escribe tu correo.");
	});

	test("rechaza las formas incompletas con un ejemplo accionable", () => {
		const message =
			"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.";

		for (const value of [
			"ana",
			"ana@",
			"ana@dominio",
			"ana@dominio.",
			"@dominio.com",
			"ana dominio@correo.com",
			"ana@dominio.c",
		]) {
			expect(validateEmail(value)).toBe(message);
		}
	});

	test("acepta correos completos y descarta los espacios de los extremos", () => {
		for (const value of [
			"ana@dominio.com",
			"  ana.rios@dominio.co  ",
			"ana+finanzas@sub.dominio.com",
		]) {
			expect(validateEmail(value)).toBeUndefined();
		}
	});
});

describe("validatePassword", () => {
	test("exige la contraseña cuando el campo está vacío", () => {
		expect(validatePassword("")).toBe("Escribe tu contraseña.");
	});

	test(`rechaza ${PASSWORD_MIN_LENGTH - 1} caracteres y acepta ${PASSWORD_MIN_LENGTH}`, () => {
		expect(validatePassword("abcdefghi")).toBe(
			`La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
		);
		expect(validatePassword("abcdefghij")).toBeUndefined();
	});
});

describe("validateLogin", () => {
	test("acumula el error de cada campo inválido", () => {
		expect(validateLogin({ email: "ana@", password: "" })).toEqual({
			email:
				"Escribe un correo con formato válido, por ejemplo nombre@dominio.co.",
			password: "Escribe tu contraseña.",
		});
	});

	test("no devuelve errores con datos válidos", () => {
		expect(
			validateLogin({ email: "ana@dominio.com", password: "abcdefghij" }),
		).toEqual({});
	});
});

describe("firstInvalidField", () => {
	test("sigue el orden del formulario: correo antes que contraseña", () => {
		expect(
			firstInvalidField({
				password: "Escribe tu contraseña.",
				email: "Escribe tu correo.",
			}),
		).toBe("email");
		expect(firstInvalidField({ password: "Escribe tu contraseña." })).toBe(
			"password",
		);
	});

	test("no hay campo al que llevar el foco sin errores", () => {
		expect(firstInvalidField({})).toBeUndefined();
	});
});
