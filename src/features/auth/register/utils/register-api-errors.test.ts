// `bun test` es el único ejecutor disponible sin instalar dependencias.
// @types/bun no está instalado (la tarea prohíbe añadir dependencias), así que
// la siguiente línea se queda sin tipos.

import { mapRegisterApiError, toRegisterApiError } from "./register-api-errors";
// @ts-expect-error — bun:test no trae tipos en este repositorio.
import { describe, expect, test } from "bun:test";

const FALLBACK =
	"No pudimos crear tu cuenta. Revisa los datos e inténtalo de nuevo.";
const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

describe("mapRegisterApiError", () => {
	test("toma el mensaje general de `message`", () => {
		const result = mapRegisterApiError({
			message: "El correo ya está registrado.",
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("El correo ya está registrado.");
	});

	test("toma el mensaje general de `error`", () => {
		const result = mapRegisterApiError({
			error: "No pudimos crear la cuenta.",
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("No pudimos crear la cuenta.");
	});

	test("mapea el registro de errores a cada campo con su primer mensaje", () => {
		const result = mapRegisterApiError({
			errors: {
				email: "El correo ya está registrado.",
				password: ["La contraseña es débil.", "Debe incluir un número."],
			},
		});

		expect(result.fieldErrors).toEqual({
			email: "El correo ya está registrado.",
			password: "La contraseña es débil.",
		});
		expect(result.message).toBeUndefined();
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapRegisterApiError({
			errors: [
				{ field: "email", message: "El correo ya está registrado." },
				{ path: "password", message: "La contraseña es demasiado corta." },
				{
					property: "acceptedTerms",
					message: "Debes aceptar los términos.",
				},
			],
		});

		expect(result.fieldErrors).toEqual({
			email: "El correo ya está registrado.",
			password: "La contraseña es demasiado corta.",
			acceptedTerms: "Debes aceptar los términos.",
		});
		expect(result.message).toBeUndefined();
	});

	test("los alias displayName, fullName y name pintan en fullName", () => {
		for (const alias of ["displayName", "fullName", "name"]) {
			const result = mapRegisterApiError({
				errors: { [alias]: "El nombre es obligatorio." },
			});

			expect(result.fieldErrors).toEqual({
				fullName: "El nombre es obligatorio.",
			});
			expect(result.message).toBeUndefined();
		}
	});

	test("un campo desconocido no se descarta: se suma al aviso general", () => {
		const result = mapRegisterApiError({
			errors: { nickname: "Ese apodo ya existe." },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese apodo ya existe.");
	});

	test("conserva el mensaje general aunque también haya campos", () => {
		const result = mapRegisterApiError({
			message: "Revisa los datos.",
			errors: {
				email: "El correo ya está registrado.",
				nickname: "No permitido.",
			},
		});

		expect(result.fieldErrors).toEqual({
			email: "El correo ya está registrado.",
		});
		expect(result.message).toBe("Revisa los datos. nickname: No permitido.");
	});

	test("sin mensaje utilizable cae en una frase clara en español", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapRegisterApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(FALLBACK);
		}
	});
});

describe("toRegisterApiError", () => {
	test("traduce un error de axios con respuesta del backend", () => {
		const result = toRegisterApiError({
			isAxiosError: true,
			response: {
				status: 409,
				data: { errors: { email: "El correo ya está registrado." } },
			},
		});

		expect(result.fieldErrors).toEqual({
			email: "El correo ya está registrado.",
		});
		expect(result.message).toBeUndefined();
	});

	test("sin respuesta del servidor explica que falló la conexión", () => {
		const result = toRegisterApiError({
			isAxiosError: true,
			response: undefined,
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(NETWORK);
	});

	test("un error lanzado por el cliente conserva su mensaje", () => {
		const result = toRegisterApiError(
			new Error("Falta la variable NEXT_PUBLIC_API_URL."),
		);

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("Falta la variable NEXT_PUBLIC_API_URL.");
	});
});
