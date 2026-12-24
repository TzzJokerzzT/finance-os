import { describe, expect, test } from "vitest";

import {
	GOAL_FALLBACK_MESSAGE,
	mapGoalApiError,
	toGoalApiError,
} from "./goal-api-errors";

const NETWORK =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
const BAD_REQUEST =
	"Los datos enviados no son válidos. Revisa los campos e inténtalo de nuevo.";
const SESSION_EXPIRED = "Tu sesión expiró. Inicia sesión de nuevo.";
const FORBIDDEN = "No tienes permiso para hacer esto en este espacio.";
const RATE_LIMITED =
	"Demasiadas solicitudes. Espera un momento antes de reintentar.";
const NOT_FOUND = "No encontramos el recurso solicitado.";

describe("mapGoalApiError", () => {
	test("toma el mensaje general de `message` o `error`", () => {
		expect(
			mapGoalApiError({ message: "No pudimos guardar la meta." }).message,
		).toBe("No pudimos guardar la meta.");
		expect(mapGoalApiError({ error: "La meta no existe." }).message).toBe(
			"La meta no existe.",
		);
	});

	test("reparte `errors.fields` a cada campo con su primer mensaje", () => {
		const result = mapGoalApiError({
			status: "error",
			data: null,
			message: "Revisa los datos.",
			errors: {
				code: "VALIDATION_ERROR",
				fields: {
					name: ["El nombre es obligatorio.", "Otro."],
					targetAmount: "El monto es obligatorio.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
			targetAmount: "El monto es obligatorio.",
		});
		expect(result.message).toBe("Revisa los datos.");
	});

	test("mapea snake_case y camelCase a los campos canónicos", () => {
		const result = mapGoalApiError({
			errors: {
				fields: {
					target_amount: "Monto inválido.",
					target_date: "Fecha inválida.",
					account_id: "Cuenta inválida.",
					source_account_id: "Cuenta origen inválida.",
					destination_account_id: "Cuenta destino inválida.",
					transaction_id: "Movimiento inválido.",
					occurred_at: "Fecha inválida.",
					idempotency_key: "Idempotencia inválida.",
					goal_id: "Meta inválida.",
				},
			},
		});

		expect(result.fieldErrors).toEqual({
			targetAmount: "Monto inválido.",
			targetDate: "Fecha inválida.",
			accountId: "Cuenta inválida.",
			destinationAccountId: "Cuenta destino inválida.",
			transactionId: "Movimiento inválido.",
			occurredAt: "Fecha inválida.",
			idempotencyKey: "Idempotencia inválida.",
			goalId: "Meta inválida.",
		});
	});

	test("mapea errores en arreglo con field, path y property", () => {
		const result = mapGoalApiError({
			errors: {
				fields: [
					{ field: "priority", message: "Prioridad inválida." },
					{ path: "targetAmount", message: "El monto no es válido." },
					{ property: "targetDate", message: "La fecha es obligatoria." },
				],
			},
		});

		expect(result.fieldErrors).toEqual({
			priority: "Prioridad inválida.",
			targetAmount: "El monto no es válido.",
			targetDate: "La fecha es obligatoria.",
		});
		expect(result.message).toBeUndefined();
	});

	test("no filtra `errors.code` al aviso general", () => {
		const result = mapGoalApiError({
			errors: {
				code: "CONFLICT",
				fields: { name: "El nombre es obligatorio." },
			},
		});

		expect(result.fieldErrors).toEqual({
			name: "El nombre es obligatorio.",
		});
		expect(result.message).toBeUndefined();
	});

	test("un campo desconocido no se descarta: se suma al aviso general", () => {
		const result = mapGoalApiError({
			errors: { fields: { nickname: "Ese alias ya existe." } },
		});

		expect(result.fieldErrors).toEqual({});
		expect(result.message).toBe("nickname: Ese alias ya existe.");
	});

	test("sin mensaje utilizable cae en un fallback del slice", () => {
		for (const body of [{}, null, undefined, { errors: {} }]) {
			const result = mapGoalApiError(body);

			expect(result.fieldErrors).toEqual({});
			expect(result.message).toBe(GOAL_FALLBACK_MESSAGE);
		}
	});
});

describe("toGoalApiError · códigos del backend", () => {
	const CASES: Array<{
		code: string;
		status: number;
		fieldErrors: Record<string, string>;
		message: string | undefined;
	}> = [
		{
			code: "SAVINGS_GOAL_NOT_FOUND",
			status: 404,
			fieldErrors: {},
			message: "No encontramos la meta de ahorro solicitada.",
		},
		{
			code: "SAVINGS_GOAL_INVALID_CONFIG",
			status: 400,
			fieldErrors: {},
			message: "La configuración de la meta de ahorro no es válida.",
		},
		{
			code: "GOAL_ALLOCATION_EXCEEDS_AVAILABLE",
			status: 409,
			fieldErrors: {
				amount: "El aporte supera el dinero disponible en la cuenta de origen.",
			},
			message: undefined,
		},
		{
			code: "GOAL_WITHDRAWAL_EXCEEDS_ACCUMULATED",
			status: 409,
			fieldErrors: {
				amount: "El retiro no puede superar el monto acumulado de la meta.",
			},
			message: undefined,
		},
		{
			code: "GOAL_TRANSACTION_INVALID",
			status: 400,
			fieldErrors: {
				transactionId:
					"El movimiento seleccionado no es válido para esta meta.",
			},
			message: undefined,
		},
		{
			code: "ACCOUNT_FORBIDDEN",
			status: 403,
			fieldErrors: {
				accountId: "No tienes permiso para usar esta cuenta en este espacio.",
			},
			message: undefined,
		},
		{
			code: "ACCOUNT_INACTIVE",
			status: 409,
			fieldErrors: { accountId: "La cuenta seleccionada está inactiva." },
			message: undefined,
		},
		{
			code: "CURRENCY_MISMATCH",
			status: 400,
			fieldErrors: {
				accountId: "La cuenta de origen debe usar la misma moneda que la meta.",
			},
			message: undefined,
		},
		{
			code: "VALIDATION_ERROR",
			status: 400,
			fieldErrors: {},
			message: BAD_REQUEST,
		},
	];

	test.each(CASES)("traduce $code con su mensaje en español", ({
		code,
		status,
		fieldErrors,
		message,
	}) => {
		const result = toGoalApiError({
			isAxiosError: true,
			response: {
				status,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: { code, fields: null },
				},
			},
		});

		expect(result.fieldErrors).toEqual(fieldErrors);
		expect(result.message).toBe(message);
	});

	test("los campos explícitos del backend tienen prioridad sobre el código", () => {
		const result = toGoalApiError({
			isAxiosError: true,
			response: {
				status: 409,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "GOAL_ALLOCATION_EXCEEDS_AVAILABLE",
						fields: { amount: "El monto del aporte es obligatorio." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { amount: "El monto del aporte es obligatorio." },
			message: undefined,
		});
	});
});

describe("toGoalApiError · estados HTTP y red", () => {
	test("sin respuesta informa la conexión", () => {
		expect(toGoalApiError({ isAxiosError: true, response: undefined })).toEqual(
			{ fieldErrors: {}, message: NETWORK },
		);
	});

	test("401, 403 y 429 tienen mensaje propio en español", () => {
		const make = (status: number, data: unknown = {}) =>
			toGoalApiError({
				isAxiosError: true,
				response: { status, data },
			});

		expect(make(401)).toEqual({ fieldErrors: {}, message: SESSION_EXPIRED });
		expect(make(403)).toEqual({ fieldErrors: {}, message: FORBIDDEN });
		expect(make(429)).toEqual({ fieldErrors: {}, message: RATE_LIMITED });
	});

	test("403 conserva los campos si el backend los envía", () => {
		const result = toGoalApiError({
			isAxiosError: true,
			response: {
				status: 403,
				data: {
					status: "error",
					data: null,
					message: "",
					errors: {
						code: "FORBIDDEN",
						fields: { accountId: "No puedes usar esa cuenta." },
					},
				},
			},
		});

		expect(result).toEqual({
			fieldErrors: { accountId: "No puedes usar esa cuenta." },
			message: undefined,
		});
	});

	test("400 sin cuerpo útil usa el mensaje de datos inválidos", () => {
		expect(
			toGoalApiError({
				isAxiosError: true,
				response: { status: 400, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: BAD_REQUEST });
	});

	test("404 sin cuerpo útil usa el mensaje de no encontrado", () => {
		expect(
			toGoalApiError({
				isAxiosError: true,
				response: { status: 404, data: {} },
			}),
		).toEqual({ fieldErrors: {}, message: NOT_FOUND });
	});

	test("un error que no es de axios usa su mensaje o cae en el fallback", () => {
		expect(toGoalApiError(new Error("Fallo"))).toEqual({
			fieldErrors: {},
			message: "Fallo",
		});
		expect(toGoalApiError("boom")).toEqual({
			fieldErrors: {},
			message: GOAL_FALLBACK_MESSAGE,
		});
	});
});
