import { describe, expect, test } from "vitest";

import {
	ACCOUNT_DUPLICATE_NAME_MESSAGE,
	ACCOUNT_FALLBACK_MESSAGE,
	mapAccountApiError,
	toAccountApiError,
} from "./account-api-errors";
import { ACCOUNT_FIELDS } from "./types";

const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

describe("mapAccountApiError", () => {
	test("toma el mensaje general de `message`", () => {
		const result = mapAccountApiError({
			message: "No pudimos guardar la cuenta.",
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("No pudimos guardar la cuenta.");
	});

	test("toma el mensaje general de `error`", () => {
		const result = mapAccountApiError({
			error: "La cuenta no existe.",
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("La cuenta no existe.");
	});

	test("reparte `errors.fields` a cada campo con su primer mensaje", () => {
		const result = mapAccountApiError({
			status: "error",
			data: null,
			message: "Revisa los datos de la cuenta.",
			errors: {
				code: "VALIDATION_ERROR",
				fields: {
					name: ["El nombre ya está en uso.", "Otro mensaje."],
					creditLimit: "El cupo debe ser positivo.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre ya está en uso.",
			creditLimit: "El cupo debe ser positivo.",
		});
		expect(result.message).toBe("Revisa los datos de la cuenta.");
	});

	test("no filtra `errors.code` al aviso general", () => {
		const result = mapAccountApiError({
			errors: {
				code: "CONFLICT",
				fields: { name: "Ya existe una cuenta con ese nombre." },
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "Ya existe una cuenta con ese nombre.",
		});
		expect(result.message).toBeUndefined();
	});

	test("mapea los nueve campos del formulario con camelCase y snake_case", () => {
		for (const field of ACCOUNT_FIELDS) {
			const result = mapAccountApiError({
				errors: { fields: { [field]: "Mensaje de prueba." } },
			});

			expect(result.fieldErrors).toEqual({ [field]: "Mensaje de prueba." });
			expect(result.message).toBeUndefined();
		}

		const snakeCase = mapAccountApiError({
			errors: {
				fields: {
					initial_balance: "El saldo no es válido.",
					opened_at: "La fecha no es válida.",
					credit_limit: "El cupo no es válido.",
					billing_day: "El día no es válido.",
					payment_due_day: "El día de pago no es válido.",
				},
			},
		});

		expect(snakeCase.fieldErrors).toEqual({
			initialBalance: "El saldo no es válido.",
			openedAt: "La fecha no es válida.",
			creditLimit: "El cupo no es válido.",
			billingDay: "El día no es válido.",
			paymentDueDay: "El día de pago no es válido.",
		});
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapAccountApiError({
			errors: {
				fields: [
					{ field: "name", message: "El nombre es obligatorio." },
					{ path: "currency", message: "La moneda no es válida." },
					{ property: "billingDay", message: "El día no es válido." },
				],
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
			currency: "La moneda no es válida.",
			billingDay: "El día no es válido.",
		});
		expect(result.message).toBeUndefined();
	});

	test("un campo desconocido no se descarta: se suma al aviso general", () => {
		const result = mapAccountApiError({
			errors: { fields: { nickname: "Ese apodo ya existe." } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese apodo ya existe.");
	});

	test("conserva el mensaje general aunque también haya campos", () => {
		const result = mapAccountApiError({
			message: "Revisa los datos.",
			errors: {
				fields: {
					name: "El nombre es obligatorio.",
					nickname: "No permitido.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
		});
		expect(result.message).toBe("Revisa los datos. nickname: No permitido.");
	});

	test("sin mensaje utilizable cae en un fallback propio de cuentas", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapAccountApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(ACCOUNT_FALLBACK_MESSAGE);
		}
	});
});

describe("toAccountApiError", () => {
	test("traduce un error de axios con campos del backend", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: {
				status: 400,
				data: {
					status: "error",
					data: null,
					message: "Revisa los datos.",
					errors: {
						code: "VALIDATION_ERROR",
						fields: { name: "El nombre es obligatorio." },
					},
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
		});
		expect(result.message).toBe("Revisa los datos.");
	});

	test("un 400 sin mensaje del backend explica qué revisar", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: { status: 400, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(
			"Los datos de la cuenta no son válidos. Revisa los campos e inténtalo de nuevo.",
		);
	});

	test("un 409 sin campos asigna el error al nombre de la cuenta", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: {
				status: 409,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: { code: "CONFLICT", fields: {} },
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: ACCOUNT_DUPLICATE_NAME_MESSAGE,
		});
		expect(result.message).toBeUndefined();
	});

	test("un 409 conserva el mensaje de nombre que envíe el backend", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: {
				status: 409,
				data: {
					message: "El nombre ya existe.",
					errors: {
						fields: { name: "El nombre ya existe." },
					},
				},
			},
		});

		expect(result.fieldErrors).toEqual({ name: "El nombre ya existe." });
		expect(result.message).toBe("El nombre ya existe.");
	});

	test("un 401 pide iniciar sesión de nuevo", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: { status: 401, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("Tu sesión expiró. Inicia sesión de nuevo.");
	});

	test("un 403 explica que falta permiso en el espacio", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: { status: 403, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(
			"No tienes permiso para hacer esto en este espacio.",
		);
	});

	test("un 429 pide esperar antes de reintentar", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: { status: 429, data: {} },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(
			"Demasiadas solicitudes. Espera un momento antes de reintentar.",
		);
	});

	test("sin respuesta del servidor explica que falló la conexión", () => {
		const result = toAccountApiError({
			isAxiosError: true,
			response: undefined,
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe(NETWORK);
	});

	test("un error lanzado por el cliente conserva su mensaje", () => {
		const result = toAccountApiError(
			new Error("Falta la variable NEXT_PUBLIC_API_URL."),
		);

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("Falta la variable NEXT_PUBLIC_API_URL.");
	});
});
